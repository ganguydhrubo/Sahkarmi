import { type TeachStep, words80 } from "./teach";
import type { SaveWorkflowInput, WorkflowEdge, WorkflowNode } from "./workflow-graph";
import { ROWS_DEFAULT, type WorkflowBlank } from "./workflow-rows";

/** F8: what is noted while the owner shows a job once. Steps only; no film, no secrets. */
export type LearnStep =
  | TeachStep
  /** Another program, as far as its controls can be read. */
  | {
      kind: "app";
      app: string;
      did: "window" | "press" | "type";
      name: string;
      /** null: something private was typed; it is never kept. */
      value?: string | null;
    }
  /** What the person says about the step before. */
  | { kind: "note"; text: string };

export interface LearnWindow {
  pid: number;
  app: string;
  title: string;
}
export interface LearnStart {
  windows: LearnWindow[];
  /** Files made or changed here are noted. */
  folder: string | null;
}
export interface LearnState {
  on: boolean;
  paused: boolean;
  count: number;
  last: LearnStep | null;
}

export interface LearnDesktopApi {
  /** Programs that may be picked; other browsers and password keepers are never offered. */
  windows: () => Promise<LearnWindow[]>;
  pickFolder: () => Promise<string | null>;
  pickFile: () => Promise<string | null>;
  start: (input: LearnStart) => Promise<LearnState>;
  state: () => Promise<LearnState>;
  pause: (paused: boolean) => Promise<LearnState>;
  note: (text: string) => Promise<LearnState>;
  stop: () => Promise<LearnStep[]>;
}

/** Enough to make a workflow of: something was done, not only opened or said. */
export const teachable = (steps: readonly LearnStep[]): boolean =>
  steps.some((step) => step.kind !== "note");

/** The words of the steps in the owner's language: he reads, renames and corrects them. */
export interface LearnWords {
  open: string;
  click: string;
  type: string;
  private: string;
  choose: string;
  enter: string;
  useFile: string;
  saveFile: string;
  window: string;
  press: string;
  typeApp: string;
  note: string;
  row: string;
  yes: string;
  check: string;
  file: string;
}

const fill = (text: string, values: Record<string, string>) =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);

/** A name for a changing part: short, and safe inside {{ask:…}}. */
const blankName = (name: string) => words80(name.replace(/[{}]/g, "")).slice(0, 50) || "?";

/** Pressing one of these cannot be taken back: the owner is asked first. In the app's languages. */
const FINAL =
  /\b(?:send|submit|pay|buy|order|post|publish|delete|remove|transfer|senden|absenden|bezahlen|kaufen|löschen|enviar|pagar|comprar|eliminar|borrar|publicar|apagar|excluir|envoyer|payer|acheter|supprimer|publier|invia|paga|acquista|elimina|pubblica|verzenden|versturen|betalen|kopen|verwijderen|wyślij|zapłać|kup|usuń|opublikuj|gönder|öde|sil|yayınla)\b|отправить|оплатить|удалить|купить|опубликовать|भेजें|भुगतान|हटाएं|हटाएँ|পাঠান|পেমেন্ট|মুছুন|إرسال|ارسال|دفع|حذف|شراء|שלח|שליחה|תשלום|מחק|送信|支払|削除|購入|投稿|보내기|전송|결제|삭제|구매|发送|提交|付款|支付|删除|购买|发布/iu;
export const isFinalPress = (name: string): boolean => FINAL.test(name);

