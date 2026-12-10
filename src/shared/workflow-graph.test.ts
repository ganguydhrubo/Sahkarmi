import { describe, expect, it } from "vitest";
import type { Routine } from "./ipc";
import {
  arrangeWorkflow,
  cleanWorkflowGraph,
  cleanWorkflowStart,
  findCycle,
  HISTORY_LIMIT,
  historyPush,
  historyRedo,
  historyStart,
  historyUndo,
  routineRunStatuses,
  routineToWorkflow,
  validateWorkflow,
  WF_NODE_H,
  WF_NODE_W,
  type WorkflowEdge,
  type WorkflowNode,
  waitMinutes,
} from "./workflow-graph";
import { WORKFLOW_TEMPLATES, workflowFromTemplate } from "./workflow-templates";

const box = (id: string, type: WorkflowNode["type"], extra: Partial<WorkflowNode> = {}) =>
  ({ id, type, x: 0, y: 0, ...extra }) as WorkflowNode;
const arrow = (from: string, to: string, label?: "yes" | "no"): WorkflowEdge => ({
  id: `${from}-${to}`,
  from,
  to,
  ...(label ? { label } : {}),
});
const step = (id: string) => box(id, "coworker", { botId: "asha", text: "Do it" });
const codes = (nodes: WorkflowNode[], edges: WorkflowEdge[], bots?: Set<string>) =>
  validateWorkflow({ nodes, edges }, bots).map((problem) => problem.code);

/** The owner's example: Start → Asha → If → yes: Ask me → Vikram; no: End. */
const example = () => ({
  nodes: [
    box("start", "start"),
    step("asha"),
    box("if", "if", { text: "Are sales below target?" }),
    box("ask", "ask", { text: "Make a push plan?" }),
    box("vikram", "coworker", { botId: "vikram", text: "Draft a push plan" }),
    box("end", "end"),
  ],
  edges: [
    arrow("start", "asha"),
    arrow("asha", "if"),
    arrow("if", "ask", "yes"),
    arrow("if", "end", "no"),
    arrow("ask", "vikram", "yes"),
  ],
});

describe("validateWorkflow", () => {
  it("accepts the owner's example", () => {
    const graph = example();
    expect(validateWorkflow(graph, new Set(["asha", "vikram"]))).toEqual([]);
  });

  it("says an empty canvas is empty, and a canvas without Start needs one", () => {
    expect(codes([], [])).toEqual(["empty"]);
    expect(codes([step("a")], [])).toContain("no-start");
  });

  it("refuses two Starts and points at the extra one", () => {
    const problems = validateWorkflow({
      nodes: [box("s1", "start"), box("s2", "start"), step("a")],
      edges: [arrow("s1", "a")],
    });
    expect(problems).toContainEqual({ code: "two-starts", nodeId: "s2" });
  });

  it("refuses a loop", () => {
    const nodes = [box("start", "start"), step("a"), step("b")];
    const edges = [arrow("start", "a"), arrow("a", "b"), arrow("b", "a")];
    expect(findCycle(nodes, edges)).not.toBeNull();
    expect(codes(nodes, edges)).toContain("cycle");
    expect(findCycle(example().nodes, example().edges)).toBeNull();
  });

  it("points at every box the Start cannot reach", () => {
    const problems = validateWorkflow({
      nodes: [box("start", "start"), step("a"), step("lost"), box("alone", "end")],
      edges: [arrow("start", "a"), arrow("lost", "alone")],
    });
    expect(problems).toContainEqual({ code: "unconnected", nodeId: "lost" });
    expect(problems).toContainEqual({ code: "unconnected", nodeId: "alone" });
    expect(problems.some((problem) => problem.nodeId === "a")).toBe(false);
  });

  it("says a Start with no arrow is not joined to anything", () => {
    expect(codes([box("start", "start")], [])).toEqual(["start-alone"]);
  });

  it("wants a coworker and words on a coworker step, and a question on Ask me and If", () => {
    const nodes = [
      box("start", "start"),
      box("c", "coworker"),
      box("i", "if", { text: " " }),
      box("a", "ask"),
    ];
    const edges = [
      arrow("start", "c"),
      arrow("c", "i"),
      arrow("i", "a", "yes"),
      arrow("a", "c", "no"),
    ];
    const problems = validateWorkflow({ nodes, edges });
    expect(problems).toContainEqual({ code: "needs-coworker", nodeId: "c" });
    for (const id of ["c", "i", "a"]) {
      expect(problems).toContainEqual({ code: "needs-text", nodeId: id });
    }
  });

  it("catches a coworker that was deleted", () => {
    const graph = example();
    expect(codes(graph.nodes, graph.edges, new Set(["asha"]))).toEqual(["needs-coworker"]);
  });

  it("lets a box fan out and join, but refuses an arrow out of End or into Start", () => {
    const nodes = [
      box("start", "start"),
      step("a"),
      step("b"),
      box("i", "if", { text: "?" }),
      box("e", "end"),
    ];
    expect(
      codes(nodes, [
        arrow("start", "a"),
        arrow("start", "b"),
        arrow("a", "i"),
        arrow("b", "i"),
        arrow("i", "e", "yes"),
      ]),
    ).toEqual([]);
    expect(
      codes(
        [...nodes, box("n", "note", { text: "Remember" })],
        [
          arrow("start", "a"),
          arrow("start", "b"),
          arrow("a", "i"),
          arrow("b", "i"),
          arrow("i", "e", "yes"),
        ],
      ),
    ).toEqual([]);
    expect(
      codes(nodes, [arrow("start", "e"), arrow("e", "a"), arrow("a", "b"), arrow("b", "i")]),
    ).toEqual(expect.arrayContaining(["end-has-outgoing", "no-way-out"]));
    expect(
      codes([box("start", "start"), step("a")], [arrow("start", "a"), arrow("a", "start")]),
    ).toContain("start-has-incoming");
  });
});

