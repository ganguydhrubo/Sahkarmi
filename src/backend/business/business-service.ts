import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type {
  BusinessSource,
  FileProposal,
  MaybeSame,
  Party,
  TableChoice,
  TableProposal,
} from "../../shared/business";
import {
  CLOSED_STATES,
  FINDING_STATES,
  type Finding,
  type FindingState,
  LEAK_DEFAULTS,
  type LeakReport,
  type LeakSettings,
} from "../../shared/leaks";
import { BusinessDb } from "./business-db";
import { headingRow, needed, proposeKind, proposeMap, settleNumbers, shapeKey } from "./columns";
import { type Region, takeTable } from "./importer";
import { findLeaks } from "./leaks";
import { type Amount, money, sum, text } from "./money";
import { mayBeSame, numberKey, partyKey } from "./parties";
import { OLD_ENCODINGS, type RawTable, readTables, TableProblem } from "./table-reader";

/**
 * Part F: the business records of each workspace, read and worked out in the knowledge worker,
 * never in the window's own process.
 */
export class BusinessService {
  readonly #folder: string;
  readonly #open = new Map<string, BusinessDb>();

  constructor(userDataPath: string) {
    this.#folder = join(userDataPath, "business");
  }

  close(): void {
    for (const db of this.#open.values()) db.close();
    this.#open.clear();
  }

  protected db(workspaceId: string): BusinessDb {
    const known = this.#open.get(workspaceId);
    if (known) return known;
    if (!/^[\w-]{1,80}$/.test(workspaceId)) throw new Error("Unknown workspace.");
    const db = new BusinessDb(join(this.#folder, `${workspaceId}.sqlite`));
    this.#open.set(workspaceId, db);
    return db;
  }

  /** What a file holds, as the app reads it, before anything is taken in. */
  async look(workspaceId: string, file: string, region: Region): Promise<FileProposal> {
    const data = await readFile(file);
    const hash = createHash("sha256").update(data).digest("hex");
    try {
      const tables = await readTables(file, data, OLD_ENCODINGS[region.language]);
      const db = this.db(workspaceId);
      return {
        file,
        hash,
        problem: null,
        tables: tables
          .map((table) => propose(db, table, tables.length > 1 ? "" : basename(file), region))
          // A sheet of notes beside the tables is no table.
          .filter(
            (table) =>
              table.remembered ||
              (Object.keys(table.map).length >= 2 && table.rows > 0) ||
              tables.length === 1,
          ),
      };
    } catch (error) {
      if (!(error instanceof TableProblem)) throw error;
      return { file, hash, tables: [], problem: error.problem };
    }
  }

  /** Takes the tables in with the owner's choices, and remembers these for files like it. */
  async take(
    workspaceId: string,
    file: string,
    choices: readonly TableChoice[],
    region: Region,
    sample = false,
  ): Promise<{ source: BusinessSource | null; added: number; known: number; skipped: number }> {
    const db = this.db(workspaceId);
    const data = await readFile(file);
    const hash = createHash("sha256").update(data).digest("hex");
    const before = db.sources();
    // The very same file again adds nothing.
    const same = before.find((source) => source.hash === hash && source.sample === sample);
    const tables = await readTables(file, data, OLD_ENCODINGS[region.language]);
    const source: BusinessSource = {
      id: randomUUID(),
      file,
      hash,
      addedAt: new Date().toISOString(),
      sample,
      tables: [],
      skipped: 0,
    };
    let added = 0;
    let known = 0;
    db.together(() => {
      // A newer copy of a file stands in for the older one.
      for (const old of before) {
        if (old === same || (old.file === file && old.sample === sample)) db.removeSource(old.id);
      }
      for (const table of tables) {
        const choice = choices.find((item) => item.sheet === table.sheet);
        if (!choice) continue;
        const at = headingRow(table);
        db.saveShape(shapeKey(headingsOf(table, at)), {
          kind: choice.kind,
          side: choice.side,
          map: choice.map,
        });
        if (choice.kind === "skip") continue;
        const missing = needed(choice.kind, choice.map);
        if (missing.length > 0) throw new Error(`Columns are missing: ${missing.join(", ")}`);
        const taken = takeTable(
          table,
          at,
          { kind: choice.kind, side: choice.side, map: choice.map },
          source,
          region,
          (name) => db.partyFor(partyKey(name), name, randomUUID),
        );
        // Looked up before this file's own rows go in, so a double inside one file stays a double.
        const fresh = taken.docs.filter((doc) => !db.knows(doc));
        known += taken.docs.length - fresh.length;
        db.add("doc", fresh);
        db.add("agreement", taken.agreements);
        db.add("stock", taken.stock);
        const rows = fresh.length + taken.agreements.length + taken.stock.length;
        added += rows;
        source.skipped += taken.skipped;
        source.tables.push({
          name: table.sheet ?? basename(file),
          kind: choice.kind,
          side: choice.side,
          rows,
        });
      }
      db.saveSource(source);
    });
    return { source, added: same ? 0 : added, known, skipped: source.skipped };
  }

  sources(workspaceId: string): BusinessSource[] {
    return this.db(workspaceId).sources();
  }

  removeSource(workspaceId: string, sourceId: string): BusinessSource[] {
    const db = this.db(workspaceId);
    db.together(() => db.removeSource(sourceId));
    return db.sources();
  }

  parties(workspaceId: string): Party[] {
    return this.db(workspaceId).parties();
  }

  /** Spellings the owner should look at; nothing is joined before that. */
  maybeSame(workspaceId: string): MaybeSame[] {
    const db = this.db(workspaceId);
    const parties = db.parties();
    const apart = db.apart();
    const pairs: MaybeSame[] = [];
    // Compared only where the first letters or a whole word agree, so 10,000 names stay quick.
    const groups = new Map<string, Party[]>();
    for (const party of parties) {
      const words = partyKey(party.name).split(" ");
      for (const word of new Set([words[0]?.slice(0, 2) ?? "", words.at(-1) ?? ""])) {
        if (word) groups.set(word, [...(groups.get(word) ?? []), party]);
      }
    }
    const seen = new Set<string>();
    for (const group of groups.values()) {
      if (group.length > 400) continue;
      group.forEach((left, index) => {
        for (const right of group.slice(index + 1)) {
          const key = [left.id, right.id].sort().join("|");
          if (seen.has(key) || apart.has(key)) continue;
          seen.add(key);
          if (mayBeSame(left.name, right.name)) pairs.push({ left, right });
        }
      });
    }
    return pairs.slice(0, 50);
  }

  settleSame(workspaceId: string, leftId: string, rightId: string, same: boolean): MaybeSame[] {
    const db = this.db(workspaceId);
    if (same) {
      db.joinParties(leftId, rightId);
      // What the owner said about a finding stays with it under the kept name.
      for (const [id, note] of db.notes<FindingNote>("finding")) {
        const parts = id.split("|");
        if (parts[3] !== rightId) continue;
        parts[3] = leftId;
        db.forget("finding", id);
        db.note("finding", parts.join("|"), note);
      }
    } else db.keepApart(leftId, rightId);
    return this.maybeSame(workspaceId);
  }

  /** The findings of F3 as they stand now, with what the owner said about each. */
  leaks(workspaceId: string, today: string): LeakReport {
    const db = this.db(workspaceId);
    const names = new Map(db.parties().map((party) => [party.id, party.name]));
    const docs = db.records("doc");
    const settings = this.leakSettings(workspaceId);
    const { findings, missing } = findLeaks({
      docs,
      agreements: db.records("agreement"),
      stock: db.records("stock"),
      partyName: (id) => names.get(id ?? "") ?? "",
      today,
      settings,
    });
    const notes = db.notes<FindingNote>("finding");
    for (const finding of findings) {
      const note = notes.get(finding.id);
      if (!note) continue;
      notes.delete(finding.id);
      const back = least(money(note.recovered), money(finding.open));
      finding.recovered = text(back);
      finding.open = text(money(finding.open).minus(back));
      if (finding.state !== "recovered") finding.state = note.state;
      if (note.state === "recovered") {
        finding.recovered = text(money(finding.recovered).plus(finding.open));
        finding.open = "0";
      }
    }
    // Followed by the owner, and no longer there: paid or credited since, or the paper was mended.
    const numbers = new Set(docs.map((doc) => numberKey(doc.number)));
    for (const { was, state, limits } of notes.values()) {
      const stillKnown = was.documents.some((number) => numbers.has(numberKey(number)));
      if (!stillKnown || JSON.stringify(limits) !== JSON.stringify(settings)) continue;
      const paid = SETTLED_WHEN_GONE.has(was.check) && !CLOSED_STATES.includes(state);
      findings.push({
        ...was,
        state: paid ? "recovered" : CLOSED_STATES.includes(state) ? state : "not-a-fault",
        recovered: paid ? text(money(was.recovered).plus(was.open)) : was.recovered,
        open: "0",
      });
    }
    return { findings, missing, totals: totalsOf(findings) };
  }

  settleFinding(
    workspaceId: string,
    id: string,
    said: { state: FindingState; recovered?: string },
    today: string,
  ): LeakReport {
    if (!FINDING_STATES.includes(said.state)) throw new Error("Unknown state.");
    const db = this.db(workspaceId);
    const finding = this.leaks(workspaceId, today).findings.find((item) => item.id === id);
    if (!finding) throw new Error("This finding is no longer there.");
    const recovered = money(said.recovered ?? finding.recovered);
    if (recovered.lt(0)) throw new Error("The amount cannot be less than zero.");
    const note: FindingNote = {
      state: said.state,
      recovered: text(recovered),
      limits: this.leakSettings(workspaceId),
      was: finding,
    };
    db.note("finding", id, note);
    return this.leaks(workspaceId, today);
  }

  leakSettings(workspaceId: string, change?: LeakSettings): LeakSettings {
    const db = this.db(workspaceId);
    if (change) {
      const [pricePercent, coins] = [money(change.pricePercent), money(change.coins)];
      if (pricePercent.lt(0) || pricePercent.gt(100) || coins.lt(0)) {
        throw new Error("This limit cannot be used.");
      }
      db.note("settings", "leaks", { pricePercent: text(pricePercent), coins: text(coins) });
    }
    return db.notes<LeakSettings>("settings").get("leaks") ?? LEAK_DEFAULTS;
  }
}

interface FindingNote {
  state: FindingState;
  recovered: string;
  /** The limits it was found with: other limits hide findings that are not settled. */
  limits: LeakSettings;
  was: Finding;
}

const SETTLED_WHEN_GONE = new Set(["unpaid", "deduction", "rebate", "bonus"]);
const least = (left: Amount, right: Amount) => (left.lt(right) ? left : right);

function totalsOf(findings: readonly Finding[]): LeakReport["totals"] {
  const groups = new Map<string | null, Finding[]>();
  for (const finding of findings) {
    if (finding.sample || finding.state === "not-a-fault") continue;
    groups.set(finding.currency, [...(groups.get(finding.currency) ?? []), finding]);
  }
  return [...groups].map(([currency, list]) => ({
    currency,
    open: text(sum(list.filter((item) => item.state !== "refused").map((item) => item.open))),
    recovered: text(sum(list.flatMap((item) => [item.credited, item.recovered]))),
  }));
}

function headingsOf(table: RawTable, at: number): string[] {
  const cells = table.rows[at]?.cells ?? new Map();
  const width = Math.max(-1, ...cells.keys()) + 1;
  return Array.from({ length: width }, (_, column) => cells.get(column)?.text ?? "");
}

function propose(db: BusinessDb, table: RawTable, fileName: string, region: Region): TableProposal {
  const at = headingRow(table);
  const headings = headingsOf(table, at);
  const shape = db.shape(shapeKey(headings));
  const first = proposeMap(table, at, region.dateOrder);
  const kind = proposeKind(`${table.sheet ?? ""} ${fileName}`, headings, first);
  const map = shape?.map ?? settleNumbers(headings, first, kind.kind);
  return {
    name: table.sheet ?? fileName,
    sheet: table.sheet,
    kind: shape && shape.kind !== "skip" ? shape.kind : kind.kind,
    side: shape?.side ?? kind.side,
    sure: shape !== null || kind.sure,
    headings,
    map,
    sample: table.rows
      .slice(at + 1, at + 6)
      .map((row) => headings.map((_, column) => row.cells.get(column)?.text ?? "")),
    rows: Math.max(0, table.rows.length - at - 1),
    remembered: shape !== null,
  };
}
