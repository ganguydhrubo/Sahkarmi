import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  Agreement,
  BusinessDoc,
  BusinessSource,
  ColumnMap,
  Party,
  Side,
  StockRow,
  TableKind,
} from "../../shared/business";

/**
 * One SQLite file for each workspace (`business/<workspace>.sqlite` under userData). Records are
 * kept as JSON with the columns that are searched beside them, so a later version adds a field
 * without touching what is there.
 */
const VERSION = 1;
const STEPS: string[] = [
  `CREATE TABLE sources (id TEXT PRIMARY KEY, file TEXT NOT NULL, hash TEXT NOT NULL, data TEXT NOT NULL);
   CREATE TABLE shapes (key TEXT PRIMARY KEY, data TEXT NOT NULL);
   CREATE TABLE parties (id TEXT PRIMARY KEY, name TEXT NOT NULL);
   CREATE TABLE spellings (key TEXT PRIMARY KEY, party_id TEXT NOT NULL, name TEXT NOT NULL);
   CREATE TABLE apart (left_id TEXT NOT NULL, right_id TEXT NOT NULL, PRIMARY KEY (left_id, right_id));
   CREATE TABLE records (id TEXT PRIMARY KEY, source_id TEXT NOT NULL, type TEXT NOT NULL,
     same_key TEXT, data TEXT NOT NULL);
   CREATE INDEX records_source ON records (source_id);
   CREATE INDEX records_same ON records (same_key);
   CREATE TABLE notes (kind TEXT NOT NULL, key TEXT NOT NULL, data TEXT NOT NULL,
     PRIMARY KEY (kind, key));`,
];

export interface Shape {
  kind: TableKind | "skip";
  side: Side;
  map: ColumnMap;
}
export type RecordType = "doc" | "agreement" | "stock";
interface RecordOf {
  doc: BusinessDoc;
  agreement: Agreement;
  stock: StockRow;
}

export class BusinessDb {
  readonly #db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.#db = new DatabaseSync(path);
    this.#db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;");
    const version = Number(
      (this.#db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version,
    );
    // A file of a newer app is left alone rather than changed back.
    if (version > VERSION) {
      this.#db.close();
      throw new Error("This business data was written by a newer version of Sahkarmi.");
    }
    for (let step = version; step < VERSION; step += 1) {
      this.together(() => {
        this.#db.exec(STEPS[step] ?? "");
        this.#db.exec(`PRAGMA user_version = ${step + 1}`);
      });
    }
  }

  close(): void {
    this.#db.close();
  }

  /** Grows with every change this app made in the file. */
  changes(): number {
    return (this.#db.prepare("SELECT total_changes() AS n").get() as { n: number }).n;
  }

  /** All of it or nothing. */
  together<T>(work: () => T): T {
    this.#db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      this.#db.exec("COMMIT");
      return result;
    } catch (error) {
      this.#db.exec("ROLLBACK");
      throw error;
    }
  }

