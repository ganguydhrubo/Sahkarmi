import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readZip } from "../attachment-text";
import { Desk } from "../desk";
import { docxBlocks, pptxSlides, xlsxSheets } from "../preview-reader";
import { cellOf, officeDesk, officeFile } from "./office-desk";

describe("real Office files for every AI", () => {
  let folder = "";
  let answer = { allowed: true, reason: "" };
  let whileAsked = () => {};
  const asked: Array<[string, boolean]> = [];
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "office-desk-"));
    answer = { allowed: true, reason: "" };
    asked.length = 0;
    whileAsked = () => {};
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  const desk = () => {
    const made = new Desk();
    made.add(
      officeDesk({
        folderOf: (botId) => (botId === "asha" ? folder : null),
        allowed: async (_call, path, exists) => {
          asked.push([path, exists]);
          whileAsked();
          return answer;
        },
      }),
    );
    return made;
  };
  const call = { botId: "asha", workspaceId: "w", turnId: "t" };
  const make = (input: unknown) => desk().call(call, "make_file", JSON.stringify(input));

  it("makes a workbook with numbers, days, text and formulas that carry their results", async () => {
    const rows = [
      ["Item", "Number", "Price", "Value", "Day"],
      ["Delta & Co <1>", 4, "250.5", "=B2*C2", "2026-01-31"],
      ["Box", 3, 420, "=B3*C3", "007"],
      ["Total", "=SUM(B2:B3)", "", "=ROUND(SUM(D2:D3)*1.1, 2)", null],
    ];
    const said = await make({ file: "stock.xlsx", sheets: [{ name: "Stock/2026", rows }] });
    expect(said.text).toContain("D4=2488.2");
    const [sheet] = xlsxSheets(readFileSync(join(folder, "stock.xlsx")));
    expect(sheet?.name).toBe("Stock 2026");
    expect(sheet?.rows[1]).toEqual(["Delta & Co <1>", "4", "250.5", "1002", "2026-01-31"]);
    expect(sheet?.rows[2]?.[4]).toBe("007");
    expect(sheet?.rows[3]?.slice(0, 4)).toEqual(["Total", "7", "", "2488.2"]);
    expect(asked).toEqual([[join(folder, "stock.xlsx"), false]]);
    expect(readdirSync(folder)).toEqual(["stock.xlsx"]);
  });

  it("writes styles that other programs can read too", () => {
    const { data } = officeFile("a.xlsx", { rows: [["Head"], ["=1+1"]] });
    const styles = readZip(data).get("xl/styles.xml")?.toString("utf8") ?? "";
    // A bare <fill/> opens in Excel, but the usual Python library stops at it.
    expect(styles).not.toMatch(/<(?:fill|font|border|xf)\/>/);
  });

  it("leaves to the sheet program what it cannot work out itself, and says which cells", () => {
    const rows = [
      ["=B1", "=A1", "=1/0", '=IF(A1>1,"a","b")', "=A2+1", "=-2^2", "=10%*50", "=AVERAGE(G1,E9)"],
      ["words"],
    ];
    const { says } = officeFile("a.xlsx", { rows });
    expect(says).toContain("F1=4, G1=5, H1=5");
    expect(says).toContain("on opening: A1, B1, C1, D1, E1");
  });

  it("refuses a formula that starts a program or fetches from outside", () => {
    for (const bad of [
      "=cmd|'/c calc'!A0",
      '=WEBSERVICE("http://example.com")',
      "=[other.xlsx]Sheet1!A1",
      '=HYPERLINK("http://example.com","x")',
    ]) {
      expect(() => cellOf(bad), bad).toThrow("reaches outside");
    }
    expect(cellOf('=SUBSTITUTE(A1,"|","-")')).toMatchObject({ formula: 'SUBSTITUTE(A1,"|","-")' });
    expect(cellOf("'=text")).toBe("=text");
    expect(cellOf("4111111111111111")).toBe("4111111111111111");
    expect(cellOf("2026-02-31")).toBe("2026-02-31");
  });

  it("makes a Word file with title, headings, lists and a table", async () => {
    await make({
      file: "out/report.docx",
      blocks: [
        { type: "title", text: "Kite shop" },
        { type: "heading", level: 2, text: "Stock" },
        "A plain line & more",
        { type: "list", items: ["one", "two"], numbered: true },
        {
          type: "table",
          rows: [
            ["Item", "Number"],
            ["Kite", 4],
          ],
        },
      ],
    });
    const back = docxBlocks(readFileSync(join(folder, "out", "report.docx")));
    expect(back.kind === "document" && back.blocks).toEqual([
      { type: "heading", level: 1, text: "Kite shop" },
      { type: "heading", level: 2, text: "Stock" },
      { type: "paragraph", text: "A plain line & more" },
      { type: "item", text: "one", depth: 0 },
      { type: "item", text: "two", depth: 0 },
      {
        type: "table",
        rows: [
          ["Item", "Number"],
          ["Kite", "4"],
        ],
      },
    ]);
  });

  it("makes a slide deck", async () => {
    await make({
      file: "slides.pptx",
      slides: [{ title: "Hello", points: ["first", "second"] }, { title: "Thanks" }],
    });
    const back = pptxSlides(readFileSync(join(folder, "slides.pptx")));
    if (back.kind !== "slides") throw new Error("not slides");
    expect(back.slides.map((slide) => slide.title)).toEqual(["Hello", "Thanks"]);
    expect(JSON.stringify(back.slides[0])).toContain("second");
  });

  it("changes no file that is there unless told, and none the owner refuses", async () => {
    const file = join(folder, "stock.xlsx");
    writeFileSync(file, "old");
    const input = { file: "stock.xlsx", rows: [["a"]] };
    await expect(make(input)).rejects.toThrow("is there already");
    expect(asked).toEqual([]);
    answer = { allowed: false, reason: "The owner said no." };
    await expect(make({ ...input, replace: true })).rejects.toThrow("The owner said no.");
    expect(readFileSync(file, "utf8")).toBe("old");
    answer = { allowed: true, reason: "" };
    await make({ ...input, replace: true });
    expect(asked.at(-1)).toEqual([file, true]);
    expect(readFileSync(file).subarray(0, 2).toString()).toBe("PK");
    await expect(make({ file: "a.exe", rows: [["a"]] })).rejects.toThrow("must end in");
    expect(existsSync(join(folder, "a.exe"))).toBe(false);
  });

  it("does not write over a file that came while the owner was asked (F4)", async () => {
    const file = join(folder, "new.xlsx");
    whileAsked = () => writeFileSync(file, "from somebody else");
    await expect(make({ file: "new.xlsx", rows: [["a"]] })).rejects.toThrow("is there already");
    expect(readFileSync(file, "utf8")).toBe("from somebody else");
  });

  it("shows its help beside a task about such a file, and beside no other", () => {
    const hints = (task: string) => desk().hints(call, task).length;
    for (const task of [
      "Make an Excel file with ten kites",
      "Mach mir eine Präsentation",
      "একটা এক্সেল বানাও",
      "Write report.docx",
    ]) {
      expect(hints(task), task).toBeGreaterThan(0);
    }
    expect(hints("Read this page and tell me the price")).toBe(0);
  });
});
