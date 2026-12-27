import { readdirSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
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
  try {
    const at = statSync(path);
    return at.isFile() && at.birthtimeMs <= splitAt && at.mtimeMs <= splitAt;
  } catch {
    return false;
  }
};

/**
 * A place as it is written, and as the disk knows it: a Windows short name (SAHKAR~1), a link or
 * a moved folder names the same files another way. The part that does not exist yet stays as is.
 */
export function spellings(path: string): [string, ...string[]] {
  const plain = resolve(path);
  let [at, rest] = [plain, ""];
  for (;;) {
    try {
      const real = join(realpathSync.native(at), rest);
      return real === plain ? [plain] : [plain, real];
    } catch {
      const up = dirname(at);
      if (up === at) return [plain];
      rest = join(basename(at), rest);
      at = up;
    }
  }
}

/** The full paths a command names, where the disk knows them by another name than is written. */
function otherNamesIn(command: string): string[] {
  const found = command
    .replaceAll("\\\\", "\\")
    .matchAll(/(["'])((?:[a-z]:[\\/]|\/).+?)\1|(?<![\w:.~/\\])(?:[a-z]:[\\/]|\/)[^\s"'<>|;&]+/gi);
  const real: string[] = [];
  for (const match of [...found].slice(0, 40)) {
    const other = spellings(match[2] ?? match[0])[1];
    if (other) real.push(other);
  }
  return real;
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
    /** Only looking: files of before the split may be read. */
    reads: boolean;
  },
  mine: (path: string) => boolean = () => false,
): { workspaceId: string | null } | null {
  const renamed = otherNamesIn(input.command ?? "");
  for (const other of otherPlaces(input.appRoot, input.state, input.workspaceId)) {
    const roots = other.roots.flatMap(spellings);
    const skills = spellings(join(other.roots[0] ?? "", "Skills"));
    const learned = skills.map((folder) => join(folder, "Learned"));
    // Where it really lies decides: a link in Skills to another team's file is that file.
    const really = (path: string) => spellings(path).at(-1) ?? path;
    const isSkill = (path: string) => insideAny(path, skills) && !insideAny(path, learned);
    const fine = (path: string, reads: boolean) =>
      (other.home && isSkill(really(path))) ||
      mine(path) ||
      (other.home && reads && isOld(path, input.state.splitAt));
    const named = [
      ...roots.flatMap((root) => namedIn(input.command ?? "", root)),
      ...renamed.filter((path) => insideAny(path, roots)),
    ];
    if (
      input.paths.some(
        (path) =>
          spellings(path).some((spelt) => insideAny(spelt, roots)) && !fine(path, input.reads),
      ) ||
      named.some((path) => !fine(path, true))
    ) {
      return { workspaceId: other.workspaceId };
    }
  }
  return null;
}