  #rows<T>(sql: string, ...values: Array<string | number>): T[] {
    return this.#db.prepare(sql).all(...values) as T[];
  }

  sources(): BusinessSource[] {
    return this.#rows<{ data: string }>("SELECT data FROM sources ORDER BY rowid").map(
      (row) => JSON.parse(row.data) as BusinessSource,
    );
  }

  saveSource(source: BusinessSource): void {
    this.#db
      .prepare("INSERT OR REPLACE INTO sources (id, file, hash, data) VALUES (?, ?, ?, ?)")
      .run(source.id, source.file, source.hash, JSON.stringify(source));
  }

  removeSource(id: string): void {
    this.#db.prepare("DELETE FROM records WHERE source_id = ?").run(id);
    this.#db.prepare("DELETE FROM sources WHERE id = ?").run(id);
  }

  shape(key: string): Shape | null {
    const [row] = this.#rows<{ data: string }>("SELECT data FROM shapes WHERE key = ?", key);
    return row ? (JSON.parse(row.data) as Shape) : null;
  }

  saveShape(key: string, shape: Shape): void {
    this.#db
      .prepare("INSERT OR REPLACE INTO shapes (key, data) VALUES (?, ?)")
      .run(key, JSON.stringify(shape));
  }

  parties(): Party[] {
    const parties = new Map<string, Party>();
    for (const row of this.#rows<{ id: string; name: string }>("SELECT id, name FROM parties")) {
      parties.set(row.id, { ...row, spellings: [] });
    }
    for (const row of this.#rows<{ party_id: string; name: string }>(
      "SELECT party_id, name FROM spellings ORDER BY rowid",
    )) {
      parties.get(row.party_id)?.spellings.push(row.name);
    }
    return [...parties.values()];
  }

  /** The party written like this, made when it is new. */
  partyFor(key: string, name: string, newId: () => string): string {
    const [known] = this.#rows<{ party_id: string }>(
      "SELECT party_id FROM spellings WHERE key = ?",
      key,
    );
    if (known) return known.party_id;
    const id = newId();
    this.#db.prepare("INSERT INTO parties (id, name) VALUES (?, ?)").run(id, name);
    this.#db
      .prepare("INSERT INTO spellings (key, party_id, name) VALUES (?, ?, ?)")
      .run(key, id, name);
    return id;
  }

  /** The owner said both are one. */
  joinParties(keepId: string, otherId: string): void {
    if (keepId === otherId) return;
    this.together(() => {
      this.#db.prepare("UPDATE spellings SET party_id = ? WHERE party_id = ?").run(keepId, otherId);
      this.#db.prepare("DELETE FROM parties WHERE id = ?").run(otherId);
      this.#db.prepare("DELETE FROM apart WHERE left_id = ? OR right_id = ?").run(otherId, otherId);
      const change = this.#db.prepare("UPDATE records SET data = ?, same_key = ? WHERE id = ?");
      for (const type of ["doc", "agreement"] as const) {
        for (const record of this.#everyRecord(type)) {
          if (record.partyId !== otherId) continue;
          record.partyId = keepId;
          change.run(JSON.stringify(record), keyOf(type, record), record.id);
        }
      }
    });
  }

  keepApart(leftId: string, rightId: string): void {
    const [left, right] = [leftId, rightId].sort() as [string, string];
    this.#db
      .prepare("INSERT OR IGNORE INTO apart (left_id, right_id) VALUES (?, ?)")
      .run(left, right);
  }

  apart(): Set<string> {
    return new Set(
      this.#rows<{ left_id: string; right_id: string }>("SELECT * FROM apart").map(
        (row) => `${row.left_id}|${row.right_id}`,
      ),
    );
  }

  add<K extends RecordType>(type: K, records: ReadonlyArray<RecordOf[K]>): void {
    const insert = this.#db.prepare(
      "INSERT INTO records (id, source_id, type, same_key, data) VALUES (?, ?, ?, ?, ?)",
    );
    for (const record of records) {
      insert.run(record.id, record.sourceId, type, keyOf(type, record), JSON.stringify(record));
    }
  }

  /** The records as they count: what two files both hold is taken from the newer one. */
  records<K extends RecordType>(type: K): Array<RecordOf[K]> {
    const rows = this.#rows<{ same_key: string | null; source_id: string; data: string }>(
      "SELECT same_key, source_id, data FROM records WHERE type = ? ORDER BY rowid",
      type,
    );
    const newest = new Map<string, string>();
    for (const row of rows) if (row.same_key) newest.set(row.same_key, row.source_id);
    const terms = new Set<string>();
    return rows.flatMap((row) => {
      if (row.same_key) {
        if (newest.get(row.same_key) !== row.source_id) return [];
        // The same invoice twice in one file may be a double bill; the same term twice is one term.
        if (type === "agreement") {
          if (terms.has(row.same_key)) return [];
          terms.add(row.same_key);
        }
      }
      return [JSON.parse(row.data) as RecordOf[K]];
    });
  }

  /** Every row of every file. */
  #everyRecord<K extends RecordType>(type: K): Array<RecordOf[K]> {
    return this.#rows<{ data: string }>(
      "SELECT data FROM records WHERE type = ? ORDER BY rowid",
      type,
    ).map((row) => JSON.parse(row.data) as RecordOf[K]);
  }

  knows(doc: BusinessDoc): boolean {
    const key = sameKey(doc);
    if (!key) return false;
    const rows = this.#rows<{ source_id: string }>(
      "SELECT source_id FROM records WHERE same_key = ? LIMIT 1",
      key,
    );
    return rows.length > 0;
  }

  /** Findings, chances, value lines and settings: one JSON for each key. */
  notes<T>(kind: string): Map<string, T> {
    return new Map(
      this.#rows<{ key: string; data: string }>(
        "SELECT key, data FROM notes WHERE kind = ? ORDER BY rowid",
        kind,
      ).map((row) => [row.key, JSON.parse(row.data) as T]),
    );
  }

  note(kind: string, key: string, data: unknown): void {
    this.#db
      .prepare(
        "INSERT INTO notes (kind, key, data) VALUES (?, ?, ?) ON CONFLICT (kind, key) DO UPDATE SET data = excluded.data",
      )
      .run(kind, key, JSON.stringify(data));
  }

  forget(kind: string, key: string): void {
    this.#db.prepare("DELETE FROM notes WHERE kind = ? AND key = ?").run(kind, key);
  }
}

/**
 * The same document in two exports that overlap (January to March, then March to May) is one
 * document. Null when nothing says that it is the same.
 */
export function sameKey(doc: BusinessDoc): string | null {
  const money = doc.kind === "payment" || doc.kind === "credit";
  // Most lists of payments have no number of their own: the day, the sum and what it is for tell.
  if (!doc.number && !(money && doc.date && doc.total && (doc.ref || doc.partyId))) return null;
  // The amount of a bill changes between two files: a part was paid, or the bill was corrected.
  const total = money || !doc.partyId || !doc.date ? (doc.total ?? "") : "";
  return [
    doc.kind,
    doc.side,
    doc.partyId ?? "",
    doc.number.toLowerCase(),
    ...(money ? [(doc.ref ?? "").toLowerCase()] : []),
    doc.date ?? "",
    total,
    doc.sample ? "sample" : "",
  ].join("|");
}

function keyOf<K extends RecordType>(type: K, record: RecordOf[K]): string | null {
  if (type === "doc") return sameKey(record as BusinessDoc);
  if (type !== "agreement") return null;
  const term = record as Agreement;
  return [
    "term",
    term.type,
    term.side,
    term.partyId ?? "",
    (term.item ?? "").toLowerCase(),
    term.rate ?? "",
    term.threshold ?? "",
    term.from ?? "",
    term.until ?? "",
    term.currency ?? "",
    term.sample ? "sample" : "",
  ].join("|");
}
