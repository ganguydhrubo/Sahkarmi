import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { decodeXml, readZip, stripTags } from "../attachment-text";
import { parseDelimited } from "../knowledge/document-extractors";
import { headingRow } from "./columns";
import { money, text } from "./money";

/**
 * Reads tables and keeps the place of every cell: the real address in a sheet, the row in a CSV
 * file, the page in a PDF. Chats and Knowledge keep their own readers (they want text).
 */
export interface Cell {
  text: string;
  /** A date cell of a sheet, already as 2026-12-23. */
  date?: string;
  /** A number cell of a sheet, exact decimal text: no guess about its marks is needed. */
  number?: string;
  /** The currency mark its number format shows beside it ("€", "USD"). */
  mark?: string;
}

export interface RawTable {
  sheet: string | null;
  /** Rows by their number in the file; a cell that is empty is missing from its row. */
  /** A PDF is one table over its pages, so there the page stands with the row. */
  rows: Array<{ row: number; page?: number; cells: Map<number, Cell> }>;
}

export type ReadProblem = "scan" | "empty" | "locked" | "too-big" | "unknown";
export class TableProblem extends Error {
  constructor(readonly problem: ReadProblem) {
    super(`This file cannot be read as a table: ${problem}`);
  }
}

const MAX_BYTES = 60 * 1024 * 1024;
const MAX_ROWS = 200_000;
export const TABLE_FILES = [".xlsx", ".xlsm", ".csv", ".tsv", ".txt", ".pdf"];

export async function readTables(
  path: string,
  buffer?: Buffer,
  encoding = "windows-1252",
): Promise<RawTable[]> {
  const data = buffer ?? (await readFile(path));
  if (data.length > MAX_BYTES) throw new TableProblem("too-big");
  const kind = extname(path).toLowerCase();
  if (!TABLE_FILES.includes(kind)) throw new TableProblem("unknown");
  const tables =
    kind === ".pdf"
      ? await pdfTables(data)
      : kind.startsWith(".xls")
        ? sheetTables(data)
        : [delimitedTable(decodeText(data, encoding), kind === ".tsv" ? "\t" : null)];
  const filled = tables.filter((table) => table.rows.length > 0);
  if (filled.length === 0) throw new TableProblem("empty");
  return filled;
}

/** 0 → "A", 27 → "AB". */
export function columnLetter(index: number): string {
  let name = "";
  for (let left = index + 1; left > 0; left = Math.floor((left - 1) / 26)) {
    name = String.fromCharCode(65 + ((left - 1) % 26)) + name;
  }
  return name;
}

const columnIndex = (letters: string) =>
  [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;

// ---------------------------------------------------------------------------------------------
// XLSX

const BUILT_IN_DATES = new Set([
  14, 15, 16, 17, 22, 27, 28, 29, 30, 31, 34, 35, 36, 50, 51, 52, 53, 54, 55, 56, 57, 58,
]);

/** The currency a number format writes: [$€-407], [$USD], "₹" or a plain sign. */
function formatMark(code: string): string | null {
  const named = /\[\$([^\]-]+)(?:-[^\]]*)?\]/.exec(code)?.[1]?.trim();
  if (named) return named;
  const plain = code.replace(/\[[^\]]*\]/g, "");
  return /\p{Sc}/u.exec(plain)?.[0] ?? /"\s*([\p{L}.]{2,4})\s*"/u.exec(plain)?.[1] ?? null;
}

interface Styles {
  dates: Set<number>;
  percents: Set<number>;
  marks: Map<number, string>;
}

