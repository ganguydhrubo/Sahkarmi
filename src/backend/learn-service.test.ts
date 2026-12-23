// @vitest-environment node

import { describe, expect, it } from "vitest";
import {
  findRepeat,
  type LearnStep,
  type LearnWords,
  learnedWorkflow,
  repeatedCorrection,
} from "../shared/learn";
import type { TeachStep } from "../shared/teach";
import { validateWorkflow } from "../shared/workflow-graph";
import { LearnService } from "./learn-service";

const WORDS: LearnWords = {
  open: "Open {url}",
  click: "Click {name}",
  type: "Type {value} into {field}",
  private: "{field} is private",
  choose: "Choose {value} in {field}",
  enter: "Press Enter",
  useFile: "Use {file}",
  saveFile: "Save {file}",
  window: "{app}: window {name}",
  press: "{app}: press {name}",
  typeApp: "{app}: put {value} into {field}",
  note: "Note: {text}",
  row: "the row's {field} (shown {value})",
  yes: "Go on with {name}?",
  check: "Check the result.",
  file: "File",
};
const type = (field: string, value: string): LearnStep => ({ kind: "type", field, value });
const click = (name: string): LearnStep => ({ kind: "click", name, role: "button" });

describe("steps shown once become a workflow (F8)", () => {
  const shown: LearnStep[] = [
    { kind: "open", url: "https://crm.example/reports" },
    { kind: "file", did: "used", name: "sales.csv", path: "C:/work/sales.csv" },
    type("Territory", "North"),
    type("Date", "23.12.2026"),
    type("Dealer", "Mara"),
    type("Amount", "120"),
    click("Add line"),
    type("Dealer", "Ola"),
    type("Amount", "80"),
    click("Add line"),
    type("Password", "x"),
    click("Send"),
  ];
  const learned = learnedWorkflow(
    shown.map((step) =>
      step.kind === "type" && step.field === "Password" ? { ...step, value: null } : step,
    ),
    { name: "Report", botId: "asha", words: WORDS, now: new Date(2026, 11, 23) },
  );
  const texts = learned.input.nodes.map((node) => node.text ?? "");

  it("finds what is done again and again", () => {
    expect(findRepeat(shown)).toEqual({ from: 4, length: 3, rounds: 2 });
    expect(findRepeat([click("Next"), click("Next"), click("Next")])).toBeNull();
    // The next line of a sheet is another cell.
    const cell = (name: string, value: string): LearnStep => ({
      ...{ kind: "app", app: "EXCEL", did: "type" },
      ...{ name, value },
    });
    expect(
      findRepeat([cell("A2", "Mara"), cell("B2", "1"), cell("A3", "Ola"), cell("B3", "2")]),
    ).toEqual({ from: 0, length: 2, rounds: 2 });
  });

  it("the parts that change, a box for each row, a yes before sending, a check at the end", () => {
    expect(learned.input.blanks).toEqual([
      { name: "File", value: "C:/work/sales.csv", kind: "file" },
      { name: "Territory", value: "North", kind: "text" },
      { name: "Date", value: "23.12.2026", kind: "today" },
    ]);
    expect(texts[1]).toContain("Type {{ask:Territory}} into Territory");
    const each = learned.input.nodes.find((node) => node.each);
    expect(each?.each).toEqual({ limit: 50, from: "File" });
    expect(each?.text).toContain("{{row}}");
    expect(each?.text).toContain("Type the row's Dealer (shown Mara) into Dealer");
    expect(texts.join("\n")).not.toContain("Ola");
    expect(learned.input.nodes.find((node) => node.type === "ask")?.text).toBe("Go on with Send?");
    expect(texts.join("\n")).toContain("Password is private");
    expect(texts.at(-1)).toContain("Check the result.");
    expect(
      validateWorkflow({ ...learned.input }, new Set(["asha"])).map((problem) => problem.code),
    ).toEqual([]);
  });

  it("the same correction made twice is offered, until it is in the step", () => {
    const run = (result: string) => ({ steps: [{ nodeId: "ask", type: "ask", result }] });
    const graph = (text: string) => ({
      nodes: [
        { id: "a", type: "coworker" as const, x: 0, y: 0, text },
        { id: "ask", type: "ask" as const, x: 1, y: 0 },
      ],
      edges: [{ id: "e", from: "a", to: "ask" }],
    });
    const runs = [run("Round the sums, please"), run("round the sums please")];
    expect(repeatedCorrection(runs, graph("Write it"))).toEqual({
      nodeId: "a",
      text: "round the sums please",
    });
    expect(repeatedCorrection(runs.slice(1), graph("Write it"))).toBeNull();
    expect(repeatedCorrection(runs, graph("Write it\nround the sums please"))).toBeNull();
  });
});