describe("cleanWorkflowGraph", () => {
  it("keeps a good graph as it is", () => {
    const graph = example();
    expect(cleanWorkflowGraph(graph)).toEqual(graph);
  });

  it("gives missing fields safe values and drops what it cannot use", () => {
    const cleaned = cleanWorkflowGraph({
      nodes: [
        { id: "start", type: "start" },
        { id: "w", type: "wait", amount: "soon" },
        { id: "w2", type: "wait", amount: 9999, unit: "hours" },
        { id: "start", type: "coworker" },
        { id: "mystery", type: "teleport" },
        { type: "end" },
        null,
        { id: "c", type: "coworker", botId: 7, text: 12, x: "left", y: Number.NaN },
      ],
      edges: [
        { from: "start", to: "w" },
        { from: "start", to: "w" },
        { from: "w", to: "nowhere" },
        { from: "c", to: "c" },
        { id: "k", from: "w", to: "c", label: "yes" },
        "nonsense",
      ],
    });
    expect(cleaned.nodes.map((node) => node.id)).toEqual(["start", "w", "w2", "c"]);
    expect(cleaned.nodes[1]).toMatchObject({ amount: 5, unit: "minutes" });
    expect(cleaned.nodes[2]).toMatchObject({ amount: 168, unit: "hours" });
    expect(cleaned.nodes[3]).toEqual({ id: "c", type: "coworker", x: expect.any(Number), y: 0 });
    // A label only lives on arrows out of Ask me / If.
    expect(cleaned.edges).toEqual([
      { id: "e1", from: "start", to: "w" },
      { id: "k", from: "w", to: "c" },
    ]);
  });

  it("never throws on rubbish", () => {
    for (const rubbish of [null, undefined, 3, "x", [], { nodes: 5, edges: {} }]) {
      expect(cleanWorkflowGraph(rubbish)).toEqual({ nodes: [], edges: [] });
    }
  });

  it("an arrow out of an If without a label counts as yes", () => {
    const cleaned = cleanWorkflowGraph({
      nodes: [box("i", "if"), step("a")],
      edges: [{ from: "i", to: "a" }],
    });
    expect(cleaned.edges[0]?.label).toBe("yes");
  });
});

describe("cleanWorkflowStart / waitMinutes", () => {
  it("keeps the routine choices and falls back to by hand", () => {
    expect(cleanWorkflowStart({ mode: "schedule", cadence: { kind: "hourly" } })).toEqual({
      mode: "schedule",
      cadence: { kind: "hourly" },
    });
    expect(
      cleanWorkflowStart({ mode: "schedule", cadence: { kind: "weekly", day: 1, time: "10:00" } }),
    ).toEqual({ mode: "schedule", cadence: { kind: "weekly", day: 1, time: "10:00" } });
    expect(cleanWorkflowStart({ mode: "board" })).toEqual({ mode: "board" });
    for (const bad of [
      undefined,
      { mode: "schedule" },
      { mode: "schedule", cadence: { kind: "daily", time: "25:00" } },
      { mode: "schedule", cadence: { kind: "weekly", day: 9, time: "10:00" } },
      { mode: "schedule", cadence: { kind: "once", at: "2026-01-01T10:00:00Z" } },
      { mode: "schedule", cadence: { kind: "interval", minutes: 1 } },
    ]) {
      expect(cleanWorkflowStart(bad)).toEqual({ mode: "manual" });
    }
  });

  it("turns a wait into minutes, at least one and at most a week", () => {
    expect(waitMinutes({ amount: 2, unit: "hours" })).toBe(120);
    expect(waitMinutes({ amount: 15, unit: "minutes" })).toBe(15);
    expect(waitMinutes({})).toBe(1);
    expect(waitMinutes({ amount: 1e9, unit: "hours" })).toBe(7 * 24 * 60);
  });
});

