import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { CardsAbout } from "../backend/business/business-service";
import { regionOf } from "../backend/business/region";
import { type NewCell, sheetFile } from "../backend/business/sheet-file";
import type { KnowledgeApi } from "../backend/knowledge/knowledge-api";
import { localDay } from "../backend/usage-ping";
import { type FileProposal, TABLE_KINDS, type TableChoice } from "../shared/business";
import { type CardAnswer, SENSITIVITY, type Sensitivity } from "../shared/cards";
import type { Finding, FindingState, LeakSettings } from "../shared/leaks";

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
  const calls = {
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
    open: async (input: Input) => {
      const file = words(input.file, "file");
      const known =
        picked.has(file) || (await sources(workspace(input))).some((s) => s.file === file);
      if (!known) throw new Error("Not one of the files you added.");
      await port.openFile(file);
    },
    /** The open findings as a sheet among the shared files; the file name is given back. */
    export: async (input: Input) => {
      const id = workspace(input);
      const { findings } = await port.knowledge.business("leaks", id, today());
      const headings = (Array.isArray(input.headings) ? input.headings : []).map(String);
      const names = (input.names ?? {}) as Record<string, string>;
      const folder = port.sharedRoot(id);
      await mkdir(folder, { recursive: true });
      const data = sheetFile([{ name: "1", rows: [headings, ...findings.map(row(names))] }]);
      for (let copy = 1; copy < 100; copy += 1) {
        const name = `${words(input.title, "title")
          .replace(/[\\/:*?"<>|]/g, " ")
          .slice(0, 60)} ${today()}${copy > 1 ? ` (${copy})` : ""}.xlsx`;
        try {
          await writeFile(join(folder, name), data, { flag: "wx" });
          return name;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        }
      }
      throw new Error("There are too many files with this name.");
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
