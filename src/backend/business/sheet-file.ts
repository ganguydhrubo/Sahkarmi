import { crc32, deflateRawSync } from "node:zlib";
import { columnLetter } from "./table-reader";

/**
 * A cell to write: text, exact decimal text as a number, a day, or a formula (without "=") with
 * its result when that is known. Null leaves it empty.
 */
export type NewCell =
  | string
  | { number: string }
  | { date: string }
  | { formula: string; result: number | null }
  | null;

export const escapeText = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    // biome-ignore lint/suspicious/noControlCharactersInRegex: XML does not allow these at all.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

/** A small XLSX file, for the reports of Part F (a new file, never over the owner's). */
export function sheetFile(
  sheets: Array<{
    name: string;
    rows: NewCell[][] /** Bold first row, columns as wide as their words. */;
    dressed?: boolean;
  }>,
): Buffer {
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pack = "http://schemas.openxmlformats.org/package/2006";
  const files: Array<[string, string]> = [
    [
      "[Content_Types].xml",
      `${head}<Types xmlns="${pack}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets
        .map(
          (_, index) =>
            `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
        )
        .join("")}</Types>`,
    ],
    [
      "_rels/.rels",
      `${head}<Relationships xmlns="${pack}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
    [
      "xl/workbook.xml",
      `${head}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${sheets
        .map(
          (sheet, index) =>
            `<sheet name="${escapeText(sheet.name.replace(/[\\/*?:[\]]/g, " ").slice(0, 31))}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
        )
        .join("")}</sheets>${
        sheets.some((sheet) => sheet.rows.some((row) => row.some(isFormula)))
          ? '<calcPr calcId="191029" fullCalcOnLoad="1"/>'
          : ""
      }</workbook>`,
    ],
    [
      "xl/_rels/workbook.xml.rels",
      `${head}<Relationships xmlns="${pack}/relationships">${sheets
        .map(
          (_, index) =>
            `<Relationship Id="rId${index + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
        )
        .join(
          "",
        )}<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    ],
    [
      "xl/styles.xml",
      `${head}<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    ],
    ...sheets.map((sheet, index): [string, string] => [
      `xl/worksheets/sheet${index + 1}.xml`,
      `${head}<worksheet xmlns="${main}">${sheet.dressed ? columnWidths(sheet.rows) : ""}<sheetData>${sheet.rows
        .map((row, at) => {
          const cells = row
            .map((cell, column) => {
              if (cell === null || cell === "") return "";
              const place = `${columnLetter(column)}${at + 1}`;
              if (typeof cell === "string") {
                const bold = sheet.dressed && at === 0 ? ' s="2"' : "";
                return `<c r="${place}"${bold} t="inlineStr"><is><t xml:space="preserve">${escapeText(cell)}</t></is></c>`;
              }
              if (isFormula(cell)) {
                const result = cell.result === null ? "" : `<v>${cell.result}</v>`;
                return `<c r="${place}"><f>${escapeText(cell.formula)}</f>${result}</c>`;
              }
              if ("number" in cell) return `<c r="${place}"><v>${cell.number}</v></c>`;
              const serial = Date.parse(`${cell.date}T00:00:00Z`) / 86_400_000 + 25_569;
              return `<c r="${place}" s="1"><v>${serial}</v></c>`;
            })
            .join("");
          return `<row r="${at + 1}">${cells}</row>`;
        })
        .join("")}</sheetData></worksheet>`,
    ]),
  ];
  return zip(files.map(([name, content]) => [name, Buffer.from(content, "utf8")]));
}

function isFormula(cell: NewCell): cell is { formula: string; result: number | null } {
  return cell !== null && typeof cell === "object" && "formula" in cell;
}

function columnWidths(rows: NewCell[][]): string {
  const widths: number[] = [];
  for (const row of rows) {
    for (const [column, cell] of row.entries()) {
      const long = typeof cell === "string" ? cell.length : 10;
      widths[column] = Math.min(50, Math.max(widths[column] ?? 9, long + 2));
    }
  }
  const cols = Array.from(widths, (width, at) => {
    return `<col min="${at + 1}" max="${at + 1}" width="${width ?? 9}" customWidth="1"/>`;
  });
  return cols.length ? `<cols>${cols.join("")}</cols>` : "";
}

/** A ZIP file of these parts, packed. */
export function zip(files: Array<[string, Buffer]>): Buffer {
  const parts: Buffer[] = [];
  const list: Buffer[] = [];
  let offset = 0;
  for (const [name, data] of files) {
    const packed = deflateRawSync(data);
    const title = Buffer.from(name, "utf8");
    const fields = Buffer.alloc(26);
    fields.writeUInt16LE(20, 0);
    fields.writeUInt16LE(0x0800, 2);
    fields.writeUInt16LE(8, 4);
    fields.writeUInt16LE(0x21, 8);
    fields.writeUInt32LE(crc32(data), 10);
    fields.writeUInt32LE(packed.length, 14);
    fields.writeUInt32LE(data.length, 18);
    fields.writeUInt16LE(title.length, 22);
    parts.push(Buffer.from([0x50, 0x4b, 3, 4]), fields, title, packed);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    list.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), fields, tail, title);
    offset += 30 + title.length + packed.length;
  }
  const directory = Buffer.concat(list);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, end]);
}