describe("arrangeWorkflow (auto-arrange)", () => {
  it("puts a straight line in one row, left to right", () => {
    const nodes = [step("c"), box("start", "start"), step("a"), step("b")];
    const edges = [arrow("start", "a"), arrow("a", "b"), arrow("b", "c")];
    const placed = arrangeWorkflow(nodes, edges);
    const xs = ["start", "a", "b", "c"].map((id) => placed[id]?.x as number);
    expect(xs).toEqual([...xs].sort((left, right) => left - right));
    expect(new Set(xs).size).toBe(4);
    expect(new Set(["start", "a", "b", "c"].map((id) => placed[id]?.y)).size).toBe(1);
  });

  it("puts each box one column after its furthest parent, and yes above no", () => {
    const graph = example();
    const placed = arrangeWorkflow(graph.nodes, graph.edges);
    const column = (id: string) =>
      Math.round(((placed[id]?.x as number) - 40) / (placed.asha!.x - 40));
    expect(["start", "asha", "if", "ask", "end", "vikram"].map(column)).toEqual([0, 1, 2, 3, 3, 4]);
    expect(placed.ask!.y).toBeLessThan(placed.end!.y);
  });

  it("uses the longest path when a box has a short and a long way in", () => {
    const nodes = [box("start", "start"), box("i", "if", { text: "?" }), step("a"), step("join")];
    const edges = [
      arrow("start", "i"),
      arrow("i", "a", "yes"),
      arrow("i", "join", "no"),
      arrow("a", "join"),
    ];
    const placed = arrangeWorkflow(nodes, edges);
    expect(placed.join!.x).toBeGreaterThan(placed.a!.x);
  });

  it("never puts two boxes on top of each other, and keeps everything on the canvas", () => {
    const graph = example();
    graph.nodes.push(step("stray1"), step("stray2"));
    const placed = Object.values(arrangeWorkflow(graph.nodes, graph.edges));
    expect(placed).toHaveLength(graph.nodes.length);
    for (const [index, one] of placed.entries()) {
      expect(one.x).toBeGreaterThanOrEqual(40);
      expect(one.y).toBeGreaterThanOrEqual(40);
      for (const other of placed.slice(index + 1)) {
        const apart =
          Math.abs(one.x - other.x) >= WF_NODE_W || Math.abs(one.y - other.y) >= WF_NODE_H;
        expect(apart).toBe(true);
      }
    }
  });

  it("still places every box when the arrows make a loop", () => {
    const nodes = [box("start", "start"), step("a"), step("b")];
    const placed = arrangeWorkflow(nodes, [arrow("start", "a"), arrow("a", "b"), arrow("b", "a")]);
    expect(Object.keys(placed).sort()).toEqual(["a", "b", "start"]);
    expect(new Set(Object.values(placed).map((position) => position.x)).size).toBe(3);
  });
});

describe("undo / redo history", () => {
  it("steps back and forward through snapshots", () => {
    let history = historyStart({ n: 0 });
    history = historyPush(history, { n: 1 });
    history = historyPush(history, { n: 2 });
    history = historyUndo(history);
    expect(history.present).toEqual({ n: 1 });
    history = historyUndo(history);
    expect(history.present).toEqual({ n: 0 });
    expect(historyUndo(history)).toBe(history);
    history = historyRedo(history);
    history = historyRedo(history);
    expect(history.present).toEqual({ n: 2 });
    expect(historyRedo(history)).toBe(history);
  });

  it("a new change after undo forgets what could be redone", () => {
    let history = historyPush(historyPush(historyStart({ n: 0 }), { n: 1 }), { n: 2 });
    history = historyPush(historyUndo(history), { n: 9 });
    expect(history.future).toEqual([]);
    expect(historyUndo(history).present).toEqual({ n: 1 });
  });

  it("ignores a change that changes nothing, and forgets the oldest steps", () => {
    let history = historyStart({ n: 0 });
    expect(historyPush(history, { n: 0 })).toBe(history);
    for (let n = 1; n <= HISTORY_LIMIT + 20; n += 1) history = historyPush(history, { n });
    expect(history.past).toHaveLength(HISTORY_LIMIT);
    expect(history.past[0]).toEqual({ n: 20 });
  });
});

