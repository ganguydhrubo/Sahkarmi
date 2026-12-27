import { readdirSync, realpathSync, statSync } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import { basename, dirname, join, parse, resolve } from "node:path";
import { placesIn, plainPlace, starReaches } from "./command-places";
import { insideAny } from "./permission-policy";

/**
 * A19: workspaces are walls. Each has its own Shared and Downloads folder. The first workspace
 * keeps the folders of before (`folder: null`); every other one has Workspaces/<folder>. Skills
 * are tools, not work, so they stay in one place for everybody; what a team learnt stays with it.
 */
export interface PlaceState {
  /** The workspace that keeps Sahkarmi/Shared and Sahkarmi/Downloads. */
  home: string;
  /** Files from before this moment lay in one folder for all, and stay readable (ms). */
  splitAt: number;
  /** Workspace id → its folder under Workspaces, and folders that came with a deleted one. */
  places: Record<string, { folder: string; joined?: Array<string | null> }>;
  /** The home workspace has these too. */
  joined?: Array<string | null>;
}

export interface Place {
  shared: string;
  downloads: string;
}

export function folderName(name: string, id: string): string {
  const plain = name
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return `${plain || "workspace"}${idEnd(id)}`;
}

const idEnd = (id: string) => `-${id.replace(/[^a-z0-9]/gi, "").slice(-6)}`;

/** The folder this workspace has already, under whatever name it had then; the oldest of them. */
export function standingFolder(appRoot: string, id: string): string | null {
  const root = join(appRoot, "Workspaces");
  try {
    const born = (name: string) => statSync(join(root, name)).birthtimeMs;
    const own = readdirSync(root).filter((name) => name.endsWith(idEnd(id)));
    return own.sort((left, right) => born(left) - born(right))[0] ?? null;
  } catch {
    return null;
  }
}

export function placeAt(appRoot: string, folder: string | null): Place {
  const root = folder === null ? appRoot : join(appRoot, "Workspaces", folder);
  return { shared: join(root, "Shared"), downloads: join(root, "Downloads") };
}

export function placeKeys(state: PlaceState, workspaceId: string): Array<string | null> {
  if (workspaceId === state.home) return [null, ...(state.joined ?? [])];
  const own = state.places[workspaceId];
  return own ? [own.folder, ...(own.joined ?? [])] : [null];
}

/** The folders of all workspaces that are not this one's, with who they belong to. */
export function otherPlaces(
  appRoot: string,
  state: PlaceState,
  workspaceId: string,
): Array<{ workspaceId: string | null; home: boolean; roots: string[] }> {
  const mine = new Set(placeKeys(state, workspaceId));
  const others: Array<{ workspaceId: string | null; home: boolean; roots: string[] }> = [];
  const add = (id: string | null, key: string | null) => {
    if (mine.has(key)) return;
    const place = placeAt(appRoot, key);
    others.push({ workspaceId: id, home: key === null, roots: [place.shared, place.downloads] });
  };
  add(state.home, null);
  for (const [id, place] of Object.entries(state.places)) add(id, place.folder);
  return others;
}

const isOld = (path: string, splitAt: number) => {
  const times = timesOf(path);
  return times !== null && times.born <= splitAt && times.changed <= splitAt;
};

type Spellings = [string, ...string[]];
type Times = { born: number; changed: number } | null;

/** What one check already asked the disk; the rest is noted as missing and asked for afterwards. */
interface Known {
  real: Map<string, string | null>;
  times: Map<string, Times>;
  missing: { real: Set<string>; times: Set<string> };
}
/** Set only while a check inside `withKnownPlaces` runs, which is in one go. */
let known: Known | null = null;

const fileTimes = (at: { isFile(): boolean; birthtimeMs: number; mtimeMs: number }): Times =>
  at.isFile() ? { born: at.birthtimeMs, changed: at.mtimeMs } : null;

function timesOf(path: string): Times {
  if (known) {
    const times = known.times.get(path);
    if (times === undefined) known.missing.times.add(path);
    return times ?? null;
  }
  try {
    return fileTimes(statSync(path));
  } catch {
    return null;
  }
}

/** The real name of a place that exists, or null. */
function realOf(path: string): string | null {
  if (known) {
    const real = known.real.get(path);
    if (real === undefined) known.missing.real.add(path);
    return real ?? null;
  }
  try {
    return realpathSync.native(path);
  } catch {
    return null;
  }
}

/**
 * A place as it is written, and as the disk knows it: a Windows short name (SAHKAR~1), a link or
 * a moved folder names the same files another way. The part that does not exist yet stays as is.
 */
export function spellings(path: string): Spellings {
  const plain = resolve(path);
  let [at, rest] = [plain, ""];
  for (;;) {
    const found = realOf(at);
    if (found !== null) {
      const real = join(found, rest);
      return real === plain ? [plain] : [plain, real];
    }
    const up = dirname(at);
    if (up === at) return [plain];
    rest = join(basename(at), rest);
    at = up;
  }
}

/**
 * Questions to the disk without an answer yet. A disconnected drive answers none for a long time,
 * and each one holds a worker of the app: the same is never asked twice at once.
 */
const asked = new Map<string, Promise<unknown>>();
/** The disk; a test puts a slow one here. */
export const disk = {
  realpath: (path: string) => realpath(path),
  stat: (path: string) => stat(path),
};

function askOnce<T>(key: string, ask: () => Promise<T>): Promise<T | null> {
  const open = asked.get(key) as Promise<T | null> | undefined;
  if (open) return open;
  const question = ask()
    .catch(() => null)
    .finally(() => asked.delete(key));
  asked.set(key, question);
  return question;
}

