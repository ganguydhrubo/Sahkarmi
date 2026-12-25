import { escapeText, zip } from "../business/sheet-file";

export type WordBlock =
  | { type: "title"; text: string }
  | { type: "text"; text: string }
  | { type: "heading"; level: 1 | 2 | 3; text: string }
  | { type: "list"; items: string[]; numbered: boolean }
  | { type: "table"; rows: string[][] };

export const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
export const OFFICE_REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
export const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml";

/** Arabic, Hebrew and their kin are written from the right. */
export const fromRight = (text: string) =>
  /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(text);

function run(text: string, bold = false): string {
  const look = `${bold ? "<w:b/>" : ""}${fromRight(text) ? "<w:rtl/>" : ""}`;
  const words = text
    .split("\n")
    .map((line) => `<w:t xml:space="preserve">${escapeText(line)}</w:t>`)
    .join("<w:br/>");
  return `<w:r>${look ? `<w:rPr>${look}</w:rPr>` : ""}${words}</w:r>`;
}

function paragraph(text: string, style = "", list = 0, bold = false): string {
  const look = [
    style && `<w:pStyle w:val="${style}"/>`,
    list && `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${list}"/></w:numPr>`,
    fromRight(text) && "<w:bidi/>",
  ]
    .filter(Boolean)
    .join("");
  return `<w:p>${look ? `<w:pPr>${look}</w:pPr>` : ""}${run(text, bold)}</w:p>`;
}

function table(rows: string[][]): string {
  const columns = Math.max(1, ...rows.map((row) => row.length));
  const width = Math.floor(9_026 / columns);
  const body = rows.map((row, at) => {
    const cells = Array.from({ length: columns }, (_, column) => {
      return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${paragraph(row[column] ?? "", "", 0, at === 0)}</w:tc>`;
    });
    return `<w:tr>${at === 0 ? "<w:trPr><w:tblHeader/></w:trPr>" : ""}${cells.join("")}</w:tr>`;
  });
  const line = (side: string) =>
    `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`;
  const borders = ["top", "left", "bottom", "right", "insideH", "insideV"].map(line).join("");
  // Word wants a paragraph after a table.
  return `<w:tbl><w:tblPr><w:tblW w:w="${width * columns}" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${width}"/>`.repeat(columns)}</w:tblGrid>${body.join("")}</w:tbl><w:p/>`;
}

/** A small Word file: title, headings, paragraphs, lists and tables. */
export function wordFile(blocks: WordBlock[]): Buffer {
  // 1 is the list of points; each numbered list has a number of its own, so it starts at 1.
  let lists = 1;
  const body = blocks.map((block) => {
    if (block.type === "title") return paragraph(block.text, "Title");
    if (block.type === "heading") return paragraph(block.text, `Heading${block.level}`);
    if (block.type === "text") return paragraph(block.text);
    if (block.type === "table") return table(block.rows);
    if (block.numbered) lists += 1;
    const list = block.numbered ? lists : 1;
    return block.items.map((item) => paragraph(item, "", list)).join("");
  });
  const level = (id: number, format: string, sign: string) =>
    `<w:abstractNum w:abstractNumId="${id}"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${format}"/><w:lvlText w:val="${sign}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>`;
  const numbered = Array.from({ length: lists - 1 }, (_, at) => {
    return `<w:num w:numId="${at + 2}"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>`;
  });
  const style = (id: string, name: string, size: number, before: number, outline?: number) =>
    `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${before}" w:after="120"/>${outline === undefined ? "" : `<w:outlineLvl w:val="${outline}"/>`}</w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr></w:style>`;
  const files: Array<[string, string]> = [
    [
      "[Content_Types].xml",
      `<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${TYPE}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${TYPE}.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${TYPE}.numbering+xml"/></Types>`,
    ],
    [
      "_rels/.rels",
      `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE_REL}/officeDocument" Target="word/document.xml"/></Relationships>`,
    ],
    [
      "word/_rels/document.xml.rels",
      `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${OFFICE_REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${OFFICE_REL}/numbering" Target="numbering.xml"/></Relationships>`,
    ],
    [
      "word/styles.xml",
      `<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${style("Title", "Title", 48, 0)}${style("Heading1", "heading 1", 32, 320, 0)}${style("Heading2", "heading 2", 28, 240, 1)}${style("Heading3", "heading 3", 24, 200, 2)}</w:styles>`,
    ],
    [
      "word/numbering.xml",
      `<w:numbering xmlns:w="${W}">${level(0, "bullet", "•")}${level(1, "decimal", "%1.")}<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>${numbered.join("")}</w:numbering>`,
    ],
    [
      "word/document.xml",
      `<w:document xmlns:w="${W}"><w:body>${body.join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    ],
  ];
  return zip(files.map(([name, xml]) => [name, Buffer.from(XML_HEAD + xml, "utf8")]));
}
