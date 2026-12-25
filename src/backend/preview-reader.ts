import { readFile, stat } from "node:fs/promises";
import { basename } from "node:path";
import {
  type PreviewBlock,
  type PreviewDocument,
  type PreviewSheet,
  type PreviewSlide,
  type PreviewSlideBox,
  previewKindOf,
} from "../shared/preview";
import { decodeXml, readZip, stripTags } from "./attachment-text";

/**
 * Reads a file for the Preview pane (main process, offline). Office files are ZIPs of XML and
 * are read as data only: no macro, script, external link or embedded object is ever run or
 * fetched. Very large files are cut and say so.
 */
const MAX_BYTES = 60 * 1024 * 1024;
const MAX_TEXT = 400_000;
const MAX_ROWS = 2_000;
const MAX_COLUMNS = 60;
const MAX_BLOCKS = 4_000;
const MAX_SLIDES = 300;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
/** All pictures of one deck together, so a big deck stays light to send and draw. */
const MAX_DECK_IMAGE_BYTES = 16 * 1024 * 1024;

export async function readPreview(
  path: string,
  options: { name?: string; url: string },
): Promise<PreviewDocument> {
  const name = options.name ?? basename(path);
  const kind = previewKindOf(name);
  if (kind === "html" || kind === "image" || kind === "pdf") return { kind, url: options.url };
  if (kind === "other") return { kind: "other" };
  const size = (await stat(path)).size;
  if (size > MAX_BYTES) return { kind: "other" };
  const buffer = await readFile(path);
  switch (kind) {
    case "text":
    case "markdown": {
      const all = buffer.toString("utf8");
      return { kind, text: all.slice(0, MAX_TEXT), truncated: all.length > MAX_TEXT };
    }
    case "table":
      return {
        kind: "table",
        sheets: /\.xlsx$/i.test(name) ? xlsxSheets(buffer) : [csvSheet(buffer, name)],
      };
    case "document":
      return docxBlocks(buffer);
    case "slides":
      return pptxSlides(buffer);
    default:
      return { kind: "other" };
  }
}

// --- CSV / TSV --------------------------------------------------------------------------------

/** RFC 4180 CSV (quotes, doubled quotes, line breaks in quotes); tab-separated for .tsv. */
export function csvSheet(buffer: Buffer, name: string): PreviewSheet {
  const text = buffer.toString("utf8").replace(/^﻿/, "");
  const separator = /\.tsv$/i.test(name) ? "\t" : guessSeparator(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let truncated = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
      continue;
    }
    if (char === '"' && cell === "") quoted = true;
    else if (char === separator) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row.slice(0, MAX_COLUMNS));
      if (row.length > MAX_COLUMNS) truncated = true;
      row = [];
      cell = "";
      if (rows.length >= MAX_ROWS) {
        truncated = index < text.length - 1;
        break;
      }
    } else cell += char;
  }
  if ((cell !== "" || row.length > 0) && rows.length < MAX_ROWS) {
    row.push(cell);
    rows.push(row.slice(0, MAX_COLUMNS));
  }
  return { name: basename(name), rows, truncated };
}

function guessSeparator(text: string): string {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const counts = [",", ";", "\t"].map(
    (separator) => [separator, first.split(separator).length] as const,
  );
  return counts.sort((a, b) => b[1] - a[1])[0]?.[0] ?? ",";
}

// --- Excel ------------------------------------------------------------------------------------

