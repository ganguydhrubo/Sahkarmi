import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { CardsAbout } from "../backend/business/business-service";
import { regionOf } from "../backend/business/region";
import { addDays } from "../backend/business/rhythm";
import { type NewCell, sheetFile } from "../backend/business/sheet-file";
import type { KnowledgeApi } from "../backend/knowledge/knowledge-api";
import { localDay } from "../backend/usage-ping";
import { type FileProposal, TABLE_KINDS, type TableChoice } from "../shared/business";
import { type CardAnswer, SENSITIVITY, type Sensitivity } from "../shared/cards";
import type { Finding, FindingState, LeakSettings } from "../shared/leaks";
import type { ValueAsk, ValueChange, ValueRun } from "../shared/value";

const today = () => localDay(new Date());

export interface BusinessCallsPort {
  knowledge: Pick<KnowledgeApi, "business">;
  enabled: () => boolean;
  workspaceIds: () => string[];
  locale: () => string;
  country: () => string;
  pickFiles: () => Promise<string[]>;
  openFile: (path: string) => Promise<void>;
  sharedRoot: (workspaceId: string) => string;
  /** The finished turns since a day, and who did them (F5). */
  runs: (
    workspaceId: string,
    since: string,
  ) => { runs: ValueRun[]; bots: Array<{ id: string; name: string }> };
  pickPaper: () => Promise<string | null>;
  pdf: (page: string) => Promise<Buffer>;
  /** Which cards are switched on, and the targets the owner set. */
  cards: (workspaceId: string) => Promise<CardsAbout>;
}

