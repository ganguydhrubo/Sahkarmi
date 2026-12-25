import { mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, resolve } from "node:path";
import { type NewCell, sheetFile } from "../business/sheet-file";
import type { DeskCall, DeskGroup } from "../desk";
import { docxBlocks, pptxSlides } from "../preview-reader";
import { reachesOut, withResults } from "./formula";
import { type NewSlide, slidesFile } from "./slides-file";
import { type WordBlock, wordFile } from "./word-file";

const MAX_CELLS = 200_000;
const MAX_BLOCKS = 5_000;
const MAX_SLIDES = 200;

type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const words = (value: unknown) =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : "";

function list(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`Give ${what} as a list.`);
  return value;
}

/** What a coworker writes as a cell: a number stays a number, "=" begins a formula. */
export function cellOf(value: unknown): NewCell {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("A number in a cell must be finite.");
    return { number: String(value) };
  }
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") throw new Error("A cell is text, a number or empty.");
  // An apostrophe in front keeps it as text, as in a sheet.
  if (value.startsWith("'")) return value.slice(1);
  if (value.startsWith("=") && value.length > 1) {
    const formula = value.slice(1).trim();
    if (reachesOut(formula)) {
      throw new Error(
        `The formula ${value.slice(0, 80)} reaches outside this file; that is not allowed.`,
      );
    }
    return { formula, result: null };
  }
  // Not "007" or a long card number: those would lose digits as numbers.
  if (/^-?(?:0|[1-9]\d{0,14})(?:\.\d{1,12})?$/.test(value)) return { number: value };
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const day = new Date(`${value}T00:00:00Z`);
    if (
      !Number.isNaN(day.getTime()) &&
      day.toISOString().startsWith(value) &&
      value > "1900-03-01"
    ) {
      return { date: value };
    }
  }
  return value;
}