/** Each sheet as rows of shown text: shared strings, numbers, dates and booleans. */
export function xlsxSheets(buffer: Buffer): PreviewSheet[] {
  const entries = readZip(buffer);
  const shared: string[] = [];
  const sharedXml = entries.get("xl/sharedStrings.xml")?.toString("utf8");
  if (sharedXml) {
    for (const match of sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      shared.push(decodeXml(stripTags(match[1] ?? "")));
    }
  }
  const dateStyles = dateStyleIndexes(entries.get("xl/styles.xml")?.toString("utf8") ?? "");
  const workbook = entries.get("xl/workbook.xml")?.toString("utf8") ?? "";
  const rels = entries.get("xl/_rels/workbook.xml.rels")?.toString("utf8") ?? "";
  const targets = new Map<string, string>();
  for (const rel of rels.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = rel[1]?.match(/\bId="([^"]+)"/)?.[1];
    const target = rel[1]?.match(/\bTarget="([^"]+)"/)?.[1];
    if (id && target) targets.set(id, target.replace(/^\/?xl\//, "").replace(/^\//, ""));
  }
  const named: Array<{ name: string; part: string }> = [];
  for (const sheet of workbook.matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const name = decodeXml(sheet[1]?.match(/\bname="([^"]*)"/)?.[1] ?? "");
    const rid = sheet[1]?.match(/\br:id="([^"]+)"/)?.[1];
    const target = rid ? targets.get(rid) : undefined;
    if (target) named.push({ name, part: `xl/${target}` });
  }
  const parts = named.length
    ? named
    : [...entries.keys()]
        .filter((key) => /^xl\/worksheets\/sheet\d+\.xml$/.test(key))
        .sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]))
        .map((part, index) => ({ name: `Sheet ${index + 1}`, part }));
  return parts.map(({ name, part }) => {
    const xml = entries.get(part)?.toString("utf8") ?? "";
    const rows: string[][] = [];
    let truncated = false;
    for (const row of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      if (rows.length >= MAX_ROWS) {
        truncated = true;
        break;
      }
      const cells: string[] = [];
      for (const cell of (row[1] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attributes = cell[1] ?? "";
        const inner = cell[2] ?? "";
        const ref = attributes.match(/\br="([A-Z]+)\d+"/)?.[1];
        const column = ref ? columnIndex(ref) : cells.length;
        if (column >= MAX_COLUMNS) {
          truncated = true;
          continue;
        }
        while (cells.length < column) cells.push("");
        cells[column] = cellText(attributes, inner, shared, dateStyles);
      }
      rows.push(cells);
    }
    return { name, rows, truncated };
  });
}

function columnIndex(letters: string): number {
  let index = 0;
  for (const letter of letters) index = index * 26 + (letter.charCodeAt(0) - 64);
  return index - 1;
}

function cellText(attributes: string, inner: string, shared: string[], dateStyles: Set<number>) {
  const type = attributes.match(/\bt="([^"]+)"/)?.[1];
  const style = Number(attributes.match(/\bs="(\d+)"/)?.[1] ?? -1);
  const value = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "";
  // A formula whose result the file does not hold (another program works it out on opening):
  // shown as the formula, never as an empty cell.
  const formula = value === "" ? inner.match(/<f\b[^>]*>([\s\S]*?)<\/f>/)?.[1] : undefined;
  if (formula) return `=${decodeXml(formula)}`;
  if (type === "s") return shared[Number(value)] ?? "";
  if (type === "inlineStr")
    return decodeXml(stripTags(inner.match(/<is>([\s\S]*?)<\/is>/)?.[1] ?? ""));
  if (type === "b") return value === "1" ? "TRUE" : "FALSE";
  if (type === "str" || type === "e") return decodeXml(value);
  if (value !== "" && dateStyles.has(style)) return excelDate(Number(value));
  return decodeXml(value);
}

/** Style indexes whose number format is a date (built-in 14 to 22, or a custom d/m/y format). */
function dateStyleIndexes(styles: string): Set<number> {
  const custom = new Set<number>();
  for (const format of styles.matchAll(
    /<numFmt\b[^>]*numFmtId="(\d+)"[^>]*formatCode="([^"]*)"/g,
  )) {
    const code = decodeXml(format[2] ?? "").replace(/"[^"]*"|\[[^\]]*\]/g, "");
    if (/[dmy]/i.test(code) && !/^[#0.,%\s]*$/.test(code)) custom.add(Number(format[1]));
  }
  const indexes = new Set<number>();
  const xfs = styles.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1] ?? "";
  let index = 0;
  for (const xf of xfs.matchAll(/<xf\b([^>]*)/g)) {
    const id = Number(xf[1]?.match(/numFmtId="(\d+)"/)?.[1] ?? 0);
    if ((id >= 14 && id <= 22) || custom.has(id)) indexes.add(index);
    index += 1;
  }
  return indexes;
}

