import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Ending, Proof, ProofLine, ProofSummary, UnknownAction } from "../shared/proof";
import { redact } from "./permission-policy";

/** One outside write, saved before it is made (F13 point 1). */
export interface OutsideAction {
  id: string;
  botId: string;
  turnId: string;
  /** The owner's instruction it belongs to, as a mark: a new instruction is a new job. */
  job: string;
  kind: "app" | "browser" | "mail" | "command";
  name: string;
  target: string;
  /** The same call again has the same print. */
  print: string;
  /** "started" after a restart means nobody knows. */
  status: "started" | "done" | "failed" | "unknown";
  /** The turn ended in order, so doing the same again is a decision and not a repeat. */
  settled: boolean;
  at: string;
}

export interface Job {
  botId: string;
  job: string;
  /** A schedule, a routine or a workflow: its next run is new work, not a repeat. */
  automatic?: boolean;
}

const KEEP_DAYS = 400;
/** How long a broken automatic run keeps its next run from doing the same again. */
const SAME_RUN_MS = 6 * 3_600_000;

/** Proofs of finished work and the list of outside writes, apart from any AI's own chat history. */
export class ProofStore {
  readonly #db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.#db = new DatabaseSync(path);
    this.#db.exec(`PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;
      CREATE TABLE IF NOT EXISTS proofs (key TEXT PRIMARY KEY, bot_id TEXT NOT NULL,
        ending TEXT NOT NULL, data TEXT NOT NULL, at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS proofs_bot ON proofs (bot_id, at);
      CREATE TABLE IF NOT EXISTS outside (id TEXT PRIMARY KEY, bot_id TEXT NOT NULL,
        turn_id TEXT NOT NULL, job TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL,
        target TEXT NOT NULL, print TEXT NOT NULL, status TEXT NOT NULL,
        settled INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS outside_turn ON outside (turn_id);
      CREATE INDEX IF NOT EXISTS outside_same ON outside (bot_id, print);`);
    const old = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString();
    this.#db.prepare("DELETE FROM proofs WHERE at < ?").run(old);
    this.#db.prepare("DELETE FROM outside WHERE at < ?").run(old);
  }

  close(): void {
    this.#db.close();
  }

  save(proof: Proof): Proof {
    const clean: Proof = {
      ...proof,
      lines: proof.lines
        .slice(0, 40)
        .map((line): ProofLine => ({ kind: line.kind, detail: redact(line.detail, 400) })),
      files: proof.files.slice(0, 40),
    };
    this.#db
      .prepare(
        "INSERT OR REPLACE INTO proofs (key, bot_id, ending, data, at) VALUES (?, ?, ?, ?, ?)",
      )
      .run(clean.key, clean.botId, clean.ending, JSON.stringify(clean), clean.at);
    return clean;
  }

  get(key: string): Proof | null {
    const row = this.#db.prepare("SELECT data FROM proofs WHERE key = ?").get(key) as
      | { data: string }
      | undefined;
    return row ? (JSON.parse(row.data) as Proof) : null;
  }

  /** The newest endings, for the chats and the Board. */
  summaries(limit = 3_000): ProofSummary[] {
    return (
      this.#db
        .prepare("SELECT key, bot_id, ending FROM proofs ORDER BY at DESC LIMIT ?")
        .all(limit) as Array<{ key: string; bot_id: string; ending: Ending }>
    ).map((row) => ({ key: row.key, botId: row.bot_id, ending: row.ending }));
  }

  /** The turns that ended with a stored proof, since a day. */
  checkedSince(at: string): Set<string> {
    const rows = this.#db
      .prepare("SELECT key FROM proofs WHERE ending = 'checked' AND at >= ?")
      .all(at) as Array<{ key: string }>;
    return new Set(rows.map((row) => row.key));
  }

  begin(action: Omit<OutsideAction, "id" | "status" | "settled" | "at">): string {
    const id = randomUUID();
    this.#db
      .prepare(
        "INSERT INTO outside (id, bot_id, turn_id, job, kind, name, target, print, status, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'started', ?)",
      )
      .run(
        id,
        action.botId,
        action.turnId,
        action.job,
        action.kind,
        redact(action.name, 120),
        redact(action.target, 200),
        action.print,
        new Date().toISOString(),
      );
    return id;
  }

  end(id: string, status: Exclude<OutsideAction["status"], "started">): void {
    this.#db.prepare("UPDATE outside SET status = ? WHERE id = ?").run(status, id);
  }

  ofTurn(turnId: string): OutsideAction[] {
    return this.#actions("turn_id = ? ORDER BY rowid", turnId);
  }

  /** The turn is over. What still says "started" had no answer, so nobody knows. */
  endTurn(turnId: string, inOrder: boolean, job?: Job): OutsideAction[] {
    this.#db
      .prepare("UPDATE outside SET status = 'unknown' WHERE turn_id = ? AND status = 'started'")
      .run(turnId);
    if (inOrder) {
      // The job is finished, so what an earlier, broken turn of it did is settled too.
      this.#db
        .prepare(
          `UPDATE outside SET settled = 1 WHERE status != 'unknown' AND (turn_id = ? OR
           (bot_id = ? AND job = ?))`,
        )
        .run(turnId, job?.botId ?? "", job?.job ?? "");
    }
    return this.ofTurn(turnId);
  }

  /** The newest write of these coworkers that is the same call, or went to the same receiver. */
  lastOfOthers(
    botIds: readonly string[],
    { print, target }: { print: string; target: string },
    since: string,
  ): OutsideAction | null {
    const others = new Set(botIds);
    return (
      this.#actions(
        "at >= ? AND status != 'failed' AND (print = ? OR (target != '' AND target = ? COLLATE NOCASE)) ORDER BY rowid DESC LIMIT 50",
        since,
        print,
        redact(target, 200),
      ).find(
        (action) =>
          others.has(action.botId) &&
          (action.print === print || /send|mail|message|reply/i.test(action.name)),
      ) ?? null
    );
  }

  /** At the start of the app nothing can still be running. */
  closeLeftOpen(): OutsideAction[] {
    const open = this.#actions("status = 'started' ORDER BY rowid");
    this.#db.exec("UPDATE outside SET status = 'unknown' WHERE status = 'started'");
    return open;
  }

  /**
   * The same call for the same instruction, already made or perhaps made in a turn that broke off
   * (or, in this turn, one without an answer): making it again could do it twice.
   */
  repeatOf(
    turnId: string,
    { botId, job, automatic }: Job,
    print: string,
    now = Date.now(),
  ): OutsideAction | null {
    return (
      this.#actions("bot_id = ? AND print = ? ORDER BY rowid DESC LIMIT 20", botId, print).find(
        (action) =>
          action.job === job &&
          (!automatic || now - Date.parse(action.at) < SAME_RUN_MS) &&
          (action.status === "unknown" ||
            (action.turnId !== turnId &&
              !action.settled &&
              (action.status === "done" || action.status === "started"))),
      ) ?? null
    );
  }

  /** A finished turn whose result was not the one wanted: its job goes on. */
  reopen(turnId: string): void {
    this.#db.prepare("UPDATE outside SET settled = 0 WHERE turn_id = ?").run(turnId);
  }

  /** The owner said what happened, or decided to run it again: it no longer stands in the way. */
  settle(turnId: string, status: "done" | "failed"): void {
    this.#db
      .prepare(
        "UPDATE outside SET status = CASE WHEN status = 'unknown' THEN ? ELSE status END, settled = CASE WHEN status = 'done' THEN settled ELSE 1 END WHERE turn_id = ?",
      )
      .run(status, turnId);
  }

  #actions(where: string, ...values: string[]): OutsideAction[] {
    return (
      this.#db.prepare(`SELECT * FROM outside WHERE ${where}`).all(...values) as Array<
        Record<string, string | number>
      >
    ).map((row) => ({
      id: String(row.id),
      botId: String(row.bot_id),
      turnId: String(row.turn_id),
      job: String(row.job),
      kind: row.kind as OutsideAction["kind"],
      name: String(row.name),
      target: String(row.target),
      print: String(row.print),
      status: row.status as OutsideAction["status"],
      settled: row.settled === 1,
      at: String(row.at),
    }));
  }
}

export const asUnknown = (action: OutsideAction): UnknownAction => ({
  id: action.id,
  name: action.name,
  target: action.target,
  at: action.at,
});