const routine = (steps: Routine["steps"], extra: Partial<Routine> = {}): Routine => ({
  id: "r1",
  name: "Morning report",
  steps,
  cadence: null,
  enabled: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  lastRunAt: null,
  nextRunAt: null,
  ...extra,
});

describe("routineToWorkflow (an existing routine shown as a workflow)", () => {
  it("shows a plain routine as Start and its steps in one straight line", () => {
    const shown = routineToWorkflow(
      routine([
        { id: "a", botId: "asha", instruction: "Collect sales" },
        { id: "b", botId: "vikram", instruction: "Write the report" },
      ]),
    );
    expect(shown.nodes.map((node) => [node.id, node.type])).toEqual([
      ["start", "start"],
      ["s-a", "coworker"],
      ["s-b", "coworker"],
    ]);
    expect(shown.edges.map((edge) => [edge.from, edge.to, edge.label])).toEqual([
      ["start", "s-a", undefined],
      ["s-a", "s-b", undefined],
    ]);
    expect(new Set(shown.nodes.map((node) => node.y)).size).toBe(1);
    expect(shown.nodes[1]).toMatchObject({ botId: "asha", text: "Collect sales" });
    expect(validateWorkflow(shown, new Set(["asha", "vikram"]))).toEqual([]);
    expect(shown).toMatchObject({ start: { mode: "manual" }, leftOut: 0, scheduleKept: true });
  });

  it("turns a yes/no check, an approval and a jump into If, Ask me and a 'no' arrow", () => {
    const shown = routineToWorkflow(
      routine([
        { id: "a", botId: "asha", instruction: "List invoices" },
        {
          id: "c",
          kind: "condition",
          botId: "asha",
          instruction: "Any problem?",
          onNo: { action: "jump", stepId: "o" },
        },
        { id: "p", kind: "approval", botId: "", instruction: "Send the list?" },
        { id: "o", kind: "output", botId: "", instruction: "", output: { kind: "telegram" } },
      ]),
    );
    expect(shown.nodes.map((node) => node.type)).toEqual(["start", "coworker", "if", "ask", "end"]);
    expect(shown.nodes[4]?.output).toBe("telegram");
    expect(shown.edges.map((edge) => [edge.from, edge.to, edge.label])).toEqual([
      ["start", "s-a", undefined],
      ["s-a", "s-c", undefined],
      ["s-c", "s-p", "yes"],
      ["s-c", "s-o", "no"],
      ["s-p", "s-o", "yes"],
    ]);
  });

  it("a copy leaves out 'save or send' steps, says so, and can run", () => {
    const copy = routineToWorkflow(
      routine([
        { id: "a", botId: "asha", instruction: "List invoices" },
        {
          id: "c",
          kind: "condition",
          botId: "asha",
          instruction: "Any problem?",
          onNo: { action: "jump", stepId: "o" },
        },
        { id: "b", botId: "asha", instruction: "Explain the problems" },
        {
          id: "o",
          kind: "output",
          botId: "",
          instruction: "",
          output: { kind: "file", folder: "C:\\out" },
        },
      ]),
      { forCopy: true },
    );
    expect(copy.leftOut).toBe(1);
    expect(copy.nodes.some((node) => node.output)).toBe(false);
    // The jump pointed at the step that was left out: the "no" simply ends the run.
    expect(copy.edges.filter((edge) => edge.label === "no")).toEqual([]);
    expect(validateWorkflow(copy, new Set(["asha"]))).toEqual([]);
  });

  it("keeps a schedule a workflow can hold, and says when it cannot", () => {
    const steps: Routine["steps"] = [{ id: "a", botId: "asha", instruction: "Go" }];
    expect(
      routineToWorkflow(routine(steps, { cadence: { kind: "daily", time: "09:00" } })),
    ).toMatchObject({
      start: { mode: "schedule", cadence: { kind: "daily", time: "09:00" } },
      scheduleKept: true,
    });
    expect(
      routineToWorkflow(routine(steps, { cadence: { kind: "interval", minutes: 10 } })),
    ).toMatchObject({
      start: { mode: "manual" },
      scheduleKept: false,
    });
    expect(
      routineToWorkflow(routine(steps, { cadence: null, trigger: { kind: "webhook" } })),
    ).toMatchObject({ start: { mode: "manual" }, scheduleKept: false });
  });

  it("opens a routine saved by a very old version (steps without a kind)", () => {
    const old = {
      id: "r0",
      name: "Old",
      steps: [{ id: "x", botId: "asha", instruction: "Hi" }],
      cadence: null,
    };
    expect(routineToWorkflow(old as Routine).nodes.map((node) => node.type)).toEqual([
      "start",
      "coworker",
    ]);
    expect(routineToWorkflow({ id: "r", name: "Broken" } as unknown as Routine).nodes).toHaveLength(
      1,
    );
  });

  it("lights the boxes from one of the routine's own runs", () => {
    const statuses = routineRunStatuses({
      id: "run",
      routineId: "r1",
      routineName: "Morning report",
      trigger: "manual",
      status: "running",
      startedAt: "2026-01-01T09:00:00.000Z",
      finishedAt: null,
      steps: [
        {
          stepId: "a",
          botId: "asha",
          instruction: "",
          status: "done",
          deliveryId: null,
          result: "42 sales",
          startedAt: "2026-01-01T09:00:00.000Z",
          finishedAt: "2026-01-01T09:01:00.000Z",
        },
        {
          stepId: "b",
          botId: "vikram",
          instruction: "",
          status: "running",
          deliveryId: null,
          result: null,
          startedAt: "2026-01-01T09:01:00.000Z",
          finishedAt: null,
        },
        {
          stepId: "c",
          botId: "vikram",
          instruction: "",
          status: "queued",
          deliveryId: null,
          result: null,
          startedAt: null,
          finishedAt: null,
        },
      ],
    });
    expect(statuses["s-a"]).toMatchObject({ status: "done", result: "42 sales" });
    expect(statuses["s-b"]?.status).toBe("running");
    expect(statuses["s-c"]).toBeUndefined();
    expect(routineRunStatuses(undefined)).toEqual({});
  });
});

