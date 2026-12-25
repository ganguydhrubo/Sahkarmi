import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ToolCallSummary } from "../shared/ipc";
import { coverChanges, coverOf, outsideTheYes } from "./approval-cover";
import {
  type OutsideCall,
  outcomeOf,
  outsideClick,
  outsideCommand,
  outsideTool,
} from "./outside-actions";
import { OutsideLedger } from "./outside-ledger";
import { ProofStore } from "./proof-store";
import { afterBreakNote, afterOutsideNote, taskOfNote } from "./turn-continuation";
import { promisedFiles, proveTurn, type TurnToProve } from "./turn-proof";

let folder: string;
let store: ProofStore;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "proof-"));
  store = new ProofStore(join(folder, "proofs.sqlite"));
});
afterEach(() => {
  store.close();
  rmSync(folder, { recursive: true, force: true });
});

const step = (over: Partial<ToolCallSummary>): ToolCallSummary => ({
  name: "Run command",
  kind: "command",
  status: "completed",
  input: null,
  output: null,
  ...over,
});
const prove = (over: Partial<TurnToProve>) =>
  proveTurn({
    turnId: "t1",
    botId: "b1",
    request: "Make the report",
    reply: "Done.",
    tools: [step({})],
    made: [],
    roots: [folder],
    outside: [],
    ...over,
  });
const outside = (turnId: string, print = "p1") => ({
  botId: "b1",
  turnId,
  job: "job",
  kind: "app" as const,
  name: "gmail_send_email",
  target: "a@example.com",
  print,
});

describe("how a turn ended", () => {
  it("never says checked when the file it says it saved is not there", async () => {
    const proof = await prove({ reply: "I exported the list and saved it as `sales.xlsx`." });
    expect(proof?.ending).toBe("gap");
    expect(proof?.lines).toEqual([{ kind: "files-missing", detail: "sales.xlsx" }]);
  });

  it("is checked when the file is there and opens, and a gap when it is empty or broken", async () => {
    writeFileSync(join(folder, "sales.csv"), "a,b\n1,2\n");
    expect((await prove({ reply: "Saved `sales.csv`." }))?.ending).toBe("checked");
    writeFileSync(join(folder, "empty.csv"), "");
    expect((await prove({ reply: "Saved `empty.csv`." }))?.ending).toBe("gap");
    writeFileSync(join(folder, "bad.pdf"), "hello");
    expect((await prove({ made: [join(folder, "bad.pdf")] }))?.lines).toContainEqual({
      kind: "files-broken",
      detail: "bad.pdf",
    });
    // Plain text under an Office name, as one AI wrote it (25 Dec): Excel cannot open that.
    for (const name of ["stock.xlsx", "letter.docx", "talk.pptx"]) {
      writeFileSync(join(folder, name), "Item\tPrice\nRice\t60\n");
      const lines = (await prove({ made: [join(folder, name)] }))?.lines;
      expect(lines).toContainEqual({ kind: "files-broken", detail: name });
    }
  });

  it("says not checked when nothing could be checked, and nothing for a plain answer", async () => {
    expect((await prove({}))?.ending).toBe("unchecked");
    expect(await prove({ tools: [], reply: "The capital is Oslo." })).toBeNull();
  });

  it("does not take a click as a proof, and puts an unknown send before every success", async () => {
    writeFileSync(join(folder, "a.csv"), "1");
    const id = store.begin({ ...outside("t1"), kind: "browser", name: "Submit" });
    store.end(id, "done");
    expect((await prove({ outside: store.ofTurn("t1") }))?.ending).toBe("unchecked");
    store.begin(outside("t1"));
    const proof = await prove({ reply: "Saved `a.csv`.", outside: store.endTurn("t1", true) });
    expect(proof?.ending).toBe("unknown");
  });

  it("counts a failed call only when it was not put right afterwards", async () => {
    store.end(store.begin(outside("t1", "x")), "failed");
    expect((await prove({ outside: store.ofTurn("t1") }))?.ending).toBe("gap");
    store.end(store.begin(outside("t1", "y")), "done");
    expect((await prove({ outside: store.ofTurn("t1") }))?.ending).toBe("checked");
  });

  it("does not take the same step for somebody else as putting it right (F8)", async () => {
    store.end(store.begin(outside("t1", "x")), "failed");
    store.end(store.begin({ ...outside("t1", "y"), target: "b@example.com" }), "done");
    expect((await prove({ outside: store.ofTurn("t1") }))?.ending).toBe("gap");
  });

  it("knows a made file from one that is only spoken of", () => {
    expect(promisedFiles("I could not find `old.xlsx`, so I made `new.xlsx`.")).toEqual([]);
    expect(promisedFiles("I read `old.xlsx`.\nThe summary is saved in `new.xlsx`.")).toEqual([
      "new.xlsx",
    ]);
    expect(promisedFiles("Created these files:\n- `a.csv`\n- `b.csv`")).toEqual(["a.csv", "b.csv"]);
    expect(promisedFiles("রিপোর্ট তৈরি হয়েছে: `report.pdf`")).toEqual(["report.pdf"]);
    expect(promisedFiles("Ich habe `bericht.docx` gespeichert.")).toEqual(["bericht.docx"]);
  });

  it("keeps the proof without secrets and gives it back", async () => {
    store.save({
      key: "t9",
      botId: "b1",
      ending: "checked",
      lines: [{ kind: "app", detail: "post token=abcdefgh12345678" }],
      files: [],
      at: new Date().toISOString(),
    });
    expect(store.get("t9")?.lines[0]?.detail).not.toContain("abcdefgh");
    expect(store.summaries()).toEqual([{ key: "t9", botId: "b1", ending: "checked" }]);
  });
});