/** Cell styles that show a number as a date, as a percent or as money of a country. */
export function numberStyles(xml: string): Styles {
  const custom = new Set<number>();
  const written = new Map<number, string>();
  const marks = new Map<number, string>();
  const percent = new Set([9, 10]);
  for (const format of xml.matchAll(/<numFmt\b[^>]*>/g)) {
    const id = Number(/\bnumFmtId="(\d+)"/.exec(format[0])?.[1]);
    const whole = decodeXml(/\bformatCode="([^"]*)"/.exec(format[0])?.[1] ?? "");
    const mark = formatMark(whole);
    if (mark) written.set(id, mark);
    const code = whole.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, "").toLowerCase();
    if (code.includes("%")) percent.add(id);
    // Hours alone are a length of time, not a day.
    if (/[yd]/.test(code) || /m{3,}/.test(code)) custom.add(id);
  }
  const dates = new Set<number>();
  const percents = new Set<number>();
  const list = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(xml)?.[1] ?? "";
  let index = 0;
  for (const style of list.matchAll(/<xf\b[^>]*>/g)) {
    const id = Number(/\bnumFmtId="(\d+)"/.exec(style[0])?.[1]);
    if (BUILT_IN_DATES.has(id) || custom.has(id)) dates.add(index);
    if (percent.has(id)) percents.add(index);
    const mark = written.get(id);
    if (mark) marks.set(index, mark);
    index += 1;
  }
  return { dates, percents, marks };
}

/** Excel's day number as a date; 1900 wrongly has a 29 February there. */
export function serialDate(serial: number, from1904: boolean): string | null {
  if (!Number.isFinite(serial) || serial < 1 || serial > 80_000) return null;
  const start = from1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, serial < 60 ? 31 : 30);
  return new Date(start + Math.floor(serial) * 86_400_000).toISOString().slice(0, 10);
}

function sheetTables(buffer: Buffer): RawTable[] {
  // An Excel file with a password is another kind of container.
  if (buffer.length > 8 && buffer.readUInt32BE(0) === 0xd0cf11e0) throw new TableProblem("locked");
  let entries: Map<string, Buffer>;
  try {
    entries = readZip(buffer, { entry: 300 * 1024 * 1024, total: 600 * 1024 * 1024 });
  } catch {
    throw new TableProblem("unknown");
  }
  const part = (name: string) => entries.get(name)?.toString("utf8") ?? "";
  const workbook = part("xl/workbook.xml");
  if (!workbook) throw new TableProblem("unknown");
  const from1904 = /<workbookPr\b[^>]*\bdate1904="(1|true)"/.test(workbook);
  const shared = [
    ...part("xl/sharedStrings.xml").matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g),
  ].map(
    // The reading aid of Japanese text (rPh) is not part of the word.
    (match) => decodeXml(stripTags((match[1] ?? "").replace(/<rPh\b[\s\S]*?<\/rPh>/g, ""))),
  );
  const styles = numberStyles(part("xl/styles.xml"));
  const targets = new Map<string, string>();
  for (const rel of part("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /\bId="([^"]+)"/.exec(rel[0])?.[1];
    const target = /\bTarget="([^"]+)"/.exec(rel[0])?.[1];
    if (id && target) targets.set(id, target.replace(/^\/?(xl\/)?/, "xl/"));
  }
  const tables: RawTable[] = [];
  for (const sheet of workbook.matchAll(/<sheet\b[^>]*>/g)) {
    const name = decodeXml(/\bname="([^"]*)"/.exec(sheet[0])?.[1] ?? "");
    const target = targets.get(/\br:id="([^"]+)"/.exec(sheet[0])?.[1] ?? "");
    if (!target?.startsWith("xl/worksheets/")) continue;
    const xml = entries.get(target);
    // A sheet left out by the size limit must never look like a sheet without rows.
    if (!xml) throw new TableProblem("too-big");
    tables.push({
      sheet: name,

      rows: sheetRows(xml.toString("utf8"), shared, styles, from1904),
    });
  }
  return tables;
}

