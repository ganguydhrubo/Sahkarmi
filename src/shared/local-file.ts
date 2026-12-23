/**
 * Paths of files on this PC as models write them in an answer (A13 point 35). Used by the chat
 * to draw a link and by the backend to give the file its card. Network paths are never accepted:
 * opening one would contact another computer.
 */

const FILE_TYPES =
  "html?|md|markdown|txt|log|csv|tsv|json|xml|ya?ml|pdf|docx?|pptx?|xlsx?|png|jpe?g|gif|webp|avif|svg|bmp|css|jsx?|tsx?|py|sql|zip|mp4|mp3|wav";

const PC_PATH = /^[A-Za-z]:[\\/](?![\\/])/;
const MAC_PATH = /^\/(?:Users|home|private|tmp|var|Volumes)\//;

/** A bare path in running text: it ends at a known file type, so it may hold spaces. */
const BARE_PATH = `(?<![\\w/:%])(?:file:///?/?)?/?[A-Za-z]:[\\\\/](?:(?!, |[A-Za-z]:[\\\\/])[^<>"|?*\`\\n\\r()\\[\\]]){0,240}?\\.(?:${FILE_TYPES})(?!\\.?\\w)`;

/** The address part of a Markdown link that is not a web address: `<…>`, or up to the `)`. */
const LINK_TARGET = "<[^<>\\n]+>|(?!https?:|<)(?:[^()\\n]|\\([^()\\n]*\\))+";

export const LOCAL_LINK_SOURCE = `\\[([^\\]\\n]*)\\]\\((${LINK_TARGET})\\)`;
export const BARE_PATH_SOURCE = BARE_PATH;

/** True when the name ends in a type a coworker's result can have. */
export function hasFileType(name: string): boolean {
  return new RegExp(`\\.(?:${FILE_TYPES})$`, "i").test(name);
}

/** The plain path in a link address, or null when it is not a file on this PC. */
export function localFilePath(raw: string): string | null {
  let value = raw.trim();
  if (value.startsWith("<") && value.endsWith(">")) value = value.slice(1, -1).trim();
  // A Markdown title after the address: path "title".
  value = value.replace(/\s+"[^"]*"$/, "");
  if (/^file:/i.test(value)) {
    if (!/^file:\/\/\//i.test(value)) return null;
    value = value.slice("file://".length);
    try {
      value = decodeURIComponent(value);
    } catch {
      // a "%" that is part of the name
    }
  } else if (/%[0-9a-f]{2}/i.test(value) && !/\s/.test(value)) {
    try {
      value = decodeURIComponent(value);
    } catch {
      // a "%" that is part of the name
    }
  }
  if (/^\/[A-Za-z]:[\\/]/.test(value)) value = value.slice(1);
  if (!PC_PATH.test(value) && !MAC_PATH.test(value)) return null;
  // A place in the file: "page.ts:12", "page.ts#L12".
  value = value.replace(/(\.\w{1,8})(?::\d+(?::\d+)?|#[\w-]*)$/, "$1");
  for (const character of value) if (character.charCodeAt(0) < 32) return null;
  return value;
}

export function fileNameOf(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).at(-1) ?? path;
}

/** The same file however it is written: slashes, and letter case on Windows. */
export function samePathKey(path: string): string {
  return PC_PATH.test(path) ? path.replace(/\//g, "\\").toLowerCase() : path;
}

/** Every file on this PC an answer names, once each, in the order written. */
export function localFilesNamed(text: string): string[] {
  const found = new Map<string, string>();
  const pattern = new RegExp(`${LOCAL_LINK_SOURCE}|${BARE_PATH}`, "gi");
  for (const match of text.matchAll(pattern)) {
    const path = localFilePath(match[2] ?? match[0]);
    if (path && hasFileType(path) && !found.has(samePathKey(path))) {
      found.set(samePathKey(path), path);
    }
  }
  return [...found.values()];
}
