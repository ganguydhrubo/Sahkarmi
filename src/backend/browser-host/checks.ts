import { existsSync } from "node:fs";
import { extname, join } from "node:path";
import type { BrowserBounds } from "../../shared/ipc";
import { isRecord } from "../protocol";
import type { BrowserSnapshotElement } from "./types";

/**
 * Bounds from the renderer, in CSS pixels, turned into whole window pixels. Small float noise
 * (1236.0000122) never adds a pixel, and the result is never empty.
 */
export function validateBounds(input: BrowserBounds, zoom = 1): BrowserBounds {
  const raw = [input.x, input.y, input.width, input.height];
  if (!raw.every((value) => typeof value === "number" && Number.isFinite(value))) {
    throw new Error("Invalid browser bounds.");
  }
  const scale = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  const left = input.x * scale;
  const top = input.y * scale;
  const x = Math.max(0, Math.floor(left + 0.01));
  const y = Math.max(0, Math.floor(top + 0.01));
  const right = Math.max(x + 1, Math.ceil(left + input.width * scale - 0.01));
  const bottom = Math.max(y + 1, Math.ceil(top + input.height * scale - 0.01));
  return { x, y, width: right - x, height: bottom - y };
}

export function isSnapshotElement(value: unknown): value is BrowserSnapshotElement {
  return (
    isRecord(value) &&
    typeof value.ref === "string" &&
    typeof value.tag === "string" &&
    typeof value.name === "string" &&
    typeof value.disabled === "boolean" &&
    (value.role === null || typeof value.role === "string")
  );
}

/** A point on the page to click; `direct` marks a link that is clicked from the page itself. */
export function isInputPoint(value: unknown): value is { x: number; y: number; direct?: boolean } {
  return (
    isRecord(value) &&
    typeof value.x === "number" &&
    Number.isFinite(value.x) &&
    typeof value.y === "number" &&
    Number.isFinite(value.y)
  );
}

/** A free file name in the folder: "name.ext", then "name (2).ext", "name (3).ext", ... */
export function uniqueDownloadPath(root: string, name: string, reserved: Set<string>): string {
  const free = (path: string) => !reserved.has(path) && !existsSync(path);
  const first = join(root, name);
  if (free(first)) return first;
  const extension = extname(name);
  const stem = extension ? name.slice(0, -extension.length) : name;
  for (let copy = 2; ; copy += 1) {
    const candidate = join(root, `${stem} (${copy})${extension}`);
    if (free(candidate)) return candidate;
  }
}

export function delay(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}

/** The promise's own outcome, or an error with `message` once `ms` have passed. */
export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, fail) => {
    timer = setTimeout(() => fail(new Error(message)), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}