const today = (now: Date) => {
  const [y, m, d] = [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  const two = (value: number) => String(value).padStart(2, "0");
  return new Set(
    [
      [y, two(m), two(d)],
      [two(d), two(m), y],
      [two(m), two(d), y],
      [d, m, y],
      [m, d, y],
    ].map((parts) => parts.join("-")),
  );
};

const shapeOf = (step: LearnStep): string => {
  switch (step.kind) {
    case "type":
    case "choose":
      return `${step.kind}:${step.field}`;
    case "app":
      return step.did === "type"
        ? // The next row of a sheet is another cell: A2, A3.
          `app:${step.app}:type:${step.name.replace(/\d+/g, "#")}`
        : `app:${step.app}:${step.did}:${step.name}`;
    case "click":
      return `click:${step.name}`;
    case "open":
      return `open:${step.url}`;
    case "file":
      return `file:${step.did}:${step.name}`;
    default:
      return JSON.stringify(step);
  }
};
const valueOfStep = (step: LearnStep) =>
  "value" in step && typeof step.value === "string" ? step.value : "";

/**
 * The same steps done again and again with other values are one step "for each row". The longest
 * run of repeats wins; at least two rounds, and a value must differ.
 */
export function findRepeat(
  steps: readonly LearnStep[],
): { from: number; length: number; rounds: number } | null {
  const shapes = steps.map(shapeOf);
  let best: { from: number; length: number; rounds: number } | null = null;
  for (let from = 0; from < shapes.length; from += 1) {
    for (let length = 1; from + 2 * length <= shapes.length && length <= 40; length += 1) {
      let rounds = 1;
      const same = (round: number) =>
        shapes
          .slice(from, from + length)
          .every((shape, at) => shapes[from + round * length + at] === shape);
      while (from + (rounds + 1) * length <= shapes.length && same(rounds)) rounds += 1;
      if (rounds < 2) continue;
      const values = (round: number) =>
        steps.slice(from + round * length, from + (round + 1) * length).map(valueOfStep);
      const typed = values(0).some(Boolean);
      if (!typed || values(0).join("\n") === values(1).join("\n")) continue;
      if (!best || rounds * length > best.rounds * best.length) best = { from, length, rounds };
    }
  }
  return best;
}

export interface Learned {
  input: SaveWorkflowInput;
  /** The programs the job needs. */
  programs: string[];
}

/** The noted steps as a workflow in the present format, with its changing parts. */
export function learnedWorkflow(
  steps: readonly LearnStep[],
  options: { name: string; botId: string; words: LearnWords; now?: Date },
): Learned {
  const { words, botId } = options;
  const now = options.now ?? new Date();
  const days = today(now);
  const blanks = new Map<string, WorkflowBlank>();
  /** The changing part for a value, or the row's own value inside a repeat. */
  const part = (field: string, value: string, kind: WorkflowBlank["kind"] = "text") => {
    let name = blankName(field);
    for (let n = 2; blanks.has(name) && blanks.get(name)?.value !== value; n += 1) {
      name = `${blankName(field)} ${n}`;
    }
    const isToday = kind === "text" && days.has(value.replace(/[./\s]/g, "-"));
    if (!blanks.has(name)) blanks.set(name, { name, value, kind: isToday ? "today" : kind });
    return `{{ask:${name}}}`;
  };
  const line = (step: LearnStep, row: boolean): string => {
    const own = (field: string, value: string) =>
      row ? fill(words.row, { field, value }) : part(field, value);
    switch (step.kind) {
      case "open":
        return fill(words.open, { url: step.url });
      case "click":
        return fill(words.click, { name: step.name });
      case "type":
        return step.value === null
          ? fill(words.private, { field: step.field })
          : fill(words.type, { field: step.field, value: own(step.field, step.value) });
      case "choose":
        return fill(words.choose, { field: step.field, value: own(step.field, step.value) });
      case "key":
        return words.enter;
      case "file":
        return step.did === "used"
          ? fill(words.useFile, { file: part(words.file, step.path ?? step.name, "file") })
          : fill(words.saveFile, { file: step.name });
      case "app":
        if (step.did === "window") return fill(words.window, { app: step.app, name: step.name });
        if (step.did === "press") return fill(words.press, { app: step.app, name: step.name });
        return step.value === null
          ? fill(words.private, { field: step.name })
          : fill(words.typeApp, {
              app: step.app,
              field: row ? step.name.replace(/\d+/g, "#") : step.name,
              value: own(step.name, step.value ?? ""),
            });
      case "note":
        return fill(words.note, { text: step.text });
    }
  };

  const nodes: WorkflowNode[] = [{ id: "start", type: "start", x: 40, y: 120 }];
  const edges: WorkflowEdge[] = [];
  const add = (node: Omit<WorkflowNode, "id" | "x" | "y">) => {
    const before = nodes.at(-1) as WorkflowNode;
    const id = `n${nodes.length}`;
    nodes.push({ ...node, id, x: 40 + nodes.length * 304, y: 120 });
    edges.push({
      id: `e${edges.length + 1}`,
      from: before.id,
      to: id,
      ...(before.type === "ask" ? { label: "yes" as const } : {}),
    });
  };
  const list = (lines: string[]) => lines.map((text, at) => `${at + 1}. ${text}`).join("\n");
  /** Plain steps, cut where something cannot be taken back: the owner's yes comes first there. */
  const plain = (part: readonly LearnStep[]) => {
    let lines: string[] = [];
    const flush = () => {
      if (lines.length > 0) add({ type: "coworker", botId, text: list(lines) });
      lines = [];
    };
    for (const step of part) {
      const pressed =
        step.kind === "click" || (step.kind === "app" && step.did === "press") ? step.name : "";
      if (pressed && isFinalPress(pressed)) {
        flush();
        add({ type: "ask", text: fill(words.yes, { name: pressed }) });
      }
      lines.push(line(step, false));
    }
    flush();
  };

  const repeat = findRepeat(steps);
  if (repeat) {
    const end = repeat.from + repeat.rounds * repeat.length;
    plain(steps.slice(0, repeat.from));
    const file = [...blanks.values()].find((blank) => blank.kind === "file");
    add({
      type: "coworker",
      botId,
      text: `{{row}}\n${list(
        steps.slice(repeat.from, repeat.from + repeat.length).map((step) => line(step, true)),
      )}`,
      each: { limit: ROWS_DEFAULT, ...(file ? { from: file.name } : {}) },
    });
    plain(steps.slice(end));
  } else plain(steps);
  const last = nodes.at(-1);
  if (last?.type === "coworker" && !last.each) last.text = `${last.text}\n${words.check}`;
  else add({ type: "coworker", botId, text: words.check });

  return {
    input: {
      name: options.name,
      nodes,
      edges,
      start: { mode: "manual" },
      enabled: true,
      blanks: [...blanks.values()],
    },
    programs: [...new Set(steps.flatMap((step) => (step.kind === "app" ? [step.app] : [])))],
  };
}

/** The same correction made twice in this workflow's runs, not yet in its words (F8 point 5). */
export function repeatedCorrection(
  runs: ReadonlyArray<{
    steps: ReadonlyArray<{ nodeId: string; type: string; result: string | null }>;
  }>,
  graph: { nodes: readonly WorkflowNode[]; edges: readonly WorkflowEdge[] },
): { nodeId: string; text: string } | null {
  const bag = (text: string) =>
    new Set(
      text
        .toLowerCase()
        .replace(/[\p{P}\s]+/gu, " ")
        .trim()
        .split(" "),
    );
  const alike = (a: string, b: string) => {
    const [x, y] = [bag(a), bag(b)];
    const both = [...x].filter((word) => y.has(word)).length;
    return both / Math.max(x.size, y.size) >= 0.75;
  };
  const said = new Map<string, string[]>();
  for (const run of runs) {
    for (const step of run.steps) {
      if (step.type !== "ask" || !step.result) continue;
      const earlier = said.get(step.nodeId) ?? [];
      const before = graph.edges.find((edge) => edge.to === step.nodeId)?.from;
      const node = graph.nodes.find((one) => one.id === before && one.type === "coworker");
      if (
        node &&
        !node.text?.includes(step.result) &&
        earlier.some((text) => alike(text, step.result as string))
      ) {
        return { nodeId: node.id, text: step.result };
      }
      said.set(step.nodeId, [...earlier, step.result]);
    }
  }
  return null;
}