function sheetRows(
  xml: string,
  shared: string[],
  styles: Styles,
  from1904: boolean,
): RawTable["rows"] {
  const rows: RawTable["rows"] = [];
  let last = 0;
  for (const row of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const number = Number(/\br="(\d+)"/.exec(row[1] ?? "")?.[1] ?? last + 1);
    last = number;
    const cells = new Map<number, Cell>();
    let next = 0;
    for (const cell of (row[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attributes = cell[1] ?? "";
      const letters = /\br="([A-Z]+)\d+"/.exec(attributes)?.[1];
      const column = letters ? columnIndex(letters) : next;
      next = column + 1;
      const inner = cell[2] ?? "";
      const type = /\bt="([^"]+)"/.exec(attributes)?.[1];
      const raw = decodeXml(/<v\b[^>]*>([^<]*)<\/v>/.exec(inner)?.[1] ?? "");
      if (type === "s" || type === "str" || type === "inlineStr" || type === "e") {
        const words =
          type === "s"
            ? (shared[Number(raw)] ?? "")
            : type === "inlineStr"
              ? decodeXml(stripTags(inner))
              : raw;
        if (words.trim()) cells.set(column, { text: words.trim() });
        continue;
      }
      if (!raw) continue;
      if (type === "d") {
        cells.set(column, { text: raw.slice(0, 10), date: raw.slice(0, 10) });
        continue;
      }
      if (type === "b") {
        cells.set(column, { text: raw === "1" ? "TRUE" : "FALSE" });
        continue;
      }
      const style = Number(/\bs="(\d+)"/.exec(attributes)?.[1] ?? -1);
      const date = styles.dates.has(style) ? serialDate(Number(raw), from1904) : null;
      if (date) {
        cells.set(column, { text: date, date });
        continue;
      }
      if (!/^-?\d*\.?\d+(e[+-]?\d+)?$/i.test(raw)) {
        cells.set(column, { text: raw });
        continue;
      }
      // Excel keeps 15 digits; the rest of "0.30000000000000004" is noise of the file format.
      const exact = text(money(raw).toSignificantDigits(15));
      if (styles.percents.has(style)) {
        const percent = text(money(exact).times(100));
        cells.set(column, { text: `${percent}%`, number: percent });
        continue;
      }
      const mark = styles.marks.get(style);
      cells.set(column, { text: exact, number: exact, ...(mark ? { mark } : {}) });
    }
    if (cells.size > 0) rows.push({ row: number, cells });
    if (rows.length > MAX_ROWS) throw new TableProblem("too-big");
  }
  return rows;
}

// ---------------------------------------------------------------------------------------------
// CSV, TSV and text exports

/** The older encoding programs of each language still write. */
export const OLD_ENCODINGS: Record<string, string> = {
  ar: "windows-1256",
  he: "windows-1255",
  ja: "shift_jis",
  ko: "euc-kr",
  pl: "windows-1250",
  ru: "windows-1251",
  tr: "windows-1254",
  zh: "gb18030",
};

export function decodeText(data: Buffer, old: string): string {
  if (data[0] === 0xff && data[1] === 0xfe) return new TextDecoder("utf-16le").decode(data);
  if (data[0] === 0xfe && data[1] === 0xff) return new TextDecoder("utf-16be").decode(data);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder(old).decode(data);
  }
}

/** The separator that splits the first rows into the same number of cells. */
export function findSeparator(content: string): string {
  const head = content.slice(0, 20_000);
  let best = ",";
  let bestScore = 0;
  for (const separator of [",", ";", "\t", "|"]) {
    const rows = parseDelimited(head, separator)
      .slice(0, 30)
      .filter((row) => row.some((cell) => cell.trim()));
    const widths = new Map<number, number>();
    for (const row of rows) widths.set(row.length, (widths.get(row.length) ?? 0) + 1);
    const [width = 1, count = 0] =
      [...widths].filter(([size]) => size > 1).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] ?? [];
    const score = (count / Math.max(1, rows.length)) * 100 + Math.min(width, 30);
    if (width > 1 && score > bestScore) {
      best = separator;
      bestScore = score;
    }
  }
  return best;
}

function delimitedTable(content: string, separator: string | null): RawTable {
  const named = /^sep=(.)\r?\n/i.exec(content);
  const body = named ? content.slice(named[0].length) : content;
  const rows = parseDelimited(body, named?.[1] ?? separator ?? findSeparator(body));
  if (rows.length > MAX_ROWS) throw new TableProblem("too-big");
  return {
    sheet: null,

    rows: rows.flatMap((values, index) => {
      const cells = new Map<number, Cell>();
      values.forEach((value, column) => {
        if (value.trim()) cells.set(column, { text: value.trim() });
      });
      return cells.size > 0 ? [{ row: index + 1 + (named ? 1 : 0), cells }] : [];
    }),
  };
}