function excelDate(serial: number): string {
  if (!Number.isFinite(serial)) return String(serial);
  const date = new Date(Date.UTC(1899, 11, 30) + Math.round(serial * 86_400_000));
  const iso = date.toISOString();
  return serial % 1 === 0 ? iso.slice(0, 10) : `${iso.slice(0, 10)} ${iso.slice(11, 16)}`;
}

// --- Word -------------------------------------------------------------------------------------

/** Headings, paragraphs, list items, tables and pictures, in reading order ("Simplified view"). */
export function docxBlocks(buffer: Buffer): PreviewDocument {
  const entries = readZip(buffer);
  const xml = entries.get("word/document.xml")?.toString("utf8") ?? "";
  const rels = entries.get("word/_rels/document.xml.rels")?.toString("utf8") ?? "";
  const media = new Map<string, string>();
  for (const rel of rels.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = rel[1]?.match(/\bId="([^"]+)"/)?.[1];
    const target = rel[1]?.match(/\bTarget="([^"]+)"/)?.[1];
    const external = /TargetMode="External"/.test(rel[1] ?? "");
    if (id && target && !external)
      media.set(id, `word/${target.replace(/^\//, "").replace(/^word\//, "")}`);
  }
  const body = xml.match(/<w:body>([\s\S]*)<\/w:body>/)?.[1] ?? "";
  const blocks: PreviewBlock[] = [];
  // Top-level paragraphs and tables, in order.
  for (const part of body.matchAll(
    /<w:tbl>([\s\S]*?)<\/w:tbl>|<w:p\b[^>]*>([\s\S]*?)<\/w:p>|<w:p\b[^>]*\/>/g,
  )) {
    if (blocks.length >= MAX_BLOCKS) return { kind: "document", blocks, truncated: true };
    if (part[1] !== undefined) {
      const rows: string[][] = [];
      for (const row of part[1].matchAll(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g)) {
        const cells = [...(row[1] ?? "").matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g)].map((cell) =>
          paragraphText(cell[1] ?? ""),
        );
        rows.push(cells.slice(0, MAX_COLUMNS));
      }
      blocks.push({ type: "table", rows });
      continue;
    }
    const paragraph = part[2] ?? "";
    for (const picture of paragraph.matchAll(/<a:blip\b[^>]*r:embed="([^"]+)"/g)) {
      const target = media.get(picture[1] ?? "");
      const bytes = target ? entries.get(target) : undefined;
      if (target && bytes && bytes.length <= MAX_IMAGE_BYTES) {
        const type = imageType(target);
        if (type)
          blocks.push({
            type: "image",
            src: `data:${type};base64,${bytes.toString("base64")}`,
            alt: "",
          });
      }
    }
    const text = paragraphText(paragraph);
    if (!text.trim()) continue;
    const style = paragraph.match(/<w:pStyle w:val="([^"]+)"/)?.[1] ?? "";
    const heading =
      style.match(/^(?:Heading|heading)(\d)$/)?.[1] ?? (style === "Title" ? "1" : null);
    if (heading) blocks.push({ type: "heading", level: Number(heading), text });
    else if (/<w:numPr>/.test(paragraph)) {
      const depth = Number(paragraph.match(/<w:ilvl w:val="(\d+)"/)?.[1] ?? 0);
      blocks.push({ type: "item", text, depth });
    } else blocks.push({ type: "paragraph", text });
  }
  return { kind: "document", blocks, truncated: false };
}

function paragraphText(xml: string): string {
  return decodeXml(
    stripTags(
      xml
        .replace(/<w:tab\/>/g, "\t")
        .replace(/<w:br\/>/g, "\n")
        .replace(/<\/w:p>/g, "\n"),
    ),
  ).trim();
}