function sheetsOf(input: Fields) {
  const given = input.sheets ?? (input.rows ? [{ name: "Sheet1", rows: input.rows }] : null);
  let cells = 0;
  const names = new Set<string>();
  return list(given, "sheets").map((sheet, index) => {
    if (!isFields(sheet)) throw new Error("Each sheet needs a name and rows.");
    const base =
      words(sheet.name)
        .replace(/[\\/*?:[\]]/g, " ")
        .trim()
        .slice(0, 28) || `Sheet${index + 1}`;
    let name = base;
    for (let n = 2; names.has(name.toLowerCase()); n += 1) name = `${base} ${n}`.slice(0, 31);
    names.add(name.toLowerCase());
    const rows = list(sheet.rows, "rows").map((row) => {
      if (!Array.isArray(row)) throw new Error("Each row is a list of cells.");
      cells += row.length;
      if (cells > MAX_CELLS)
        throw new Error(`That is more than ${MAX_CELLS} cells. Make two files.`);
      return row.map(cellOf);
    });
    return { name, rows: withResults(rows), dressed: true };
  });
}

function blocksOf(input: Fields): WordBlock[] {
  const blocks = list(input.blocks, "blocks").map((block): WordBlock => {
    if (typeof block === "string") return { type: "text", text: block };
    if (!isFields(block)) throw new Error("Each block needs a type.");
    const text = words(block.text);
    if (block.type === "table") {
      const rows = list(block.rows, "the rows of a table").map((row) => {
        if (!Array.isArray(row)) throw new Error("Each row of a table is a list.");
        return row.map(words);
      });
      return { type: "table", rows };
    }
    if (block.type === "list") {
      return {
        type: "list",
        items: list(block.items, "the items of a list").map(words),
        numbered: block.numbered === true,
      };
    }
    if (!text) throw new Error(`The block "${words(block.type)}" has no text.`);
    if (block.type === "title") return { type: "title", text };
    if (block.type === "heading") {
      const level = Math.min(3, Math.max(1, Math.round(Number(block.level) || 1))) as 1 | 2 | 3;
      return { type: "heading", level, text };
    }
    if (block.type === "text" || block.type === "paragraph") return { type: "text", text };
    throw new Error(
      `There is no block "${words(block.type)}". Use title, heading, text, list or table.`,
    );
  });
  if (blocks.length > MAX_BLOCKS) throw new Error(`That is more than ${MAX_BLOCKS} blocks.`);
  return blocks;
}

function slidesOf(input: Fields): NewSlide[] {
  const slides = list(input.slides, "slides").map((slide) => {
    if (!isFields(slide) || !words(slide.title)) throw new Error("Each slide needs a title.");
    const points = Array.isArray(slide.points) ? slide.points.map(words).filter(Boolean) : [];
    return { title: words(slide.title), points };
  });
  if (slides.length > MAX_SLIDES) throw new Error(`That is more than ${MAX_SLIDES} slides.`);
  return slides;
}

/** The finished bytes and one line that says what is really in them. */
export function officeFile(name: string, input: Fields): { data: Buffer; says: string } {
  const ending = extname(name).toLowerCase();
  if (ending === ".xlsx") {
    const sheets = sheetsOf(input);
    const open: string[] = [];
    const results: string[] = [];
    for (const sheet of sheets) {
      for (const [at, row] of sheet.rows.entries()) {
        for (const [column, cell] of row.entries()) {
          if (cell === null || typeof cell !== "object" || !("formula" in cell)) continue;
          const place = `${sheets.length > 1 ? `${sheet.name}!` : ""}${letters(column)}${at + 1}`;
          if (cell.result === null) open.push(place);
          else results.push(`${place}=${cell.result}`);
        }
      }
    }
    const says = [
      sheets.map((sheet) => `sheet "${sheet.name}": ${sheet.rows.length} rows`).join("; "),
      results.length ? `Results of the formulas: ${results.slice(-40).join(", ")}` : "",
      open.length
        ? `Not worked out here, the sheet program does it on opening: ${open.slice(0, 20).join(", ")}`
        : "",
    ];
    return { data: sheetFile(sheets), says: says.filter(Boolean).join(". ") };
  }
  if (ending === ".docx") {
    const data = wordFile(blocksOf(input));
    const back = docxBlocks(data);
    return { data, says: `${back.kind === "document" ? back.blocks.length : 0} parts read back` };
  }
  if (ending === ".pptx") {
    const data = slidesFile(slidesOf(input));
    const back = pptxSlides(data);
    return { data, says: `${back.kind === "slides" ? back.slides.length : 0} slides read back` };
  }
  throw new Error("The file name must end in .xlsx, .docx or .pptx.");
}

function letters(column: number): string {
  let name = "";
  for (let left = column + 1; left > 0; left = Math.floor((left - 1) / 26)) {
    name = String.fromCharCode(65 + ((left - 1) % 26)) + name;
  }
  return name;
}

export interface OfficeDeskParts {
  /** The coworker's own folder; a name without a path goes there. */
  folderOf: (botId: string) => string | null;
  /** The same question as for any other file a coworker writes; it also keeps the copy for Undo. */
  allowed: (
    call: DeskCall,
    path: string,
    exists: boolean,
  ) => Promise<{ allowed: boolean; reason: string }>;
}

const ABOUT =
  /\.(?:xlsx|docx|pptx)\b|\b(?:excel|spreadsheet|workbook|word (?:file|document|doc)|powerpoint|slides?|slide ?deck|presentation|presentaci[oó]n|présentation|präsentation|apresentaç[aã]o|diapositivas?|folien|tabelle|planilha|hoja de c[aá]lculo|tableur)\b|एक्सेल|एक्सल|स्लाइड|এক্সেল|স্লাইড|প্রেজেন্টেশন|प्रेजेंटेशन|إكسل|اكسل|عرض تقديمي|شرائح|エクセル|スライド|表格|幻灯片|엑셀|슬라이드|excel|эксель|презентац/iu;

/** Real Excel, Word and PowerPoint files for a coworker on any AI, with nothing to install. */
export function officeDesk(parts: OfficeDeskParts): DeskGroup {
  return {
    about: (task) => ABOUT.test(task),
    help: [
      'make_file {"file": "stock.xlsx", "sheets": [{"name": "Stock", "rows": [["Item", "Number", "Price", "Value"], ["Kite", 4, 250, "=B2*C2"], ["Total", "", "", "=SUM(D2:D2)"]]}]}: makes a real Excel file in your folder. A cell is text, a number, a day (2026-01-31) or a formula that begins with "=".',
      'make_file {"file": "report.docx", "blocks": [{"type": "title", "text": "..."}, {"type": "heading", "level": 1, "text": "..."}, {"type": "text", "text": "..."}, {"type": "list", "items": ["..."], "numbered": false}, {"type": "table", "rows": [["Head", "Head"], ["cell", "cell"]]}]}: makes a real Word file.',
      'make_file {"file": "slides.pptx", "slides": [{"title": "...", "points": ["...", "..."]}]}: makes a real PowerPoint file.',
      'make_file writes a new file. For one that exists add "replace": true; everything in the old file is then gone, its formats and pictures too, so read it first and give all of its content. Never write text or a table under an Office file name yourself: such a file does not open.',
      "What make_file cannot do: charts, pictures, templates, or changing part of a file that exists. Say so plainly when the task needs one of these.",
    ],
    actions: {
      make_file: async (call, input) => {
        const name = words(input.file).trim();
        if (!name || name.includes("\0")) throw new Error('Give the file name in "file".');
        const folder = parts.folderOf(call.botId);
        if (!folder) throw new Error("Your folder was not found.");
        const path = isAbsolute(name) ? resolve(name) : resolve(folder, name);
        const made = officeFile(path, input);
        const look = async () => {
          const there = await stat(path).catch(() => null);
          if (there && !there.isFile()) throw new Error("There is a folder with that name.");
          if (there && input.replace !== true) {
            throw new Error(
              `${name} is there already and was not changed. Give another name, or "replace": true when all of its content is in this call.`,
            );
          }
          return there !== null;
        };
        const verdict = await parts.allowed(call, path, await look());
        if (!verdict.allowed) throw new Error(verdict.reason || "The owner did not allow it.");
        // Somebody may have made that file while the owner was asked (F4).
        await look();
        await mkdir(dirname(path), { recursive: true });
        // Written beside it first: a full disk or a file open in Excel leaves the old one whole.
        const draft = `${path}.${process.pid}.part`;
        try {
          await writeFile(draft, made.data);
          await rename(draft, path);
        } catch (error) {
          await rm(draft, { force: true }).catch(() => undefined);
          const code = (error as { code?: string }).code;
          if (code === "EPERM" || code === "EBUSY" || code === "EACCES") {
            throw new Error(
              `${name} is open in another program. Give another name, or ask the owner to close it.`,
            );
          }
          throw error;
        }
        return `Made ${path} (${made.data.length} bytes). ${made.says}.`;
      },
    },
  };
}