// ---------------------------------------------------------------------------------------------
// PDF: words with their position on the page; a column is where its heading stands

interface Piece {
  text: string;
  left: number;
  right: number;
}
interface PdfPage {
  getTextContent(): Promise<{
    items: Array<{ str?: string; transform?: number[]; width?: number; height?: number }>;
  }>;
  cleanup(): void;
}
/** pdf-parse opens the file but gives text only; its opened document also knows the positions. */
interface OpenPdf {
  load(): Promise<{ numPages: number; getPage(page: number): Promise<PdfPage> }>;
}

async function pdfTables(data: Buffer): Promise<RawTable[]> {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data });
  try {
    const pdf = await (parser as unknown as OpenPdf).load();
    const lines: Array<{ page: number; row: number; pieces: Piece[] }> = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const found = pageLines((await page.getTextContent()).items);
      found.forEach((pieces, index) => {
        lines.push({ page: number, row: index + 1, pieces });
      });
      page.cleanup();
      if (lines.length > MAX_ROWS) throw new TableProblem("too-big");
    }
    if (lines.length === 0) throw new TableProblem("scan");
    const rows = lines.map(({ page, row, pieces }) => ({
      page,
      row,
      cells: new Map(pieces.map((piece, index) => [index, { text: piece.text }])),
    }));
    const headings = lines[headingRow({ sheet: null, rows })]?.pieces ?? [];
    return [
      {
        sheet: null,

        rows: lines.map(({ page, row, pieces }) => {
          const cells = new Map<number, Cell>();
          for (const piece of pieces) {
            const column = nearestColumn(piece, headings);
            const before = cells.get(column);
            cells.set(column, { text: before ? `${before.text} ${piece.text}` : piece.text });
          }
          return { page, row, cells };
        }),
      },
    ];
  } catch (error) {
    if (error instanceof TableProblem) throw error;
    if (/password/i.test(String(error))) throw new TableProblem("locked");
    throw new TableProblem("unknown");
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}

/** The words of a page as lines from the top, words that stand close together joined. */
function pageLines(items: Awaited<ReturnType<PdfPage["getTextContent"]>>["items"]): Piece[][] {
  const words = items.flatMap((item) => {
    const [, , , , left, bottom] = item.transform ?? [];
    if (!item.str?.trim() || left === undefined || bottom === undefined) return [];
    return [
      {
        text: item.str.trim(),
        left,
        right: left + (item.width ?? 0),
        bottom,
        height: item.height || 10,
      },
    ];
  });
  words.sort((one, other) => other.bottom - one.bottom);
  const lines: Array<typeof words> = [];
  for (const word of words) {
    const line = lines.at(-1);
    const first = line?.[0];
    if (line && first && first.bottom - word.bottom < Math.max(2, first.height * 0.4)) {
      line.push(word);
    } else lines.push([word]);
  }
  return lines.map((line) => {
    line.sort((one, other) => one.left - other.left);
    const pieces: Piece[] = [];
    for (const word of line) {
      const before = pieces.at(-1);
      if (before && word.left - before.right < word.height * 0.7) {
        const gap = word.left - before.right > word.height * 0.12 ? " " : "";
        before.text += `${gap}${word.text}`;
        before.right = Math.max(before.right, word.right);
      } else pieces.push({ text: word.text, left: word.left, right: word.right });
    }
    return pieces;
  });
}

function nearestColumn(piece: Piece, headings: readonly Piece[]): number {
  let best = 0;
  let bestScore = Number.NEGATIVE_INFINITY;
  headings.forEach((heading, column) => {
    // Overlap is positive, a gap between them negative.
    const score = Math.min(piece.right, heading.right) - Math.max(piece.left, heading.left);
    if (score > bestScore) {
      best = column;
      bestScore = score;
    }
  });
  return best;
}
