import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type BusinessCallsPort, businessCalls, csvOf, pageOf } from "./business-ipc";

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "business-ipc-"));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

const setup = () => {
  const business = vi.fn(async (method: string, ..._: unknown[]) =>
    method === "sources" ? [] : method === "papers" ? ["C:\\made-up\\letter.pdf"] : {},
  );
  const port = {
    knowledge: { business },
    enabled: () => true,
    workspaceIds: () => ["w1"],
    locale: () => "en-KE",
    country: () => "KE",
    pickFiles: async () => [],
    openFile: vi.fn(async () => undefined),
    sharedRoot: () => folder,
    cards: async () => ({ chances: true, warnings: true, targets: [] }),
    runs: vi.fn(() => ({ runs: [], bots: [] })),
    pickPaper: async () => "C:\\made-up\\bill.pdf",
    pdf: async (page: string) => Buffer.from(page),
  };
  return { calls: businessCalls(port as unknown as BusinessCallsPort), port, business };
};
const at = { workspaceId: "w1", ask: { period: "monthly", back: 0 } };

describe("what the window may ask about the business records", () => {
  it("knows the workspace, the period, and only papers the owner chose", async () => {
    const { calls, port, business } = setup();
    expect(() => calls.value({ ...at, workspaceId: "other" })).toThrow("Unknown workspace");
    await expect(async () =>
      calls.value({ ...at, ask: { period: "hourly", back: 0 } }),
    ).rejects.toThrow("period");
    const entry = { kind: "avoided", paper: "C:\\made-up\\bill.pdf" };
    const add = { ...at, change: { do: "add", entry } };
    await expect(calls.changeValue(add)).rejects.toThrow("Choose the file again");
    await calls.pickPaper(at);
    await calls.changeValue(add);
    expect(business).toHaveBeenCalledWith(
      "changeValue",
      "w1",
      expect.any(String),
      "KES",
      add.change,
    );
    await calls.open({ ...at, file: "C:\\made-up\\letter.pdf" });
    expect(port.openFile).toHaveBeenCalledTimes(1);
    await expect(calls.open({ ...at, file: "C:\\made-up\\other.pdf" })).rejects.toThrow();
  });

  it("saves beside an older file, with nothing in it that a sheet or a page would run", async () => {
    const { calls } = setup();
    const input = { ...at, title: "Value: June/July", rtl: false };
    await calls.exportValue({ ...input, kind: "csv", rows: [["=HYPERLINK(1)", "-5.2", "a,b"]] });
    await calls.exportValue({ ...input, kind: "csv", rows: [["x"]] });
    await calls.exportValue({ ...input, kind: "pdf", rows: [["<script>"], [], ["x"]] });
    const names = readdirSync(folder).sort();
    expect(names).toHaveLength(3);
    expect(names[0]).toMatch(/^Value June July \d{4}-\d\d-\d\d \(2\)\.csv$/);
    expect(readFileSync(join(folder, names[1] ?? ""), "utf8")).toBe(
      csvOf([["=HYPERLINK(1)", "-5.2", "a,b"]]),
    );
    expect(csvOf([["=HYPERLINK(1)", "-5.2", "a,b"]])).toBe('\uFEFF\'=HYPERLINK(1),-5.2,"a,b"\r\n');
    expect(pageOf("<b>", [["<script>"]], true)).not.toMatch(/<script>|<b>/);
  });
});
