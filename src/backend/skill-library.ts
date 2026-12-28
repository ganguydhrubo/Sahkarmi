import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, open, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { findMarketplaceSkill, MARKETPLACE_SKILLS } from "../shared/marketplace";
import { renameWithRetry } from "./json-file";

/** First line of every installed skill file, so only Sahkarmi's own files are ever removed. */
const MARKER = "<!-- sahkarmi-skill:";

function marker(id: string): string {
  return `${MARKER} ${id} -->`;
}

/**
 * Installs catalog skills as markdown playbooks in Shared/Skills, where every coworker (and the
 * owner) can read them. Coworker instructions point at this folder.
 */
export class SkillLibrary {
  readonly #root: string;

  constructor(sharedRoot: string) {
    this.#root = join(sharedRoot, "Skills");
  }

  get folder(): string {
    return this.#root;
  }

  /** Ids of catalog skills currently installed. */
  async installed(): Promise<string[]> {
    let names: string[];
    try {
      names = await readdir(this.#root);
    } catch {
      return [];
    }
    const ids: string[] = [];
    for (const skill of MARKETPLACE_SKILLS) {
      if (!names.includes(`${skill.id}.md`)) continue;
      try {
        const text = await readFile(join(this.#root, `${skill.id}.md`), "utf8");
        if (text.startsWith(marker(skill.id))) ids.push(skill.id);
      } catch {
        // Unreadable files are treated as not installed.
      }
    }
    return ids;
  }

  async install(id: string): Promise<string[]> {
    const skill = findMarketplaceSkill(id);
    if (!skill) throw new Error("Unknown skill.");
    await mkdir(this.#root, { recursive: true });
    await writeFile(
      join(this.#root, `${skill.id}.md`),
      `${marker(skill.id)}\n${skill.instructions}`,
      "utf8",
    );
    return this.installed();
  }

  async uninstall(id: string): Promise<string[]> {
    const skill = findMarketplaceSkill(id);
    if (!skill) throw new Error("Unknown skill.");
    const path = join(this.#root, `${skill.id}.md`);
    try {
      const text = await readFile(path, "utf8");
      // Never delete a file the owner wrote with the same name.
      if (text.startsWith(marker(skill.id))) await rm(path, { force: true });
    } catch {
      // Already gone.
    }
    return this.installed();
  }
}

/** First line of every skill a coworker wrote, so only those files are ever changed or removed. */
const LEARNED_MARKER = "<!-- sahkarmi-learned-skill:";
/** Files that start so are the app's own, not a skill the owner put there. */
export const OWN_SKILL_MARKS = [LEARNED_MARKER, MARKER];
const LEARNED_FOLDER = "Learned";

/** True for a note a coworker wrote for itself (save_skill): never a file of an answer. */
export async function isLearnedSkillFile(path: string): Promise<boolean> {
  try {
    const handle = await open(path, "r");
    try {
      const head = Buffer.alloc(64);
      const { bytesRead } = await handle.read(head, 0, head.length, 0);
      return head.subarray(0, bytesRead).toString("utf8").trimStart().startsWith(LEARNED_MARKER);
    } finally {
      await handle.close();
    }
  } catch {
    return false;
  }
}
export const MAX_LEARNED_SKILLS = 200;

export interface LearnedSkill {
  id: string;
  name: string;
  whenToUse: string;
  version: number;
  updatedAt: string;
  author: string;
  /** Path inside the Shared folder, e.g. "Skills/Learned/gst-invoice.md". */
  sharedPath: string;
}

export interface SaveLearnedSkillInput {
  name: string;
  whenToUse: string;
  steps: string;
  changeNote?: string;
  author: string;
}

/** A stable file name from a skill name: "GST invoice (B2B)" -> "gst-invoice-b2b". */
export function learnedSkillId(name: string): string {
  // Accents on Latin letters go; vowel signs of Hindi, Bangla, Arabic and others stay, or two
  // different names would become one and the later skill would replace the earlier (A19).
  return slugOf(name.normalize("NFKD").replace(/[\u0300-\u036f]/g, ""), /[^\p{L}\p{N}\p{M}]+/gu);
}

/** The id a skill got up to 0.42, when vowel signs were dropped. */
function olderSkillId(name: string): string {
  return slugOf(name.normalize("NFKD"), /[^\p{L}\p{N}]+/gu);
}

function slugOf(name: string, others: RegExp): string {
  const slug = name
    .toLowerCase()
    .replace(others, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  if (!slug) throw new Error("Give the skill a name.");
  return slug;
}

/**
 * Saves of one skill run one after another (two coworkers improving the same playbook at once
 * would otherwise both read version N and one change would be lost).
 */
const saveQueues = new Map<string, Promise<unknown>>();

function serialised<T>(key: string, work: () => Promise<T>): Promise<T> {
  const previous = saveQueues.get(key) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(work);
  saveQueues.set(key, next);
  void next
    .catch(() => undefined)
    .finally(() => {
      if (saveQueues.get(key) === next) saveQueues.delete(key);
    });
  return next;
}

function learnedRoot(sharedRoot: string): string {
  return join(sharedRoot, "Skills", LEARNED_FOLDER);
}

function parseLearned(id: string, text: string): LearnedSkill | null {
  if (!text.startsWith(`${LEARNED_MARKER} ${id} -->`)) return null;
  const field = (label: string) =>
    text.match(new RegExp(`^${label}: (.*)$`, "m"))?.[1]?.trim() ?? "";
  return {
    id,
    name: text.match(/^# (.+)$/m)?.[1]?.trim() ?? id,
    whenToUse: field("When to use"),
    version: Number.parseInt(field("Version"), 10) || 1,
    updatedAt: field("Updated"),
    author: field("By"),
    sharedPath: `Skills/${LEARNED_FOLDER}/${id}.md`,
  };
}

/**
 * Skills coworkers write for themselves after a hard task, kept as playbooks beside the
 * Marketplace skills (Shared/Skills/Learned). Saving under the same name improves the skill:
 * the version goes up and the change note is kept, so the owner can see how it grew.
 */
export class LearnedSkills {
  readonly #places: () => LearnedPlaces;

  /** One Shared folder, or the places of a workspace: what it learnt stays in it (A19). */
  constructor(places: string | (() => LearnedPlaces)) {
    this.#places = typeof places === "string" ? () => ({ shared: [places] }) : places;
  }

  get #root(): string {
    return learnedRoot(this.#places().shared[0] ?? "");
  }

  async list(): Promise<LearnedSkill[]> {
    const { shared, may } = this.#places();
    const skills = new Map<string, LearnedSkill>();
    for (const root of shared.map(learnedRoot)) {
      for (const name of await readdir(root).catch(() => [] as string[])) {
        const id = name.slice(0, -3);
        const path = join(root, name);
        if (!name.endsWith(".md") || skills.has(id) || may?.(path) === false) continue;
        const text = await readFile(path, "utf8").catch(() => null);
        const skill = text === null ? null : parseLearned(id, text);
        if (skill) skills.set(id, skill);
      }
    }
    return [...skills.values()].sort((left, right) =>
      right.updatedAt.localeCompare(left.updatedAt),
    );
  }

  /** The whole playbook, or null when there is no learned skill with that id. */
  async read(id: string): Promise<string | null> {
    const safe = learnedSkillId(id);
    const { shared, may } = this.#places();
    for (const root of shared.map(learnedRoot)) {
      const path = join(root, `${safe}.md`);
      const text = await readFile(path, "utf8").catch(() => null);
      if (text !== null && may?.(path) !== false && parseLearned(safe, text)) return text;
    }
    return null;
  }

  async save(input: SaveLearnedSkillInput): Promise<LearnedSkill> {
    const id = learnedSkillId(input.name.trim().slice(0, 120));
    return serialised(join(this.#root, id).toLowerCase(), () => this.#save(input));
  }

  async #save(input: SaveLearnedSkillInput): Promise<LearnedSkill> {
    const name = input.name.trim().slice(0, 120);
    let id = learnedSkillId(name);
    const older = olderSkillId(name);
    if (older !== id) {
      // A skill of the same name from 0.42 or before is improved, not written a second time.
      const text = await this.read(older);
      if (text !== null && parseLearned(older, text)?.name === name) id = older;
    }
    const steps = input.steps.trim();
    if (!steps) throw new Error("steps is required: the playbook itself.");
    if (looksSecret(steps)) {
      throw new Error("A skill must not contain passwords, OTPs, keys or card numbers.");
    }
    const path = join(this.#root, `${id}.md`);
    let previous: string | null = null;
    try {
      previous = await readFile(path, "utf8");
    } catch {
      // A new skill here; one from before the walls is carried on in this workspace's own copy.
      previous = await this.read(id);
    }
    if (previous !== null && !parseLearned(id, previous)) {
      throw new Error(`A file named ${id}.md that a coworker did not write is already there.`);
    }
    if (previous === null && (await this.list()).length >= MAX_LEARNED_SKILLS) {
      throw new Error(
        `There are already ${MAX_LEARNED_SKILLS} learned skills. Improve one instead.`,
      );
    }
    const old = previous ? parseLearned(id, previous) : null;
    const version = (old?.version ?? 0) + 1;
    const updatedAt = new Date().toISOString();
    const notes = previous?.split(/^## Change notes\s*$/m)[1]?.trim() ?? "";
    const note = `- v${version} (${updatedAt.slice(0, 10)}, ${input.author}): ${
      input.changeNote?.trim() || (version === 1 ? "First version." : "Improved.")
    }`;
    const text = [
      `${LEARNED_MARKER} ${id} -->`,
      `# ${name}`,
      "",
      `When to use: ${input.whenToUse.trim().replace(/\s+/g, " ").slice(0, 300)}`,
      `Version: ${version}`,
      `Updated: ${updatedAt}`,
      `By: ${input.author}`,
      "",
      "## Steps",
      "",
      steps,
      "",
      "## Change notes",
      "",
      [note, notes].filter(Boolean).join("\n"),
      "",
    ].join("\n");
    await mkdir(this.#root, { recursive: true });
    // Written beside it and renamed over it: a crash never leaves half a playbook.
    const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`;
    await writeFile(temporary, text, "utf8");
    await renameWithRetry(temporary, path);
    return parseLearned(id, text) as LearnedSkill;
  }

  async remove(id: string): Promise<LearnedSkill[]> {
    const safe = learnedSkillId(id);
    const { shared, may } = this.#places();
    for (const root of shared.map(learnedRoot)) {
      const path = join(root, `${safe}.md`);
      if (may?.(path) === false) continue;
      try {
        // Never delete a file the owner wrote with the same name.
        if (parseLearned(safe, await readFile(path, "utf8"))) await rm(path, { force: true });
      } catch {
        // Already gone.
      }
    }
    return this.list();
  }
}

/** Shared folders with playbooks, the workspace's own first, and which files it may see. */
export interface LearnedPlaces {
  shared: string[];
  may?: (path: string) => boolean;
}

/** Card numbers, OTP or password lines and API keys never go into a shared playbook. */
function looksSecret(text: string): boolean {
  return (
    /\b(?:\d[ -]?){13,19}\b/.test(text) ||
    /\b(?:password|passcode|otp|pin)\s*[:=]\s*\S+/i.test(text) ||
    /\b(?:sk|pk|ghp|xox[bp])[-_][A-Za-z0-9_-]{16,}/.test(text)
  );
}

/** Learned skill names for a coworker's instructions, read synchronously at thread start. */
export function learnedSkillNames(
  places: string | LearnedPlaces,
  limit = 30,
  allow: (id: string) => boolean = () => true,
  /** The Skills folder the instructions name; a playbook kept elsewhere shows its whole path. */
  beside = typeof places === "string" ? places : (places.shared.at(-1) ?? ""),
): string[] {
  const { shared, may }: LearnedPlaces = typeof places === "string" ? { shared: [places] } : places;
  const seen = new Set<string>();
  const found: string[] = [];
  for (const place of shared) {
    const root = learnedRoot(place);
    let names: string[] = [];
    try {
      names = readdirSync(root);
    } catch {
      // Nothing learnt here yet.
    }
    for (const name of names) {
      // Each one more is a question to the disk that holds the app.
      if (found.length >= limit) return found;
      const id = name.slice(0, -3);
      const path = join(root, name);
      if (!name.endsWith(".md") || seen.has(id) || !allow(id) || may?.(path) === false) continue;
      try {
        const skill = parseLearned(id, readFileSync(path, "utf8"));
        if (!skill) continue;
        seen.add(id);
        found.push(`${skill.name} (${place === beside ? `${LEARNED_FOLDER}/${name}` : path})`);
      } catch {
        // Unreadable files are skipped.
      }
    }
  }
  return found;
}

/** Names of installed skills, read synchronously when a coworker thread starts. */
export function installedSkillNames(
  sharedRoot: string,
  allow: (id: string) => boolean = () => true,
): string[] {
  const root = join(sharedRoot, "Skills");
  let names: string[];
  try {
    names = readdirSync(root);
  } catch {
    return [];
  }
  return MARKETPLACE_SKILLS.filter((skill) => {
    if (!names.includes(`${skill.id}.md`) || !allow(skill.id)) return false;
    try {
      return readFileSync(join(root, `${skill.id}.md`), "utf8").startsWith(marker(skill.id));
    } catch {
      return false;
    }
  }).map((skill) => `${skill.name} (${skill.id}.md)`);
}
