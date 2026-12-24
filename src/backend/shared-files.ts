import { constants } from "node:fs";
import { copyFile, lstat, mkdir, readdir } from "node:fs/promises";
import { basename, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import type { SharedFileEntry, SharedFolderListing } from "../shared/ipc";

const MAX_ENTRIES = 500;

/** Files sent with a message lie in Transfers, in a folder named by the message's id. */
const MESSAGE_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Browses the Shared folder of the workspace on screen; its coworkers read and write there. */
export class SharedFiles {
  readonly #rootNow: () => string;
  readonly #older: () => string | null;

  /** `older`: the folder with files of before each workspace had its own, for the one line. */
  constructor(root: string | (() => string), older: () => string | null = () => null) {
    this.#rootNow = typeof root === "string" ? () => root : root;
    this.#older = older;
  }

  get root(): string {
    return this.#root;
  }

  get #root(): string {
    return resolve(this.#rootNow());
  }

  /** Resolves a "/"-separated path relative to the shared root, refusing anything outside it. */
  resolve(relativePath = ""): string {
    const cleaned = relativePath.replaceAll("\\", "/").replace(/^\/+/, "");
    const target = resolve(this.#root, ...cleaned.split("/").filter(Boolean));
    const candidate = relative(this.#root, target);
    if (candidate.startsWith("..") || isAbsolute(candidate)) {
      throw new Error("That path is outside the Shared folder.");
    }
    return target;
  }

  async list(directory = ""): Promise<SharedFolderListing> {
    await mkdir(this.#root, { recursive: true, mode: 0o700 });
    const absolute = this.resolve(directory);
    const entries: SharedFileEntry[] = [];
    const look = async (folder: string, unpack: boolean): Promise<void> => {
      for (const dirent of await readdir(folder, { withFileTypes: true })) {
        if (dirent.name.startsWith(".") || entries.length >= MAX_ENTRIES) continue;
        if (!dirent.isFile() && !dirent.isDirectory()) continue;
        const path = join(folder, dirent.name);
        // An id says nothing to the owner: what was sent stands in the list itself.
        if (unpack && dirent.isDirectory() && MESSAGE_ID.test(dirent.name)) {
          await look(path, false).catch(() => {});
          continue;
        }
        const stats = await lstat(path).catch(() => null);
        if (!stats) continue;
        entries.push({
          name: dirent.name,
          path: toPosix(relative(this.#root, path)),
          kind: dirent.isDirectory() ? "directory" : "file",
          size: dirent.isDirectory() ? 0 : stats.size,
          modifiedAt: stats.mtime.toISOString(),
        });
      }
    };
    await look(absolute, relative(this.#root, absolute) === "Transfers");
    entries.sort((left, right) =>
      left.kind === right.kind
        ? right.modifiedAt.localeCompare(left.modifiedAt)
        : left.kind === "directory"
          ? -1
          : 1,
    );
    const root = this.#root;
    const older = this.#older();
    const where = { root, directory: toPosix(relative(root, absolute)), entries };
    return older ? { ...where, older } : where;
  }

  /** Copies files into the shared folder without overwriting existing ones. */
  async add(sourcePaths: string[], directory = ""): Promise<SharedFolderListing> {
    const target = this.resolve(directory);
    await mkdir(target, { recursive: true, mode: 0o700 });
    for (const source of sourcePaths) {
      const stats = await lstat(source);
      if (!stats.isFile()) continue;
      await copyFile(
        source,
        await availableName(target, basename(source)),
        constants.COPYFILE_EXCL,
      );
    }
    return this.list(directory);
  }
}

async function availableName(directory: string, name: string): Promise<string> {
  const extension = extname(name);
  const stem = name.slice(0, name.length - extension.length);
  for (let index = 0; index < 1_000; index += 1) {
    const candidate = join(directory, index === 0 ? name : `${stem} (${index})${extension}`);
    const exists = await lstat(candidate).then(
      () => true,
      () => false,
    );
    if (!exists) return candidate;
  }
  throw new Error(`Too many files named ${name}.`);
}

function toPosix(path: string): string {
  return path.split(sep).join("/");
}
