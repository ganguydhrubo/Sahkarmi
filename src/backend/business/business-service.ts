import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type {
  BusinessDoc,
  BusinessSource,
  FileProposal,
  MaybeSame,
  Party,
  TableChoice,
  TableProposal,
} from "../../shared/business";
import {
  type BusinessCard,
  type CardAnswer,
  type CardReport,
  SENSITIVITY,
  type Sensitivity,
} from "../../shared/cards";
import {
  CLOSED_STATES,
  FINDING_STATES,
  type Finding,
  type FindingState,
  LEAK_DEFAULTS,
  type LeakReport,
  type LeakSettings,
} from "../../shared/leaks";
import type {
  LineChange,
  NewValueEntry,
  ValueAsk,
  ValueChange,
  ValueEntry,
  ValueReport,
  ValueRun,
  ValueSettings,
} from "../../shared/value";
import { rowLine } from "../../shared/workflow-rows";
import { BusinessDb } from "./business-db";
import { buyingOf, findChances } from "./chances";
import {
  headingRow,
  needed,
  proposeKind,
  proposeMap,
  settleNumbers,
  shapeKey,
  totalIsNet,
} from "./columns";
import { type Region, takeTable, writingUnsure } from "./importer";
import { findLeaks } from "./leaks";
import { type Amount, money, sum, text } from "./money";
import { mayBeSame, numberKey, partyKey } from "./parties";
import { addDays, middleAmount } from "./rhythm";
import { sampleSheets } from "./sample-data";
import { sheetFile } from "./sheet-file";
import { OLD_ENCODINGS, type RawTable, readTables, TableProblem } from "./table-reader";
import { type LineNote, valueReport } from "./value";
import { findWarnings, type WarningTarget } from "./warnings";

/**
 * Part F: the business records of each workspace, read and worked out in the knowledge worker,
 * never in the window's own process.
 */
export class BusinessService {
  readonly #folder: string;
  readonly #open = new Map<string, BusinessDb>();
  /** The last report of each workspace: Home, Money, Value and the cards all ask for the same. */
  readonly #lastLeaks = new Map<string, { key: string; report: LeakReport }>();

  constructor(userDataPath: string) {
    this.#folder = join(userDataPath, "business");
  }