function imageType(path: string): string | null {
  const extension = path.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
  return (
    (
      {
        png: "image/png",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        gif: "image/gif",
        webp: "image/webp",
        bmp: "image/bmp",
      } as Record<string, string>
    )[extension] ?? null
  );
}

// --- PowerPoint -------------------------------------------------------------------------------

/** Slide by slide: the title and the text lines ("slide text view"). */
export function pptxSlides(buffer: Buffer): PreviewDocument {
  const entries = readZip(buffer);
  const names = [...entries.keys()]
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => Number(a.match(/\d+/)?.[0]) - Number(b.match(/\d+/)?.[0]));
  const size = (entries.get("ppt/presentation.xml")?.toString("utf8") ?? "").match(
    /<p:sldSz\b[^>]*cx="(\d+)"[^>]*cy="(\d+)"/,
  );
  const slideW = Number(size?.[1] ?? 12_192_000);
  const slideH = Number(size?.[2] ?? 6_858_000);
  let imageBudget = MAX_DECK_IMAGE_BYTES;
  const slides: PreviewSlide[] = [];
  for (const name of names.slice(0, MAX_SLIDES)) {
    const xml = entries.get(name)?.toString("utf8") ?? "";
    const relsName = name.replace(/^ppt\/slides\/(slide\d+\.xml)$/, "ppt/slides/_rels/$1.rels");
    const media = new Map<string, string>();
    for (const rel of (entries.get(relsName)?.toString("utf8") ?? "").matchAll(
      /<Relationship\b([^>]*)\/?>/g,
    )) {
      const id = rel[1]?.match(/\bId="([^"]+)"/)?.[1];
      const target = rel[1]?.match(/\bTarget="([^"]+)"/)?.[1];
      if (!id || !target || /TargetMode="External"/.test(rel[1] ?? "")) continue;
      media.set(id, slidePath(target));
    }
    let title = "";
    const lines: string[] = [];
    const boxes: PreviewSlideBox[] = [];
    const unplaced: string[] = [];
    for (const shape of xml.matchAll(/<p:(sp|pic)\b[^>]*>([\s\S]*?)<\/p:\1>/g)) {
      const kind = shape[1];
      const inner = shape[2] ?? "";
      const placeholder = inner.match(/<p:ph\b([^>]*)\/?>/)?.[1];
      const isTitle = placeholder !== undefined && /type="(?:title|ctrTitle)"/.test(placeholder);
      const place = boxPlace(inner, slideW, slideH, placeholder, isTitle);
      if (kind === "pic") {
        const id = inner.match(/<a:blip\b[^>]*r:embed="([^"]+)"/)?.[1];
        const target = id ? media.get(id) : undefined;
        const bytes = target ? entries.get(target) : undefined;
        const type = target ? imageType(target) : null;
        if (place && bytes && type && bytes.length <= imageBudget) {
          imageBudget -= bytes.length;
          boxes.push({ ...place, image: `data:${type};base64,${bytes.toString("base64")}` });
        }
        continue;
      }
      const paragraphs = [...inner.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)]
        .map((paragraph) => decodeXml(stripTags(paragraph[1] ?? "")).trim())
        .filter(Boolean);
      if (isTitle && !title) title = paragraphs.join(" ");
      else lines.push(...paragraphs);
      const spPr = inner.match(/<p:spPr\b[^>]*>([\s\S]*?)<\/p:spPr>/)?.[1] ?? "";
      // The shape's own fill (not its outline's).
      const fill = colour(
        spPr
          .replace(/<a:ln\b[\s\S]*?<\/a:ln>/g, "")
          .match(/<a:solidFill>([\s\S]*?)<\/a:solidFill>/)?.[1],
      );
      const run = inner.match(/<a:rPr\b([^>]*)>([\s\S]*?)<\/a:rPr>|<a:rPr\b([^>]*)\/>/);
      const runAttrs = run?.[1] ?? run?.[3] ?? "";
      const sz = Number(runAttrs.match(/\bsz="(\d+)"/)?.[1] ?? 0);
      const align = inner.match(/<a:pPr\b[^>]*algn="(l|ctr|r)"/)?.[1];
      if (!place) {
        // Text with no place of its own (and no layout place): gathered into one body box.
        if (paragraphs.length && !isTitle) unplaced.push(...paragraphs);
        continue;
      }
      if (!paragraphs.length && !fill) continue;
      boxes.push({
        ...place,
        ...(isTitle ? { title: true } : {}),
        ...(paragraphs.length ? { text: paragraphs.slice(0, 40) } : {}),
        ...(sz ? { size: sz / 100 } : {}),
        ...(/\bb="1"/.test(runAttrs) ? { bold: true } : {}),
        ...(align ? { align: align === "ctr" ? "center" : align === "r" ? "end" : "start" } : {}),
        ...(colour(run?.[2]?.match(/<a:solidFill>([\s\S]*?)<\/a:solidFill>/)?.[1])
          ? { color: colour(run?.[2]?.match(/<a:solidFill>([\s\S]*?)<\/a:solidFill>/)?.[1]) }
          : {}),
        ...(fill ? { fill } : {}),
      });
    }
    if (unplaced.length) {
      const top = boxes.some((box) => box.title) ? 0.3 : 0.08;
      boxes.push({ x: 0.08, y: top, w: 0.84, h: 0.92 - top, text: unplaced.slice(0, 40) });
    }
    const background = colour(
      xml.match(/<p:bg>[\s\S]*?<a:solidFill>([\s\S]*?)<\/a:solidFill>[\s\S]*?<\/p:bg>/)?.[1],
    );
    slides.push({ title, lines, ...(background ? { background } : {}), boxes });
  }
  return {
    kind: "slides",
    slides,
    truncated: names.length > MAX_SLIDES,
    widthPt: slideW / 12_700,
    ratio: slideW / slideH,
  };
}