/** What the window may ask about the business records (Part F). All of the work is in the worker. */
export function businessCalls(port: BusinessCallsPort) {
  /** Only files the owner picked, or that are taken in already, are read or opened. */
  const picked = new Set<string>();
  const region = () => regionOf(port.locale(), port.country());
  const workspace = (input: Record<string, unknown>) => {
    if (!port.enabled()) throw new Error("This part is switched off in Settings, Features.");
    const id = String(input.workspaceId ?? "");
    if (!port.workspaceIds().includes(id)) throw new Error("Unknown workspace.");
    return id;
  };
  const words = (value: unknown, name: string) => {
    if (typeof value !== "string" || !value || value.length > 4_000) {
      throw new Error(`Invalid ${name}.`);
    }
    return value;
  };
  const sources = (id: string) => port.knowledge.business("sources", id);
  const look = (id: string, path: string) =>
    port.knowledge.business("look", id, path, region()).catch(
      (error): FileProposal => ({
        file: path,
        hash: "",
        tables: [],
        // A file that Excel holds open, or that was moved away meanwhile.
        problem: /EBUSY|EPERM|EACCES/.test(String(error)) ? "locked" : "unknown",
      }),
    );
  type Input = Record<string, unknown>;
  const value = (id: string, input: Input) => {
    const { period, back } = (input.ask ?? {}) as ValueAsk;
    const length = { weekly: 7, monthly: 31, quarterly: 92, yearly: 366 }[period];
    if (!length || !Number.isInteger(back) || back < 0 || back > 60) {
      throw new Error("Unknown period.");
    }
    const since = addDays(today(), -length * (back + 7));
    const about = { ...port.runs(id, since), currency: region().currency };
    return port.knowledge.business("value", id, today(), { period, back }, about);
  };
  /** Saves a new file among the shared files; an older one with that name stays. */
  const keep = async (id: string, title: unknown, ending: string, data: string | Buffer) => {
    const folder = port.sharedRoot(id);
    await mkdir(folder, { recursive: true });
    const base = words(title, "title")
      .replace(/[\\/:*?"<>|\s]+/g, " ")
      .slice(0, 60);
    for (let copy = 1; copy < 100; copy += 1) {
      const name = `${base} ${today()}${copy > 1 ? ` (${copy})` : ""}.${ending}`;
      try {
        await writeFile(join(folder, name), data, { flag: "wx" });
        return name;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
    }
    throw new Error("There are too many files with this name.");
  };
  const calls = {
    sample: async (input: Input) =>
      port.knowledge.business(
        "addSample",
        workspace(input),
        words(input.word, "word").slice(0, 40),
        today(),
        region(),
      ),
    pick: async (input: Input) => {
      const id = workspace(input);
      const found: FileProposal[] = [];
      for (const path of (await port.pickFiles()).slice(0, 30)) {
        picked.add(path);
        found.push(await look(id, path));
      }
      return found;
    },
    take: async (input: Input) => {
      const id = workspace(input);
      const file = words(input.file, "file");
      if (!picked.has(file)) throw new Error("Choose the file again.");
      const choices = (Array.isArray(input.choices) ? input.choices : []) as TableChoice[];
      const good = choices.every(
        (choice) =>
          (choice.kind === "skip" || TABLE_KINDS.includes(choice.kind)) &&
          (choice.side === "sale" || choice.side === "purchase") &&
          Object.values(choice.map ?? {}).every((column) => Number.isInteger(column)),
      );
      if (!good) throw new Error("Invalid columns.");
      return port.knowledge.business("take", id, file, choices, region());
    },
    sources: (input: Input) => sources(workspace(input)),
    removeSource: (input: Input) =>
      port.knowledge.business("removeSource", workspace(input), words(input.sourceId, "file")),
    same: (input: Input) => port.knowledge.business("maybeSame", workspace(input)),
    settleSame: (input: Input) =>
      port.knowledge.business(
        "settleSame",
        workspace(input),
        words(input.leftId, "name"),
        words(input.rightId, "name"),
        input.same === true,
      ),
    leaks: (input: Input) => port.knowledge.business("leaks", workspace(input), today()),
    settleFinding: (input: Input) =>
      port.knowledge.business(
        "settleFinding",
        workspace(input),
        words(input.id, "finding"),
        {
          state: words(input.state, "state") as FindingState,
          ...(typeof input.recovered === "string" ? { recovered: input.recovered } : {}),
        },
        today(),
      ),
    leakSettings: (input: Input) =>
      port.knowledge.business(
        "leakSettings",
        workspace(input),
        input.change as LeakSettings | undefined,
      ),
    cards: async (input: Input) => {
      const id = workspace(input);
      return port.knowledge.business("cards", id, today(), await port.cards(id));
    },
    answerCard: async (input: Input) => {
      const id = workspace(input);
      const answer = input.answer as CardAnswer;
      if (!["later", "not-useful", "never", "back"].includes(answer?.say)) {
        throw new Error("Invalid answer.");
      }
      const card = words(input.id, "card");
      return port.knowledge.business("answerCard", id, card, answer, today(), await port.cards(id));
    },
    cardNever: async (input: Input) => {
      const back = typeof input.bringBack === "string" ? input.bringBack : undefined;
      const parties = await port.knowledge.business("cardNever", workspace(input), back);
      return parties.map(({ id, name }) => ({ id, name }));
    },
    cardSettings: (input: Input) => {
      const change = input.change as Sensitivity | undefined;
      if (change !== undefined && !SENSITIVITY.includes(change)) throw new Error("Invalid choice.");
      return port.knowledge.business("cardSettings", workspace(input), change);
    },
    value: (input: Input) => value(workspace(input), input),
    changeValue: async (input: Input) => {
      const id = workspace(input);
      const change = (input.change ?? {}) as ValueChange;
      if (change.do === "add" && change.entry.paper && !picked.has(change.entry.paper)) {
        throw new Error("Choose the file again.");
      }
      await port.knowledge.business("changeValue", id, today(), region().currency, change);
      return value(id, input);
    },
    pickPaper: async (input: Input) => {
      workspace(input);
      const path = await port.pickPaper();
      if (path) picked.add(path);
      return path;
    },
    exportValue: async (input: Input) => {
      const id = workspace(input);
      const rows = (Array.isArray(input.rows) ? input.rows : [])
        .slice(0, 20_000)
        .map((row) => (Array.isArray(row) ? row : []).map(String));
      const title = words(input.title, "title");
      return input.kind === "pdf"
        ? keep(id, title, "pdf", await port.pdf(pageOf(title, rows, input.rtl === true)))
        : keep(id, title, "csv", csvOf(rows));
    },
    open: async (input: Input) => {
      const file = words(input.file, "file");
      const known =
        picked.has(file) ||
        (await sources(workspace(input))).some((s) => s.file === file) ||
        (await port.knowledge.business("papers", workspace(input))).includes(file);
      if (!known) throw new Error("Not one of the files you added.");
      await port.openFile(file);
    },
    /** The open findings as a sheet among the shared files; the file name is given back. */
    export: async (input: Input) => {
      const id = workspace(input);
      const { findings } = await port.knowledge.business("leaks", id, today());
      const headings = (Array.isArray(input.headings) ? input.headings : []).map(String);
      const names = (input.names ?? {}) as Record<string, string>;
      const data = sheetFile([{ name: "1", rows: [headings, ...findings.map(row(names))] }]);
      return keep(id, input.title, "xlsx", data);
    },
  };
  return calls;
}

export type BusinessCall = keyof ReturnType<typeof businessCalls>;

/** A cell that a sheet would read as a formula is written as text by the sheet writer itself. */
const row =
  (names: Record<string, string>) =>
  (finding: Finding): NewCell[] => [
    names[finding.check] ?? finding.check,
    finding.party,
    finding.item,
    finding.documents.join(", "),
    finding.expected,
    finding.found,
    finding.currency,
    { number: finding.difference },
    { number: finding.credited },
    { number: finding.recovered },
    { number: finding.open },
    names[finding.state] ?? finding.state,
    finding.sum.map((step) => [step.document, step.text].filter(Boolean).join(": ")).join("; "),
    finding.places
      .map((place) =>
        [
          place.file.split(/[/\\]/).pop(),
          place.sheet,
          place.row ? `${place.column ?? ""}${place.row}` : null,
          place.page,
        ]
          .filter(Boolean)
          .join(" "),
      )
      .join("; "),
  ];

/** A cell that a sheet program would run as a formula is written as words. */
export const csvOf = (rows: readonly string[][]): string =>
  `\uFEFF${rows
    .map((row) =>
      row
        .map((cell) => (/^[=+\-@\t\r]/.test(cell) && !/^-?[\d.]+$/.test(cell) ? `'${cell}` : cell))
        .map((cell) => (/[",;\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell))
        .join(","),
    )
    .join("\r\n")}\r\n`;

/** A plain page for the PDF; an empty row starts a new table. */
export function pageOf(title: string, rows: readonly string[][], rtl: boolean): string {
  const safe = (value: string) =>
    value.replace(/[&<>"]/g, (letter) => `&#${letter.charCodeAt(0)};`);
  const body = rows
    .map((row) =>
      row.length === 0
        ? "</table><table>"
        : `<tr>${row.map((cell) => `<td>${safe(cell)}</td>`).join("")}</tr>`,
    )
    .join("");
  return `<!doctype html><html dir="${rtl ? "rtl" : "ltr"}"><meta charset="utf-8"><title>${safe(title)}</title><style>body{font:12px system-ui,sans-serif;margin:24px}h1{font-size:20px}table{border-collapse:collapse;width:100%;margin:0 0 18px}td{border-bottom:1px solid #ccc;padding:5px 8px;text-align:start;vertical-align:top;overflow-wrap:anywhere}</style><h1>${safe(title)}</h1><table>${body}</table></html>`;
}