function inTime<T>(work: Promise<T>, until: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((done) => {
    timer = setTimeout(() => done(null), Math.max(0, until - Date.now()));
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/**
 * Runs a check that looks at files, without ever holding the app (R7): what it needs from the disk
 * is asked for beside it, and the check runs again when that is known. `home` is the drive with
 * the coworkers' folders: when it gives no answer in time the result is null. Another drive that
 * is silent is taken as it is written; the step itself will find it silent, too.
 */
export async function withKnownPlaces<T>(
  check: () => T,
  home: string,
  ms = 4_000,
): Promise<{ value: T } | null> {
  const until = Date.now() + ms;
  const mine: Known = {
    ...{ real: new Map(), times: new Map() },
    missing: { real: new Set(), times: new Set() },
  };
  for (;;) {
    known = mine;
    let value: T;
    try {
      value = check();
    } finally {
      known = null;
    }
    const { real, times } = mine.missing;
    if (real.size === 0 && times.size === 0) return { value };
    mine.missing = { real: new Set(), times: new Set() };
    const learn = async (path: string) => {
      const name = real.has(path) ? await askOnce(`real ${path}`, () => disk.realpath(path)) : null;
      const at = times.has(path) ? await askOnce(`times ${path}`, () => disk.stat(path)) : null;
      // An answer that comes after its time is not mixed into a decision already made.
      return () => {
        if (real.has(path)) mine.real.set(path, name);
        if (times.has(path)) mine.times.set(path, at && fileTimes(at));
      };
    };
    const silent = new Set<string>();
    for (const path of new Set([...real, ...times])) {
      const drive = parse(path).root;
      const there =
        !silent.has(drive) &&
        (await inTime(
          askOnce(`drive ${drive}`, () => disk.stat(drive)).then(() => true),
          until,
        )) &&
        (await inTime(learn(path), until));
      if (there) {
        there();
        continue;
      }
      if (drive.toLowerCase() === parse(resolve(home)).root.toLowerCase()) return null;
      silent.add(drive);
      if (real.has(path)) mine.real.set(path, null);
      if (times.has(path)) mine.times.set(path, null);
    }
  }
}

/**
 * Whether these paths or this command reach into one of the folders, under any of their names.
 * `cwd` is where the command starts. Gives back what was named there, as full paths.
 */
export function reaching(
  input: { paths: readonly string[]; command?: string; cwd: string },
  folders: readonly string[],
): { paths: string[]; named: string[] } {
  const roots = folders.flatMap(spellings);
  const inside = (path: string, look: boolean) =>
    (look ? spellings(path) : [path]).some(
      (name) => insideAny(name, roots) || roots.some((root) => starReaches(name, root)),
    );
  const { named, written } = placesIn(input.command ?? "", { cwd: input.cwd });
  const looked = new Set(written);
  return {
    paths: input.paths
      .map((path) => plainPlace(path, { cwd: input.cwd })?.path ?? path)
      .filter((path) => inside(path, true)),
    named: [
      ...roots.flatMap((root) => namedIn(input.command ?? "", root)),
      ...named.filter((path) => inside(path, looked.has(path))),
    ],
  };
}

/** Every place a command names under one of these folders, up to its quote or line end. */
function namedIn(command: string, root: string): string[] {
  const text = command.replaceAll("\\\\", "\\").replaceAll("/", "\\");
  const start = resolve(root).replaceAll("/", "\\");
  const found: string[] = [];
  const [low, lowStart] = [text.toLowerCase(), start.toLowerCase()];
  for (let at = low.indexOf(lowStart); at !== -1; at = low.indexOf(lowStart, at + 1)) {
    const quote = text[at - 1];
    const rest = text.slice(at);
    const next = rest[start.length];
    // "Shared files" beside "Shared" is another folder.
    if (next !== undefined && /[\p{L}\p{N}_-]/u.test(next)) continue;
    const end = quote === '"' || quote === "'" ? rest.indexOf(quote) : rest.search(/["'<>|;&\s]/);
    found.push(rest.slice(0, end === -1 ? undefined : end).replaceAll("\\", "/"));
  }
  return found;
}

/**
 * The workspace whose files these paths or this command touch, or null when all is well. `mine`
 * says that a folder of sent files belongs to one of this coworker's own messages.
 */
export function crossing(
  input: {
    appRoot: string;
    state: PlaceState;
    workspaceId: string;
    paths: readonly string[];
    command?: string;
    /** The folder a command starts in: the coworker's own. */
    cwd?: string;
    /** Only looking: files of before the split may be read. */
    reads: boolean;
  },
  mine: (path: string) => boolean = () => false,
): { workspaceId: string | null } | null {
  for (const other of otherPlaces(input.appRoot, input.state, input.workspaceId)) {
    const skills = spellings(join(other.roots[0] ?? "", "Skills"));
    const learned = skills.map((folder) => join(folder, "Learned"));
    // Where it really lies decides: a link in Skills to another team's file is that file.
    const really = (path: string) => spellings(path).at(-1) ?? path;
    const isSkill = (path: string) => insideAny(path, skills) && !insideAny(path, learned);
    const fine = (path: string, reads: boolean) =>
      (other.home && isSkill(really(path))) ||
      mine(path) ||
      (other.home && reads && isOld(path, input.state.splitAt));
    const cwd = input.cwd ?? input.appRoot;
    const { paths, named } = reaching({ ...input, cwd }, other.roots);
    if (paths.some((path) => !fine(path, input.reads)) || named.some((path) => !fine(path, true))) {
      return { workspaceId: other.workspaceId };
    }
  }
  return null;
}
