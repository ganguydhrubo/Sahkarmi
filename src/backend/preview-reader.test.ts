import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { localSiteAddress, previewKindOf } from "../shared/preview";
import { csvSheet, readPreview } from "./preview-reader";

/** A ZIP with stored (uncompressed) entries: enough to build test Office files. */
function zip(files: Record<string, string | Buffer>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
    const nameBytes = Buffer.from(name, "utf8");
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBytes, data);
    centrals.push(central, nameBytes);
    offset += local.length + nameBytes.length + data.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

let dir = "";
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "preview-"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});
const file = async (name: string, content: string | Buffer) => {
  const path = join(dir, name);
  await writeFile(path, content);
  return path;
};

describe("Preview pane reader", () => {
  it("names the kind from the file name, and finds only local sites", () => {
    expect(previewKindOf("report.HTML")).toBe("html");
    expect(previewKindOf("chart.png")).toBe("image");
    expect(previewKindOf("sales.xlsx")).toBe("table");
    expect(previewKindOf("notes.md")).toBe("markdown");
    expect(previewKindOf("deck.pptx")).toBe("slides");
    expect(previewKindOf("letter.docx")).toBe("document");
    expect(previewKindOf("data.json")).toBe("text");
    expect(previewKindOf("setup.exe")).toBe("other");
    expect(localSiteAddress("Your site runs at http://localhost:5173/ now.")).toBe(
      "http://localhost:5173/",
    );
    expect(localSiteAddress("See http://127.0.0.1:8080/app.")).toBe("http://127.0.0.1:8080/app");
    expect(localSiteAddress("See https://example.com")).toBeNull();
  });

  it("gives pages, pictures and PDFs to the page by address", async () => {
    const path = await file("page.html", "<h1>Hi</h1>");
    expect(await readPreview(path, { url: "u" })).toEqual({ kind: "html", url: "u" });
  });

  it("reads CSV with quotes and line breaks, and TSV", () => {
    const sheet = csvSheet(
      Buffer.from('Item,Qty\n"Tea, green",655\n"Say ""hi""\nthere",1\n'),
      "a.csv",
    );
    expect(sheet.rows).toEqual([
      ["Item", "Qty"],
      ["Tea, green", "655"],
      ['Say "hi"\nthere', "1"],
    ]);
    expect(csvSheet(Buffer.from("a\tb\n1\t2"), "x.tsv").rows).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("reads an Excel file with two sheets, shared strings, numbers and dates", async () => {
    const book = zip({
      "xl/workbook.xml":
        '<workbook><sheets><sheet name="Sales" sheetId="1" r:id="rId1"/><sheet name="Notes" sheetId="2" r:id="rId2"/></sheets></workbook>',
      "xl/_rels/workbook.xml.rels":
        '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>',
      "xl/sharedStrings.xml":
        "<sst><si><t>Month</t></si><si><t>Tea</t></si><si><t>Hello &amp; bye</t></si></sst>",
      "xl/styles.xml":
        '<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>',
      "xl/worksheets/sheet1.xml":
        '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" s="1"><v>45658</v></c><c r="C2"><v>655</v></c></row><row r="3"><c r="A3"><f>SUM(C2:C2)</f></c><c r="C3"><f>C2*2</f><v>1310</v></c></row></sheetData></worksheet>',
      "xl/worksheets/sheet2.xml":
        '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>2</v></c><c r="B1" t="b"><v>1</v></c></row></sheetData></worksheet>',
    });
    const result = await readPreview(await file("book.xlsx", book), { url: "u" });
    expect(result.kind).toBe("table");
    if (result.kind !== "table") return;
    expect(result.sheets.map((sheet) => sheet.name)).toEqual(["Sales", "Notes"]);
    expect(result.sheets[0]?.rows).toEqual([
      ["Month", "", "Tea"],
      ["2025-01-01", "", "655"],
      // No stored result: the formula itself, not an empty cell.
      ["=SUM(C2:C2)", "", "1310"],
    ]);
    expect(result.sheets[1]?.rows).toEqual([["Hello & bye", "TRUE"]]);
  });

  it("reads a Word file: heading, paragraph, list, table and picture; never an outside link", async () => {
    const doc = zip({
      "word/document.xml":
        '<w:document><w:body><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Report</w:t></w:r></w:p>' +
        "<w:p><w:r><w:t>Sales went up.</w:t></w:r></w:p>" +
        '<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr><w:r><w:t>Tea</w:t></w:r></w:p>' +
        "<w:tbl><w:tr><w:tc><w:p><w:r><w:t>A</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>B</w:t></w:r></w:p></w:tc></w:tr></w:tbl>" +
        '<w:p><w:r><w:drawing><a:blip r:embed="rId5"/></w:drawing></w:r></w:p>' +
        '<w:p><w:r><w:drawing><a:blip r:embed="rId9"/></w:drawing></w:r></w:p>' +
        "</w:body></w:document>",
      "word/_rels/document.xml.rels":
        '<Relationships><Relationship Id="rId5" Target="media/image1.png"/><Relationship Id="rId9" Target="http://evil.example/x.png" TargetMode="External"/></Relationships>',
      "word/media/image1.png": PNG,
    });
    const result = await readPreview(await file("letter.docx", doc), { url: "u" });
    expect(result.kind).toBe("document");
    if (result.kind !== "document") return;
    expect(result.blocks.map((block) => block.type)).toEqual([
      "heading",
      "paragraph",
      "item",
      "table",
      "image",
    ]);
    expect(result.blocks[3]).toEqual({ type: "table", rows: [["A", "B"]] });
    const image = result.blocks[4];
    expect(image?.type === "image" && image.src.startsWith("data:image/png;base64,")).toBe(true);
  });

  it("reads a PowerPoint file slide by slide", async () => {
    const deck = zip({
      "ppt/slides/slide2.xml":
        '<p:sld><p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><a:p><a:r><a:t>Plan</a:t></a:r></a:p></p:sp><p:sp><a:p><a:r><a:t>Step one</a:t></a:r></a:p></p:sp></p:sld>',
      "ppt/slides/slide1.xml":
        '<p:sld><p:sp><p:nvSpPr><p:nvPr><p:ph type="ctrTitle"/></p:nvPr></p:nvSpPr><a:p><a:r><a:t>Welcome</a:t></a:r></a:p></p:sp></p:sld>',
    });
    const result = await readPreview(await file("deck.pptx", deck), { url: "u" });
    if (result.kind !== "slides") throw new Error("slides");
    expect(result.slides.map(({ title, lines }) => ({ title, lines }))).toEqual([
      { title: "Welcome", lines: [] },
      { title: "Plan", lines: ["Step one"] },
    ]);
    // Placeholders without their own place take the usual layout place.
    expect(result.slides[0]?.boxes?.[0]).toMatchObject({ title: true, text: ["Welcome"], y: 0.24 });
    expect(result.ratio).toBeCloseTo(16 / 9, 2);
    // Text without a place of its own is still drawn (gathered under the title).
    expect(result.slides[1]?.boxes?.map((box) => box.text)).toEqual([["Plan"], ["Step one"]]);
  });

  it("draws a slide: its background, shapes, text size and colour, and pictures at their places", async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const deck = zip({
      "ppt/presentation.xml":
        '<p:presentation><p:sldSz cx="9144000" cy="6858000"/></p:presentation>',
      "ppt/slides/slide1.xml":
        '<p:sld><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFEEDD"/></a:solidFill></p:bgPr></p:bg><p:spTree>' +
        '<p:sp><p:spPr><a:xfrm><a:off x="914400" y="685800"/><a:ext cx="4572000" cy="1371600"/></a:xfrm><a:solidFill><a:srgbClr val="1E2A5A"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="FF0000"/></a:solidFill></a:ln></p:spPr>' +
        '<p:txBody><a:p><a:pPr algn="ctr"/><a:r><a:rPr sz="2800" b="1"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>Q1</a:t></a:r></a:p></p:txBody></p:sp>' +
        '<p:pic><p:blipFill><a:blip r:embed="rId2"/></p:blipFill><p:spPr><a:xfrm><a:off x="4572000" y="3429000"/><a:ext cx="4572000" cy="3429000"/></a:xfrm></p:spPr></p:pic>' +
        "</p:spTree></p:cSld></p:sld>",
      "ppt/slides/_rels/slide1.xml.rels":
        '<Relationships><Relationship Id="rId2" Target="../media/image1.png"/><Relationship Id="rId3" Target="https://evil.example/x.png" TargetMode="External"/></Relationships>',
      "ppt/media/image1.png": png,
    });
    const result = await readPreview(await file("deck.pptx", deck), { url: "u" });
    if (result.kind !== "slides") throw new Error("slides");
    const [slide] = result.slides;
    expect(result.ratio).toBeCloseTo(4 / 3, 2);
    expect(result.widthPt).toBe(720);
    expect(slide?.background).toBe("#ffeedd");
    expect(slide?.boxes?.[0]).toEqual({
      x: 0.1,
      y: 0.1,
      w: 0.5,
      h: 0.2,
      text: ["Q1"],
      size: 28,
      bold: true,
      align: "center",
      color: "#ffffff",
      fill: "#1e2a5a",
    });
    expect(slide?.boxes?.[1]).toMatchObject({ x: 0.5, y: 0.5, w: 0.5, h: 0.5 });
    expect(slide?.boxes?.[1]?.image?.startsWith("data:image/png;base64,")).toBe(true);
  });

  it("reads Markdown and text, and offers Open for anything else", async () => {
    expect(await readPreview(await file("n.md", "# Hi"), { url: "u" })).toEqual({
      kind: "markdown",
      text: "# Hi",
      truncated: false,
    });
    expect(await readPreview(await file("a.json", '{"a":1}'), { url: "u" })).toEqual({
      kind: "text",
      text: '{"a":1}',
      truncated: false,
    });
    expect(await readPreview(await file("x.bin", "z"), { url: "u" })).toEqual({ kind: "other" });
  });
});