/** "../media/image1.png" from a slide is "ppt/media/image1.png" in the file. */
function slidePath(target: string): string {
  const parts = ["ppt", "slides"];
  for (const part of target.replace(/^\//, "").split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return target.startsWith("/") ? target.slice(1) : parts.join("/");
}

/**
 * Where a shape sits, as fractions of the slide. A title or body placeholder without its own
 * place takes the usual layout place (the layout itself is not read).
 */
function boxPlace(
  inner: string,
  slideW: number,
  slideH: number,
  placeholder: string | undefined,
  isTitle: boolean,
): Pick<PreviewSlideBox, "x" | "y" | "w" | "h"> | null {
  const off = inner.match(/<a:off\b[^>]*x="(-?\d+)"[^>]*y="(-?\d+)"/);
  const ext = inner.match(/<a:ext\b[^>]*cx="(\d+)"[^>]*cy="(\d+)"/);
  if (off && ext) {
    const clamp = (value: number) => Math.min(1, Math.max(0, value));
    return {
      x: clamp(Number(off[1]) / slideW),
      y: clamp(Number(off[2]) / slideH),
      w: clamp(Number(ext[1]) / slideW),
      h: clamp(Number(ext[2]) / slideH),
    };
  }
  if (placeholder === undefined) return null;
  if (/type="ctrTitle"/.test(placeholder)) return { x: 0.08, y: 0.24, w: 0.84, h: 0.22 };
  if (isTitle) return { x: 0.06, y: 0.06, w: 0.88, h: 0.18 };
  if (/type="subTitle"/.test(placeholder)) return { x: 0.12, y: 0.42, w: 0.76, h: 0.3 };
  return { x: 0.06, y: 0.27, w: 0.88, h: 0.66 };
}

/** Only a plain RGB colour is drawn; theme colours fall back to the page's own. */
function colour(fill: string | undefined): string | undefined {
  const hex = fill?.match(/<a:srgbClr\b[^>]*val="([0-9A-Fa-f]{6})"/)?.[1];
  return hex ? `#${hex.toLowerCase()}` : undefined;
}
