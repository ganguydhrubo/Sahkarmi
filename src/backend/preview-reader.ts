import { readFile, stat } from "node:fs/promises";
import { basename } from "node:path";
import {
  type PreviewBlock,
  type PreviewDocument,
  type PreviewSheet,
  type PreviewSlide,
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
  const slides: PreviewSlide[] = [];
  for (const name of names.slice(0, MAX_SLIDES)) {
    const xml = entries.get(name)?.toString("utf8") ?? "";
    let title = "";
    const lines: string[] = [];
    for (const shape of xml.matchAll(/<p:sp\b[^>]*>([\s\S]*?)<\/p:sp>/g)) {
      const inner = shape[1] ?? "";
      const isTitle = /<p:ph\b[^>]*type="(?:title|ctrTitle)"/.test(inner);
      const paragraphs = [...inner.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)]
        .map((paragraph) => decodeXml(stripTags(paragraph[1] ?? "")).trim())
        .filter(Boolean);
      if (isTitle && !title) title = paragraphs.join(" ");
      else lines.push(...paragraphs);
    }
    slides.push({ title, lines });
  }
  return { kind: "slides", slides, truncated: names.length > MAX_SLIDES };
}
