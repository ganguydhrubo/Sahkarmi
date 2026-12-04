import type { KnowledgeCitation } from "../../../../shared/ipc";
import type { BotProfile } from "../../data";

/** One piece of a chat message as drawn: plain text or a link, image, tag, emphasis or citation. */
export interface RichMessagePart {
  text: string;
  bot?: BotProfile;
  url?: string;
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

const LINK_PATTERN =
  /!\[([^\]\n]*)\]\(([^)\n]+)\)|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()]+)/gi;
const TRAILING_PUNCTUATION = /[.,!?;:]+$/;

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
  const flush = () => {
    if (plain) parts.push({ text: plain });
    plain = "";
  };
  for (const match of body.matchAll(LINK_PATTERN)) {
    const start = match.index ?? 0;
    plain += body.slice(cursor, start);
    cursor = start + match[0].length;
    const [whole, alt, src, label, labelledUrl, bareUrl] = match;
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
        flush();
        parts.push({ text: label ?? labelledUrl, url });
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