  close(): void {
    for (const db of this.#open.values()) db.close();
    this.#open.clear();
    this.#lastLeaks.clear();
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
        // Made-up tables teach the app nothing about the owner's files.
        if (!sample) {
          db.saveShape(shapeKey(headingsOf(table, at)), {
            kind: choice.kind,
            side: choice.side,
            map: choice.map,
          });
        }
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
        // Kept from both files: the newer one speaks, and either may be removed.
        db.add("doc", taken.docs);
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

  /** F0: made-up tables to see how it works. Marked everywhere, in no total, removed in one press. */
  async addSample(
    workspaceId: string,
    word: string,
    today: string,
    region: Region,
  ): Promise<{ added: number }> {
    const folder = join(this.#folder, "samples", workspaceId);
    await mkdir(folder, { recursive: true });
    const file = join(folder, `${word.replace(/[\\/:*?"<>|.\s]+/g, " ").trim() || "Sample"}.xlsx`);
    const sheets = sampleSheets(word, today);
    await writeFile(file, sheetFile(sheets));
    const { tables } = await this.look(workspaceId, file, region);
    const choices = tables.map(({ sheet, map }) => {
      const { kind, side } = sheets.find((item) => item.name === sheet) ?? {};
      return { sheet, kind: kind ?? ("skip" as const), side: side ?? ("sale" as const), map };
    });
    const { added } = await this.take(workspaceId, file, choices, region, true);
    return { added };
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
    // Only names that stand in the owner's records now: no made-up ones, none of removed files.
    const used = new Set(
      [...db.records("doc"), ...db.records("agreement")]
        .filter((row) => !row.sample)
        .map((row) => row.partyId),
    );
    const parties = db.parties().filter((party) => used.has(party.id));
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
      for (const [kind, at] of Object.entries(PARTY_IN_KEY)) {
        for (const [id, note] of db.notes(kind)) {
          const parts = id.split("|");
          if (parts[at] !== rightId) continue;
          parts[at] = leftId;
          db.forget(kind, id);
          db.note(kind, parts.join("|"), note);
        }
      }
    } else db.keepApart(leftId, rightId);
    return this.maybeSame(workspaceId);
  }

  /** The findings of F3 as they stand now, with what the owner said about each. */
  leaks(workspaceId: string, today: string): LeakReport {
    const db = this.db(workspaceId);
    const key = `${today}|${db.changes()}`;
    const last = this.#lastLeaks.get(workspaceId);
    if (last?.key === key) return last.report;
    const report = this.#workOutLeaks(workspaceId, db, today);
    this.#lastLeaks.set(workspaceId, { key, report });
    return report;
  }

  #workOutLeaks(workspaceId: string, db: BusinessDb, today: string): LeakReport {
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
      // What the records show as paid since then is the money the owner typed, not more of it.
      const before = money(note.was.open).plus(note.was.recovered);
      const shown = before.minus(finding.open);
      const typed = money(note.recovered).minus(shown.gt(0) ? shown : 0);
      const back = least(typed.gt(0) ? typed : money(0), money(finding.open));
      finding.recovered = text(shown.gt(0) ? least(money(note.recovered), before) : back);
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
    const report = this.leaks(workspaceId, today);
    this.#keepGot(db, report.findings, today);
    return report;
  }

  /** Writes down on which day which part of a finding came back; only the change is new. */
  #keepGot(db: BusinessDb, findings: readonly Finding[], today: string): Map<string, Got[]> {
    const got = db.notes<Got[]>("got");
    for (const finding of findings) {
      if (finding.sample) continue;
      const parts = got.get(finding.id) ?? [];
      const change = money(finding.recovered).minus(sum(parts.map((part) => part.amount)));
      if (change.isZero()) continue;
      const next = [...parts, { day: today, amount: text(change) }];
      db.note("got", finding.id, next);
      got.set(finding.id, next);
    }
    return got;
  }

  /** F5: what came back and what it cost, for one period. `runs` are the finished turns. */
  /** The rows of a table file in plain words, for a workflow's "for each row" (F8). */
  async fileRows(path: string, limit: number): Promise<string[]> {
    const [table] = await readTables(path);
    const rows = table?.rows.filter((row) => row.cells.size > 0) ?? [];
    // A title above the table has one cell; the names of the columns have at least two.
    const head = Math.max(
      0,
      rows.findIndex((row) => row.cells.size > 1),
    );
    const width = 1 + Math.max(0, ...rows.slice(0, 200).flatMap((row) => [...row.cells.keys()]));
    const cells = (row: (typeof rows)[number] | undefined) =>
      Array.from({ length: Math.min(width, 60) }, (_, at) => {
        const cell = row?.cells.get(at);
        return cell?.date ?? cell?.text ?? "";
      });
    const names = cells(rows[head]);
    return rows
      .slice(head + 1, head + 1 + limit)
      .map((row) => rowLine(names, cells(row)))
      .filter(Boolean);
  }

  value(
    workspaceId: string,
    today: string,
    ask: ValueAsk,
    about: { runs: ValueRun[]; bots: Array<{ id: string; name: string }>; currency: string },
  ): ValueReport {
    if (
      !TARGET_PERIODS.has(ask.period) ||
      !Number.isInteger(ask.back) ||
      ask.back < 0 ||
      ask.back > 60
    ) {
      throw new Error("Unknown period.");
    }
    const db = this.db(workspaceId);
    const { findings } = this.leaks(workspaceId, today);
    const entries = [...db.notes<ValueEntry>("value-entry").values()];
    const names = new Map(about.bots.map((bot) => [bot.id, bot.name]));
    const report = valueReport({
      ask,
      today,
      settings: this.valueSettings(workspaceId, about.currency),
      runs: about.runs,
      entries,
      findings,
      got: this.#keepGot(db, findings, today),
      notes: db.notes<LineNote>("value-line"),
      botName: (id) => names.get(id) ?? "",
    });
    report.orders = this.#ordersAfterChances(db, entries, today);
    return report;
  }