function desk() {
  let focus: Record<string, unknown> = { other: true };
  const asked: Array<Record<string, unknown>> = [];
  let page: ((step: TeachStep) => void) | null = null;
  let files: ((paths: string[]) => void) | null = null;
  const service = new LearnService({
    browser: (onStep) => {
      page = onStep;
      return () => {
        page = null;
      };
    },
    desktop: () => ({
      request: async (body) => {
        asked.push(body);
        if (body.op !== "list_windows") return focus;
        const row = (pid: number, process: string, title: string) => ({ pid, process, title });
        return {
          windows: [
            row(1, "EXCEL", "Sales.xlsx"),
            row(2, "chrome", "Private"),
            row(3, "KeePassXC", "Safe"),
            { ...row(4, "Sahkarmi", "Sahkarmi"), sahkarmi: true },
          ],
        };
      },
    }),
    watchFolder: (_folder, onFiles) => {
      files = onFiles;
      return () => {
        files = null;
      };
    },
    pollMs: 60_000,
  });
  return {
    service,
    asked,
    page: (step: TeachStep) => page?.(step),
    saved: (path: string) => files?.([path]),
    ended: () => page === null && files === null,
    look: async (next: Record<string, unknown>) => {
      focus = next;
      await service.look();
    },
  };
}
const excel = (name: string, value: string, more: object = {}) => ({
  ...{ pid: 1, title: "Sales.xlsx", type: "DataItem", name, value },
  ...more,
});

describe("what is noted, and what never (F8)", () => {
  it("offers no browser, no password keeper and not the app itself", async () => {
    expect(await desk().service.windows()).toEqual([{ pid: 1, app: "EXCEL", title: "Sales.xlsx" }]);
  });

  it("a picked program, the pane and files, in order; nothing in a pause or after Stop", async () => {
    const shown = desk();
    const { service } = shown;
    const window = { pid: 1, app: "EXCEL", title: "" };
    service.start({ windows: [window, { pid: 2, app: "chrome", title: "" }], folder: "C:/work" });
    await shown.look(excel("A2", ""));
    await shown.look(excel("A2", "Mara"));
    await shown.look(excel("Save", "", { type: "Button" }));
    // The helper is asked about the picked program only.
    expect(shown.asked.at(-1)).toEqual({ op: "focused", pids: [1] });
    shown.saved("C:/work/report.xlsx");
    shown.page({ kind: "click", name: "Upload", role: "button" });
    service.pause(true);
    shown.page({ kind: "click", name: "Private thing", role: "button" });
    await shown.look(excel("B9", "secret"));
    service.pause(false);
    service.note("this is the monthly list");
    expect(service.state()).toMatchObject({ on: true, count: 6 });
    expect(service.stop()).toEqual([
      { kind: "app", app: "EXCEL", did: "window", name: "Sales.xlsx" },
      { kind: "app", app: "EXCEL", did: "type", name: "A2", value: "Mara" },
      { kind: "app", app: "EXCEL", did: "press", name: "Save" },
      { kind: "file", did: "saved", name: "report.xlsx" },
      { kind: "click", name: "Upload", role: "button" },
      { kind: "note", text: "this is the monthly list" },
    ]);
    expect(shown.ended()).toBe(true);
    expect(service.state().on).toBe(false);
  });

  it("a password, a code and a long number are never kept", async () => {
    const shown = desk();
    shown.service.start({ windows: [{ pid: 1, app: "Books", title: "" }], folder: null });
    await shown.look(excel("Key", "", { password: true }));
    await shown.look(excel("Key", "hunter2", { password: true }));
    await shown.look(excel("One-time code", "123456"));
    await shown.look(excel("Card", ""));
    await shown.look(excel("Card", "4111 1111 1111 1111"));
    // Another program in front: nothing of it.
    await shown.look({ pid: 9, title: "Diary", name: "Text", value: "dear diary" });
    const kept = JSON.stringify(shown.service.stop());
    for (const secret of ["hunter2", "123456", "4111", "diary"]) expect(kept).not.toContain(secret);
  });
});
