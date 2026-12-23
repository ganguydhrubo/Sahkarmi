import type { AttachmentSummary, KnowledgeCitation } from "../../../../shared/ipc";
import {
  BARE_PATH_SOURCE,
  fileNameOf,
  hasFileType,
  LOCAL_LINK_SOURCE,
  localFilePath,
  samePathKey,
} from "../../../../shared/local-file";
import type { BotProfile } from "../../data";

/** One piece of a chat message as drawn: plain text or a link, image, tag, emphasis or citation. */
export interface RichMessagePart {
  text: string;
  bot?: BotProfile;
  url?: string;
  /** A file on this PC: its path as the coworker wrote it (A13 point 35). */
  file?: string;
  image?: string;
  emphasis?: "strong" | "code";
  citation?: KnowledgeCitation;
}

/** The normalised address for http(s) URLs only; anything else is refused. */
export function safeBrowserUrl(value: string): string | null {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function faviconUrl(value: string): string {
  return `${new URL(value).origin}/favicon.ico`;
}

export function escapeExpression(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
}

const LINK_PATTERN = new RegExp(
  [
    /!\[([^\]\n]*)\]\(([^)\n]+)\)/.source,
    /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/.source,
    LOCAL_LINK_SOURCE,
    // Code marks: a path alone inside them is a link, any other code stays code.
    /`([^`\n]+)`/.source,
    /(https?:\/\/[^\s<>()]+)/.source,
    `(${BARE_PATH_SOURCE})`,
  ].join("|"),
  "gi",
);
const TRAILING_PUNCTUATION = /[.,!?;:]+$/;

/** The label of a file link: never a raw path, code marks or nothing at all. */
function fileLabel(label: string, path: string): string {
  const clean = label.replace(/[`*]/g, "").trim();
  return !clean || clean === "…" || clean === "..." || localFilePath(clean)
    ? fileNameOf(path)
    : clean;
}

/**
 * Splits out Markdown images, Markdown links and bare web addresses. An image whose source is
 * refused by `imageSource`, or a link that is not a safe web address, stays as plain text.
 */
export function linkedMessageParts(
  body: string,
  imageSource: (raw: string) => string | null,
): RichMessagePart[] {
  const parts: RichMessagePart[] = [];
  let plain = "";
  let cursor = 0;
  /** "**[page](…)**": the bold marks around a link go with it. */
  const unwrapBold = () => {
    if (!plain.endsWith("**") || !body.startsWith("**", cursor)) return;
    plain = plain.slice(0, -2);
    cursor += 2;
  };
  const flush = () => {
    if (plain) parts.push({ text: plain });
    plain = "";
  };
  for (const match of body.matchAll(LINK_PATTERN)) {
    const start = match.index ?? 0;
    plain += body.slice(cursor, start);
    cursor = start + match[0].length;
    const [whole, alt, src, label, labelledUrl, fileText, fileTarget, code, bareUrl, barePath] =
      match;
    if (src !== undefined) {
      const image = imageSource(src);
      if (image) {
        flush();
        parts.push({ text: alt ?? "", image });
      } else {
        plain += whole;
      }
      continue;
    }
    if (labelledUrl !== undefined) {
      const url = safeBrowserUrl(labelledUrl);
      if (url) {
        unwrapBold();
        flush();
        parts.push({ text: label ?? labelledUrl, url });
      } else {
        plain += whole;
      }
      continue;
    }
    const target = fileTarget ?? code ?? barePath;
    if (target !== undefined) {
      const path =
        localFilePath(target) ??
        // "[page](out/page.html)": found among the answer's files by its name.
        (fileTarget !== undefined && /^[\w .()-]+(?:[\\/][\w .()-]+)*$/.test(fileTarget)
          ? fileTarget
          : null);
      if (path && hasFileType(path)) {
        unwrapBold();
        flush();
        parts.push({ text: fileLabel(fileText ?? "", path), file: path });
      } else {
        plain += whole;
      }
      continue;
    }
    const raw = bareUrl ?? whole;
    const trailing = TRAILING_PUNCTUATION.exec(raw)?.[0] ?? "";
    const trimmed = trailing ? raw.slice(0, -trailing.length) : raw;
    const url = trimmed ? safeBrowserUrl(trimmed) : null;
    if (url) {
      flush();
      parts.push({ text: trimmed, url });
      plain += trailing;
    } else {
      plain += whole;
    }
  }
  plain += body.slice(cursor);
  flush();
  return parts.length ? parts : [{ text: body }];
}

/** Turns "@Name" of a known coworker into a tag part; longest names are tried first. */
export function taggedMessageParts(body: string, bots: BotProfile[]): RichMessagePart[] {
  const named = bots.filter((bot) => bot.name.trim());
  if (named.length === 0) return [{ text: body }];
  const byName = new Map(named.map((bot) => [bot.name.toLowerCase(), bot] as const));
  const alternatives = [...byName.keys()]
    .sort((left, right) => right.length - left.length)
    .map(escapeExpression)
    .join("|");
  const pattern = new RegExp(`@(${alternatives})(?=$|[\\s.,!?;:()[\\]{}])`, "gi");
  const parts: RichMessagePart[] = [];
  let cursor = 0;
  for (const match of body.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (start > cursor) parts.push({ text: body.slice(cursor, start) });
    parts.push({ text: match[0], bot: byName.get((match[1] ?? "").toLowerCase()) });
    cursor = start + match[0].length;
  }
  if (cursor < body.length) parts.push({ text: body.slice(cursor) });
  return parts.length ? parts : [{ text: body }];
}

/** The card data of a file on this PC, from its path alone (same id as the backend gives it). */
export function linkedFile(path: string): AttachmentSummary {
  const local = localFilePath(path) ?? path;
  const native = /^[A-Za-z]:/.test(local) ? local.replace(/\//g, "\\") : local;
  let binary = "";
  for (const byte of new TextEncoder().encode(native)) binary += String.fromCharCode(byte);
  const id = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return {
    id: `local:${id}`,
    name: fileNameOf(native),
    size: 0,
    kind: "file",
    mimeType: "application/octet-stream",
    previewKind: "none",
    previewUrl: `sahkarmi-attachment://local/${id}`,
  };
}

function pathOfId(id: string): string | null {
  if (!id.startsWith("local:")) return null;
  try {
    const binary = atob(id.slice("local:".length).replace(/-/g, "+").replace(/_/g, "/"));
    return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
  } catch {
    return null;
  }
}

/** The card a link means: the same file, or for a name without its folder the same ending. */
export function findLinked(
  path: string,
  files: readonly AttachmentSummary[],
): AttachmentSummary | undefined {
  const local = localFilePath(path);
  if (local) {
    const wanted = samePathKey(local);
    return files.find((file) => {
      const own = pathOfId(file.id);
      return own !== null && samePathKey(own) === wanted;
    });
  }
  const ending = path
    .replace(/^\.[\\/]/, "")
    .replace(/\\/g, "/")
    .toLowerCase();
  return (
    files.find((file) =>
      `/${(pathOfId(file.id) ?? file.name).replace(/\\/g, "/").toLowerCase()}`.endsWith(
        `/${ending}`,
      ),
    ) ?? files.find((file) => file.name.toLowerCase() === ending.split("/").at(-1))
  );
}