  /** Orders of the last 90 days that came after their customer was on Home as a chance. */
  #ordersAfterChances(
    db: BusinessDb,
    entries: readonly ValueEntry[],
    today: string,
  ): ValueReport["orders"] {
    const names = new Map(db.parties().map((party) => [party.id, party.name]));
    const buys = buyingOf(db.records("doc").filter((doc) => !doc.sample));
    const settled = new Set(entries.map((entry) => entry.about));
    const orders = new Map<string, ValueReport["orders"][number]>();
    for (const [id, shown] of db.notes<string>("card-home")) {
      const [group, , partyId = ""] = id.split("|");
      if (group !== "chance" || !partyId) continue;
      const order = buys
        .get(partyId)
        ?.find((doc) => (doc.date ?? "") > shown && (doc.date ?? "") <= addDays(shown, 60));
      const about = `${partyId}|${order?.number || order?.date}`;
      if (!order?.date || order.date < addDays(today, -90) || settled.has(about)) continue;
      orders.set(about, {
        about,
        party: names.get(partyId) ?? "",
        document: order.number,
        day: order.date,
        total: order.total,
        currency: order.currency,
      });
    }
    return [...orders.values()].slice(0, 20);
  }

  valueSettings(
    workspaceId: string,
    currency: string,
    change?: Partial<ValueSettings>,
  ): ValueSettings {
    const db = this.db(workspaceId);
    const now: ValueSettings = {
      currency,
      hourCost: null,
      countAi: false,
      dollar: null,
      jobs: {},
      ...db.notes<Partial<ValueSettings>>("settings").get("value"),
    };
    if (!change) return now;
    const next = { ...now, ...change };
    if (!/^[A-Z]{3}$/.test(next.currency)) throw new Error("Write the currency as three letters.");
    for (const amount of [next.hourCost, next.dollar]) {
      if (amount !== null && !money(amount).gt(0)) throw new Error("Write an amount above zero.");
    }
    for (const figure of Object.values(next.jobs)) {
      const good = [figure.byHand, figure.review].every(
        (minutes) => Number.isFinite(minutes) && minutes >= 0 && minutes <= 10_000,
      );
      if (!good) throw new Error("Write the minutes as a number.");
    }
    db.note("settings", "value", next);
    return next;
  }

  changeValue(workspaceId: string, today: string, currency: string, change: ValueChange): void {
    if (change.do === "settings") this.valueSettings(workspaceId, currency, change.settings);
    else if (change.do === "add") this.addValue(workspaceId, change.entry, currency);
    else if (change.do === "remove") this.removeValue(workspaceId, change.id, today);
    else if (change.do === "line") this.changeValueLine(workspaceId, change.id, change.line);
    else throw new Error("Unknown change.");
  }

  /** The papers the owner put beside the entries of the value page. */
  papers(workspaceId: string): string[] {
    return [...this.db(workspaceId).notes<ValueEntry>("value-entry").values()].flatMap(
      (entry) => entry.paper ?? [],
    );
  }

  addValue(workspaceId: string, entry: NewValueEntry, currency: string): void {
    const db = this.db(workspaceId);
    if (!["profit", "avoided", "cost"].includes(entry.kind)) throw new Error("Unknown group.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.day)) throw new Error("Choose a day.");
    if (!money(entry.amount).gt(0)) throw new Error("Write an amount above zero.");
    const share = money(entry.share);
    if (!share.gt(0) || share.gt(100)) throw new Error("The share is between 1 and 100 percent.");
    if (entry.kind === "avoided" && !entry.paper) {
      throw new Error("A cost that was avoided needs a paper that shows it.");
    }
    const known = [...db.notes<ValueEntry>("value-entry").values()];
    const twice = known.some(
      (item) =>
        item.kind === entry.kind &&
        ((entry.about !== null && item.about === entry.about) ||
          (entry.paper !== null &&
            item.paper === entry.paper &&
            money(item.amount).eq(entry.amount) &&
            item.day === entry.day)),
    );
    if (twice) throw new Error("This is in the list already.");
    const id = randomUUID();
    const clean: ValueEntry = {
      id,
      kind: entry.kind,
      day: entry.day,
      label: entry.label.trim().slice(0, 200),
      amount: text(money(entry.amount)),
      currency: this.valueSettings(workspaceId, currency).currency,
      paper: entry.paper,
      monthly: entry.kind === "cost" && entry.monthly,
      until: null,
      share: text(share),
      about: entry.about,
    };
    db.note("value-entry", id, clean);
  }

  /** A monthly cost ends today and stays in the months before; anything else goes away. */
  removeValue(workspaceId: string, id: string, today: string): void {
    const db = this.db(workspaceId);
    const entry = db.notes<ValueEntry>("value-entry").get(id);
    if (!entry) return;
    if (entry.monthly && !entry.until && entry.day < today) {
      db.note("value-entry", id, { ...entry, until: today });
    } else db.forget("value-entry", id);
  }

  changeValueLine(workspaceId: string, lineId: string, change: LineChange): void {
    const db = this.db(workspaceId);
    if (change.say === "back") {
      db.forget("value-line", lineId);
      return;
    }
    if (change.say === "amount" && money(change.amount).lt(0)) {
      throw new Error("The amount cannot be less than zero.");
    }
    db.note("value-line", lineId, {
      change: change.say,
      ...(change.say === "amount" ? { amount: text(money(change.amount)) } : {}),
    } satisfies LineNote);
  }

  /** The chances of F4 and the warnings of F12 that are worth a look today. */
  cards(workspaceId: string, today: string, about: CardsAbout): CardReport {
    const db = this.db(workspaceId);
    const names = new Map(db.parties().map((party) => [party.id, party.name]));
    const docs = db.records("doc");
    const input = {
      docs,
      agreements: db.records("agreement"),
      stock: db.records("stock"),
      findings: this.leaks(workspaceId, today).findings,
      partyName: (id: string | null) => names.get(id ?? "") ?? "",
      today,
      sensitivity: this.cardSettings(workspaceId),
    };
    const chances = about.chances ? findChances(input) : { cards: [], thin: 0 };
    const all = [
      ...chances.cards,
      ...(about.warnings ? findWarnings({ ...input, targets: about.targets }) : []),
    ];
    const notes = db.notes<CardNote>("card");
    const never = db.notes<{ kinds: string[] }>("card-never");
    const seen = new Set<string>();
    const cards = all.filter((card) => {
      if (seen.has(card.id)) return false;
      seen.add(card.id);
      const party = never.get(card.partyId ?? "");
      if (card.partyId && party?.kinds.some((kind) => kind === "*" || kind === card.kind)) {
        return false;
      }
      const note = notes.get(card.id);
      if (note?.gone) return false;
      card.later = note?.later && note.later > today ? note.later : null;
      return true;
    });
    return {
      cards,
      home: this.#onHome(db, cards, today),
      thin: chances.thin,
      leak: this.#newLeak(db, input.findings, docs, today),
      record: this.#cameTrue(db, all, docs, about.targets, today),
    };
  }

  /** At most three chances and two warnings a day come to Home; the rest wait in their lists. */
  #onHome(db: BusinessDb, cards: readonly BusinessCard[], today: string): string[] {
    const shown = db.notes<string>("card-home");
    const home: string[] = [];
    for (const [group, most] of [
      ["warning", 2],
      ["chance", 3],
    ] as const) {
      const own = cards
        .filter((card) => card.group === group && !card.later)
        .sort((left, right) => weight(right).comparedTo(weight(left)));
      const kept = own.filter((card) => shown.get(card.id) === today);
      const fresh = own.filter((card) => !shown.has(card.id));
      // Counted by the day: a card that was closed does not make room for a new one.
      const used = [...shown].filter(([id, day]) => day === today && id.startsWith(`${group}|`));
      const next = fresh.slice(0, Math.max(0, most - used.length));
      for (const card of next) db.note("card-home", card.id, today);
      home.push(...kept.map((card) => card.id), ...next.map((card) => card.id));
    }
    return home;
  }

  /** Findings are said once; only what is large beside a usual bill is said on Home. */
  #newLeak(
    db: BusinessDb,
    findings: readonly Finding[],
    docs: readonly BusinessDoc[],
    today: string,
  ): CardReport["leak"] {
    const said = db.notes<string>("leak-home");
    const fresh = findings.filter((finding) => {
      if (finding.sample || finding.state !== "possible" || finding.sure === "look") return false;
      const day = said.get(finding.id);
      if (!day) db.note("leak-home", finding.id, today);
      return !day || day === today;
    });
    const currencies = [...new Set(fresh.map((finding) => finding.currency))];
    const totals = currencies.map((currency) => {
      const own = fresh.filter((finding) => finding.currency === currency);
      const bills = docs.filter(
        (doc) => doc.kind === "invoice" && doc.currency === currency && doc.total && !doc.sample,
      );
      const usual = middleAmount(bills.map((doc) => money(doc.total)));
      const open = sum(own.map((finding) => finding.open));
      return { currency, open, count: own.length, large: open.gt(usual.dividedBy(10)) };
    });
    const most = totals
      .filter((total) => total.large && total.open.gt(0))
      .sort((left, right) => right.count - left.count)[0];
    return most ? { currency: most.currency, open: text(most.open), count: most.count } : null;
  }

  /** Each forecast is written down once, and looked at again when its day has come. */
  #cameTrue(
    db: BusinessDb,
    cards: readonly BusinessCard[],
    docs: readonly BusinessDoc[],
    targets: CardsAbout["targets"],
    today: string,
  ): CardReport["record"] {
    const known = db.notes<Forecast>("forecast");
    for (const card of cards) {
      if (known.has(card.id)) continue;
      const day =
        card.kind === "target"
          ? card.until
          : card.kind === "pays-late"
            ? (card.facts.find((fact) => fact.name === "due")?.value ?? null)
            : null;
      if (!day) continue;
      const forecast: Forecast = {
        kind: card.kind,
        made: today,
        day,
        about: card.kind === "target" ? (card.id.split("|")[4]?.split(":")[0] ?? "") : "",
        documents: card.documents,
        partyId: card.partyId,
        right: null,
      };
      known.set(card.id, forecast);
      db.note("forecast", card.id, forecast);
    }
    for (const [id, forecast] of known) {
      if (forecast.right !== null || forecast.day >= today) continue;
      let right: boolean | null = null;
      if (forecast.kind === "target") {
        const target = targets.find((item) => item.id === forecast.about);
        const last = target?.history
          ?.filter((entry) => entry.at.slice(0, 10) <= addDays(forecast.day, 1))
          .at(-1);
        // Only progress written down near the end says how it ended.
        if (target && last && last.at.slice(0, 10) >= addDays(forecast.day, -2)) {
          right = last.value < target.targetValue;
        }
      } else {
        const paid = docs.filter(
          (doc) =>
            doc.kind === "payment" &&
            doc.partyId === forecast.partyId &&
            forecast.documents.some((number) => numberKey(number) === numberKey(doc.ref ?? "")),
        );
        const first = paid.map((doc) => doc.date ?? "").sort()[0];
        if (first) right = first > forecast.day;
        else if (addDays(forecast.day, 7) < today) right = true;
      }
      if (right === null) continue;
      forecast.right = right;
      db.note("forecast", id, forecast);
    }
    const settled = [...known.values()].filter((forecast) => forecast.right !== null);
    return { right: settled.filter((forecast) => forecast.right).length, all: settled.length };
  }

  answerCard(
    workspaceId: string,
    id: string,
    answer: CardAnswer,
    today: string,
    about: CardsAbout,
  ): CardReport {
    const db = this.db(workspaceId);
    const [, kind = "", partyId = ""] = id.split("|");
    if (answer.say === "later") {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(answer.until) || answer.until <= today) {
        throw new Error("Choose a day that is still to come.");
      }
      db.note("card", id, { later: answer.until });
    } else if (answer.say === "back") db.forget("card", id);
    else {
      db.note("card", id, { gone: true });
      if (partyId) {
        const kinds = db.notes<{ kinds: string[] }>("card-never").get(partyId)?.kinds ?? [];
        const more = answer.say === "never" ? "*" : kind;
        db.note("card-never", partyId, { kinds: [...new Set([...kinds, more])] });
      }
    }
    return this.cards(workspaceId, today, about);
  }

  /** Customers the owner took out of the cards, to bring them back. */
  cardNever(workspaceId: string, bringBack?: string): Party[] {
    const db = this.db(workspaceId);
    if (bringBack) {
      db.forget("card-never", bringBack);
      // The card that was closed with it comes back too, or nothing would be seen again (64).
      for (const [id, note] of db.notes<CardNote>("card")) {
        if (note.gone && id.split("|")[2] === bringBack) db.forget("card", id);
      }
    }
    const ids = db.notes("card-never");
    return db.parties().filter((party) => ids.has(party.id));
  }

  cardSettings(workspaceId: string, change?: Sensitivity): Sensitivity {
    const db = this.db(workspaceId);
    if (change) {
      if (!SENSITIVITY.includes(change)) throw new Error("Unknown choice.");
      db.note("settings", "cards", change);
    }
    return db.notes<Sensitivity>("settings").get("cards") ?? "usual";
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

export interface CardsAbout {
  chances: boolean;
  warnings: boolean;
  targets: Array<WarningTarget & { history?: Array<{ at: string; value: number }> }>;
}

interface CardNote {
  later?: string;
  gone?: boolean;
}

interface Forecast {
  kind: BusinessCard["kind"];
  made: string;
  day: string;
  about: string;
  documents: string[];
  partyId: string | null;
  right: boolean | null;
}

/** Clear and large first. Sums of two currencies are not compared, only ordered. */
const weight = (card: BusinessCard) => money(card.value ?? 0).plus(card.sure === "sure" ? 1 : 0);

/** Where the party stands in the keys of each kind of note. */
const PARTY_IN_KEY = {
  finding: 3,
  "leak-home": 3,
  got: 3,
  card: 2,
  "card-home": 2,
  "card-never": 0,
  forecast: 2,
};

interface Got {
  day: string;
  amount: string;
}

const TARGET_PERIODS = new Set(["weekly", "monthly", "quarterly", "yearly"]);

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
  // Only the value before tax: the owner should look whether another column holds the whole sum.
  const net =
    shape === null &&
    map.item === undefined &&
    map.total !== undefined &&
    map.tax === undefined &&
    totalIsNet(headings[map.total]);
  return {
    name: table.sheet ?? fileName,
    sheet: table.sheet,
    kind: shape && shape.kind !== "skip" ? shape.kind : kind.kind,
    side: shape?.side ?? kind.side,
    sure: (shape !== null || kind.sure) && !net && !writingUnsure(table, at, map, region),
    headings,
    map,
    sample: table.rows
      .slice(at + 1, at + 6)
      .map((row) => headings.map((_, column) => row.cells.get(column)?.text ?? "")),
    rows: Math.max(0, table.rows.length - at - 1),
    remembered: shape !== null,
  };
}