describe("workflow templates", () => {
  const team = [
    { id: "asha", role: "Accounts" },
    { id: "vikram", role: "Sales" },
    { id: "ria", role: "Research" },
  ];

  it("starts with the three the owner asked for, among fifteen ready-made ones", () => {
    const ids = WORKFLOW_TEMPLATES.map((template) => template.id);
    expect(ids.slice(0, 3)).toEqual([
      "daily-sales-summary",
      "unpaid-invoice-reminder",
      "new-lead-reply",
    ]);
    expect(new Set(ids).size).toBe(15);
  });

  it("a Send email in a template only goes out after the owner's yes", () => {
    for (const template of WORKFLOW_TEMPLATES) {
      for (const box of template.boxes.filter((entry) => entry.type === "email")) {
        const into = template.arrows.filter(([, to]) => to === box.key);
        expect(into.length).toBeGreaterThan(0);
        expect(into.every(([, , label]) => label === "yes")).toBe(true);
      }
    }
  });

  it("every template becomes a workflow that can run with the owner's own team", () => {
    for (const template of WORKFLOW_TEMPLATES) {
      const graph = workflowFromTemplate(template, team, (key) => `text of ${key}`);
      expect(validateWorkflow(graph, new Set(team.map((bot) => bot.id)))).toEqual([]);
      expect(
        graph.nodes.every((node) => node.type === "start" || node.type === "wait" || node.text),
      ).toBe(true);
    }
  });

  it("the invoice reminder and the lead reply both ask the owner before the sending step", () => {
    for (const id of ["unpaid-invoice-reminder", "new-lead-reply"]) {
      const template = WORKFLOW_TEMPLATES.find((candidate) => candidate.id === id);
      expect(template?.arrows).toContainEqual(["ask", "send", "yes"]);
      expect(template?.arrows.filter(([, to]) => to === "send")).toHaveLength(1);
    }
  });

  it("matches coworkers by role and falls back to the first coworker", () => {
    const lead = WORKFLOW_TEMPLATES[2]!;
    const graph = workflowFromTemplate(lead, team, (key) => key);
    expect(graph.nodes.find((node) => node.id === "research")?.botId).toBe("ria");
    expect(graph.nodes.find((node) => node.id === "draft")?.botId).toBe("vikram");
    const solo = workflowFromTemplate(lead, [{ id: "only", role: "Helper" }], (key) => key);
    expect(solo.nodes.find((node) => node.id === "research")?.botId).toBe("only");
  });
});