describe("outside actions", () => {
  it("knows which calls change something outside", () => {
    expect(outsideTool("gmail_send_email", { to: "a@example.com" })?.target).toBe("a@example.com");
    expect(outsideTool("createEvent", {})).not.toBeNull();
    expect(outsideTool("list_events", {})).toBeNull();
    expect(outsideCommand("git push origin work")?.kind).toBe("command");
    expect(outsideCommand("curl https://example.com/a")).toBeNull();
    expect(outsideCommand("curl -X POST https://api.example.com/orders -d '{}'")?.target).toBe(
      "api.example.com",
    );
    expect(
      outsideClick("payments", { type: "click", label: "Pay now", url: "https://shop.example/x" }),
    ).not.toBeNull();
    expect(
      outsideClick("browser_interaction", { type: "click", label: "Next", url: "https://a.b/" }),
    ).toBeNull();
  });

  it("takes a time-out as unknown, not as a failure", () => {
    expect(outcomeOf(false, "Request timed out after 30 s")).toBe("unknown");
    expect(outcomeOf(false, "The API did not answer within 30 s.")).toBe("unknown");
    expect(outcomeOf(false, "Composio did not answer within 45 s.")).toBe("unknown");
    expect(outcomeOf(false, "The owner did not allow this")).toBe("failed");
    expect(outcomeOf(true, "ok")).toBe("done");
  });

  it("finds a repeat only where it could happen twice", () => {
    const first = store.begin(outside("t1"));
    // The turn broke off: the same call in the next turn is a repeat.
    expect(store.repeatOf("t2", { botId: "b1", job: "job" }, "p1")?.id).toBe(first);
    store.end(first, "done");
    expect(store.repeatOf("t2", { botId: "b1", job: "job" }, "p1")?.id).toBe(first);
    // Another instruction, another content: no repeat.
    expect(store.repeatOf("t2", { botId: "b1", job: "other job" }, "p1")).toBeNull();
    expect(store.repeatOf("t2", { botId: "b1", job: "job" }, "p2")).toBeNull();
    // The turn ended in order: the owner may ask for it once more.
    store.endTurn("t1", true);
    expect(store.repeatOf("t2", { botId: "b1", job: "job" }, "p1")).toBeNull();
  });
});

it("knows work that goes on after a break as the same work", () => {
  const task = "Send the offer to Mara.\nThen note it.";
  expect(taskOfNote(afterBreakNote(task))).toBe(task);
  expect(taskOfNote(afterBreakNote(afterOutsideNote(task, ["Send"])))).toBe(task);
});

