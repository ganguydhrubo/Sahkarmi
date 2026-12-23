// @vitest-environment node

import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { blanksIn, type SaveWorkflowInput, type WorkflowNode } from "../shared/workflow-graph";
import { blankValues, cleanBlanks, rowsOfText } from "../shared/workflow-rows";
import { BusinessService } from "./business/business-service";
import { WorkflowEngine } from "./workflow-engine";
import { WorkflowGraphStore } from "./workflow-graph-store";

const dirs: string[] = [];
afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});
const folder = async () => {
  const dir = await mkdtemp(join(tmpdir(), "sahkarmi-rows-"));
  dirs.push(dir);
  return dir;
};

describe("the rows of a text", () => {
  it("reads JSON, tables and lists, and leaves out the words around them", () => {
    expect(rowsOfText('```json\n[{"dealer":"Mara","sum":120},{"dealer":"Ola"}]\n```')).toEqual([
      "dealer: Mara; sum: 120",
      "dealer: Ola",
    ]);
    expect(rowsOfText("Here it is:\n| Dealer | Sum |\n|---|---:|\n| Mara | 120 |")).toEqual([
      "Dealer: Mara; Sum: 120",
    ]);
    expect(rowsOfText("Dealer\tSum\nMara\t120")).toEqual(["Dealer: Mara; Sum: 120"]);
    expect(rowsOfText("Two dealers:\n- Mara\n- Ola")).toEqual(["Mara", "Ola"]);
    expect(rowsOfText("\n \n")).toEqual([]);
  });
  it("fills the date and the month by the day of the run", () => {
    const blanks = cleanBlanks([
      { name: "Day", value: "2026-01-01", kind: "today" },
      { name: "Month", value: "", kind: "month" },
      { name: "{{Territory}}", value: "North", kind: "odd" },
      { name: "Day", value: "twice" },
    ]);
    expect(blankValues(blanks, new Date(2026, 11, 5))).toEqual({
      Day: "2026-12-05",
      Month: "2026-12",
      Territory: "North",
    });
  });
});

async function flow(node: Partial<WorkflowNode>, extra: Partial<SaveWorkflowInput> = {}) {
  const dir = await folder();
  const store = new WorkflowGraphStore(dir);
  await store.initialize();
  const business = new BusinessService(join(dir, "business.db"));
  const sent: string[] = [];
  let busy = 0;
  let most = 0;
  const failing = new Set<number>();
  const engine = new WorkflowEngine(store, {
    executor: {
      send: async (_bot, text) => {
        busy += 1;
        most = Math.max(most, busy);
        return `${sent.push(text) - 1}`;
      },
      waitFor: async (_bot, id) => {
        await new Promise((resolve) => setTimeout(resolve, 1));
        busy -= 1;
        return failing.has(Number(id))
          ? { ok: false, reply: null, error: "No such dealer" }
          : { ok: true, reply: `done ${id}`, error: null };
      },
    },
    bots: () => [{ id: "asha", name: "Asha" }],
    leadBotId: () => "asha",
    rowsOfFile: (path, limit) => business.fileRows(path, limit),
  });
  engine.start();
  const saved = await store.save({
    name: "Sales report",
    nodes: [
      { id: "s", type: "start", x: 0, y: 0 },
      { id: "a", type: "coworker", x: 1, y: 0, botId: "asha", text: "Enter {{row}}", ...node },
    ],
    edges: [{ id: "e", from: "s", to: "a" }],
    start: { mode: "manual" },
    enabled: true,
    ...extra,
  });
  const run = async (blanks = extra.blanks) => {
    await store.save({ ...saved, ...(blanks ? { blanks } : {}) });
    await engine.runNow(saved.id);
    await engine.idle();
    return engine.state().runs[0];
  };
  const close = () => {
    engine.stop();
    business.close();
  };
  return { dir, sent, run, failing, most: () => most, close };
}

describe("for each row (F8)", () => {
  it("shown with one file, it runs right on another date, place and number of rows", async () => {
    const report = await flow({
      text: "For {{ask:Territory}} on {{ask:Day}}, enter {{row}}",
      each: { limit: 10, from: "Sales file" },
    });
    const first = join(report.dir, "first.csv");
    const second = join(report.dir, "second.csv");
    await writeFile(first, "Dealer,Amount\nMara,120\n");
    await writeFile(second, "Dealer,Amount\nOla,80\nSven,95\nIda,40\n");
    const blanks = (file: string, place: string, day: string) => [
      { name: "Sales file", value: file, kind: "file" as const },
      { name: "Territory", value: place, kind: "text" as const },
      { name: "Day", value: day, kind: "text" as const },
    ];
    await report.run(blanks(first, "North", "2026-12-01"));
    expect(report.sent).toHaveLength(1);
    expect(report.sent[0]).toContain("For North on 2026-12-01, enter Dealer: Mara; Amount: 120");
    const last = await report.run(blanks(second, "West", "2026-12-08"));
    expect(report.sent.slice(1).map((text) => /enter (.*)/.exec(text)?.[1])).toEqual([
      "Dealer: Ola; Amount: 80",
      "Dealer: Sven; Amount: 95",
      "Dealer: Ida; Amount: 40",
    ]);
    expect(report.sent[3]).toContain("For West on 2026-12-08");
    expect(last).toMatchObject({ status: "done" });
    expect(last?.steps.at(-1)?.rows).toEqual({ done: 3, total: 3 });
    expect(report.most()).toBe(1);
    report.close();
  });

  it("stops at its limit and says so; without rows it says that", async () => {
    const list = join(await folder(), "list.csv");
    await writeFile(list, "Dealer,Amount\nA,1\nB,2\nC,3\n");
    const long = await flow({ each: { limit: 2, from: "File" } });
    const blanks = [{ name: "File", value: list, kind: "file" as const }];
    const done = await long.run(blanks);
    expect(long.sent).toHaveLength(2);
    expect(done?.steps.at(-1)?.result).toContain("Only the first 2 rows were done");
    long.close();
    const none = await flow({ each: { limit: 2 } });
    expect((await none.run())?.steps.at(-1)).toMatchObject({ status: "failed", note: "no-rows" });
    none.close();
  });

  it("a row that fails stops the run, or is named when the box goes on; none is done twice", async () => {
    const list = join(await folder(), "list.csv");
    await writeFile(list, "Dealer,Amount\nA,1\nB,2\nC,3\n");
    const blanks = [{ name: "File", value: list, kind: "file" as const }];
    const strict = await flow({ each: { limit: 9, from: "File" }, retries: 2 });
    strict.failing.add(1);
    expect((await strict.run(blanks))?.steps.at(-1)?.result).toContain("Row 2 (Dealer: B");
    expect(strict.sent).toHaveLength(2);
    strict.close();
    const kind = await flow({ each: { limit: 9, from: "File" }, onError: "go-on" });
    kind.failing.add(1);
    const run = await kind.run(blanks);
    expect(run?.status).toBe("done");
    expect(kind.sent).toHaveLength(3);
    kind.close();
  });

  it("knows the changing parts its boxes use", () => {
    const node = { id: "a", type: "coworker" as const, x: 0, y: 0 };
    expect(
      blanksIn([{ ...node, text: "{{ask:Day}} {{ ask:Place }} {{ask:Day}} {{input}}" }]),
    ).toEqual(["Day", "Place"]);
  });
});