describe("the ledger", () => {
  it("takes two calls to one web address for two different things", () => {
    const team = {
      turnOf: () => ({ turnId: "t9", job: "j" }),
      colleaguesOf: () => [{ id: "b1", name: "Asha" }],
    };
    const post = (name: string) => {
      const args = { path: "/v1/invoices", body: { title: name } };
      return { args, call: outsideTool("send Shop POST /v1/invoices", args) as OutsideCall };
    };
    const first = post("one");
    store.end(store.begin({ botId: "b1", turnId: "t1", job: "x", ...first.call }), "done");
    const second = post("two");
    expect(new OutsideLedger(store, team).refusal("b2", second.call, second.args)).toBeNull();
  });
  const call = (to: string) => outsideTool("send_message", { to }) as OutsideCall;
  it("does not let a yes for one receiver carry a call to another", () => {
    const ledger = new OutsideLedger(store, {
      turnOf: () => ({ turnId: "t1", job: "j" }),
      yesOf: () => ({ title: "Remind a@example.com", details: "", amount: null }),
    });
    expect(ledger.refusal("b1", call("a@example.com"), { to: "a@example.com" })).toBeNull();
    expect(ledger.refusal("b1", call("b@example.com"), { to: "b@example.com" })).toContain(
      "b@example.com",
    );
  });

  it("keeps messages of a run that comes too late for the owner, and lets the rest go on", () => {
    const ledger = new OutsideLedger(store, {
      turnOf: () => ({ turnId: "t1", job: "j", automatic: true }),
      holds: () => "late",
    });
    expect(ledger.refusal("b1", call("a@example.com"))).toContain("Not sent");
    const row = outsideTool("sheets_append_rows", { rows: [1] }) as OutsideCall;
    expect(ledger.refusal("b1", row)).toBeNull();
  });

  it("takes the next run of a schedule as new work, not as a repeat", () => {
    const job = { botId: "b1", job: "daily", automatic: true };
    const print = call("a@example.com").print;
    store.end(
      store.begin({ botId: "b1", turnId: "mon", job: "daily", ...call("a@example.com") }),
      "done",
    );
    store.endTurn("mon", false, job);
    const hour = 3_600_000;
    expect(store.repeatOf("again", job, print, Date.now() + hour)?.turnId).toBe("mon");
    expect(store.repeatOf("tue", job, print, Date.now() + 24 * hour)).toBeNull();
    // The owner's own job has no such end: it waits for an answer.
    const own = { ...job, automatic: false };
    expect(store.repeatOf("tue", own, print, Date.now() + 24 * hour)?.turnId).toBe("mon");
  });

  it("stops at every point of a broken job without doing a step twice", async () => {
    let turnId = "t1";
    const ledger = new OutsideLedger(store, { turnOf: () => ({ turnId, job: "j" }) });
    const sent: string[] = [];
    const steps = ["a@example.com", "b@example.com", "c@example.com"];
    /** One try of the job; the app closes before, or right after, the given step. */
    const attempt = async (stop: number, late: boolean) => {
      for (const [index, to] of steps.entries()) {
        if (index === stop && !late) return;
        if (!ledger.refusal("b1", call(to))) {
          const work = async () => {
            sent.push(to);
            if (index === stop) throw new Error("connection lost");
            return { ok: true };
          };
          await ledger
            .run("b1", call(to), work, () => ({ success: true, text: "" }))
            .catch(() => {});
        }
        if (index === stop) return;
      }
    };
    for (let round = 0; round < steps.length * 2; round += 1) {
      turnId = `t${round + 1}`;
      await attempt(Math.floor(round / 2), round % 2 === 1);
      ledger.endTurn(turnId, false, { botId: "b1", job: "j" });
    }
    turnId = "last";
    await attempt(99, false);
    expect(sent).toEqual(steps);
  });
});

describe("what a yes covers", () => {
  const shown = coverOf({ to: "a@example.com", amount: 100, currency: "eur", note: "x" });
  it("names what changed", () => {
    expect(shown).toMatchObject({ receivers: ["a@example.com"], amount: "100", currency: "EUR" });
    expect(
      coverChanges(
        shown,
        coverOf({ note: "x", currency: "eur", amount: 100, to: "a@example.com" }),
      ),
    ).toEqual([]);
    expect(
      coverChanges(
        shown,
        coverOf({ to: "b@example.com", amount: 900, currency: "eur", note: "x" }),
      ),
    ).toEqual(["Receiver: a@example.com → b@example.com", "Amount: 100 EUR → 900 EUR"]);
    expect(
      coverChanges(
        shown,
        coverOf({ to: "a@example.com", amount: 100, currency: "eur", note: "y" }),
      ),
    ).toEqual(["The content is not the one that was shown."]);
  });

  it("sees a call that goes to someone the question did not name", () => {
    const yes = { title: "Send the reminder to a@example.com", details: "", amount: "€1,250.50" };
    expect(outsideTheYes(yes, coverOf({ to: "A@example.com", amount: "1250.50" }))).toBeNull();
    expect(outsideTheYes(yes, coverOf({ to: "b@example.com" }))).toBe("b@example.com");
    expect(outsideTheYes(yes, coverOf({ amount: 2000 }))).toBe("2000");
    expect(
      outsideTheYes({ ...yes, title: "Send the reminder" }, coverOf({ to: "b@x.co" })),
    ).toBeNull();
  });
});
