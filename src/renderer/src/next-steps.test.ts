import { describe, expect, it } from "vitest";
import {
  chooseOffer,
  emptyMemory,
  MAX_A_DAY,
  mayOfferUsual,
  type NextStepSignals,
  noteAnswer,
  noteShown,
  noteUsualAnswer,
  SILENCE_MS,
} from "./next-steps";
import { requestKey } from "./request-key";

const NOW = Date.UTC(2026, 11, 19, 10);
const DAY = 86_400_000;

function signals(extra: Partial<NextStepSignals> = {}): NextStepSignals {
  return {
    now: NOW,
    requests: [],
    teamRuns: 0,
    teamJustRan: false,
    working: 0,
    attachments: [],
    waitingResults: 0,
    boardOpened: false,
    officeOpened: false,
    longTaskAway: false,
    phonePaired: false,
    live: false,
    typing: false,
    approvalWaiting: false,
    errorShown: false,
    taskId: null,
    ...extra,
  };
}

const sent = (text: string, at: number) => ({ ...requestKey(text), at });

describe("next-step offers", () => {
  it("offers nothing without a real signal", () => {
    expect(chooseOffer(signals(), emptyMemory())).toBeNull();
  });

  it("fires each rule on its own signal", () => {
    const same = "Send me the daily sales report from the shop";
    expect(
      chooseOffer(
        signals({ requests: [sent(same, NOW - 3 * DAY), sent(same, NOW - DAY), sent(same, NOW)] }),
        emptyMemory(),
      ),
    ).toBe("schedule-repeat");
    // It already runs by a schedule: not offered again (27 Dec).
    expect(
      chooseOffer(
        signals({
          requests: [sent(same, NOW - 3 * DAY), sent(same, NOW - DAY), sent(same, NOW)],
          scheduled: [requestKey(same).key],
        }),
        emptyMemory(),
      ),
    ).toBeNull();
    // Twice is not yet a habit; a week old does not count.
    expect(
      chooseOffer(
        signals({ requests: [sent(same, NOW - 9 * DAY), sent(same, NOW - DAY), sent(same, NOW)] }),
        emptyMemory(),
      ),
    ).toBeNull();
    expect(chooseOffer(signals({ teamRuns: 2, teamJustRan: true }), emptyMemory())).toBe(
      "workflow-team",
    );
    // The line speaks of "this task": after one coworker's own work it would be untrue.
    expect(chooseOffer(signals({ teamRuns: 2 }), emptyMemory())).toBeNull();
    expect(chooseOffer(signals({ working: 3 }), emptyMemory())).toBe("office-busy");
    expect(chooseOffer(signals({ working: 3, officeOpened: true }), emptyMemory())).toBeNull();
    expect(
      chooseOffer(
        signals({
          attachments: [
            { name: "Prices.xlsx", at: NOW - DAY },
            { name: "prices.xlsx", at: NOW },
          ],
        }),
        emptyMemory(),
      ),
    ).toBe("library-file");
    expect(chooseOffer(signals({ waitingResults: 3 }), emptyMemory())).toBe("board-results");
    expect(
      chooseOffer(signals({ waitingResults: 3, boardOpened: true }), emptyMemory()),
    ).toBeNull();
    expect(chooseOffer(signals({ longTaskAway: true }), emptyMemory())).toBe("phone-away");
    expect(
      chooseOffer(signals({ longTaskAway: true, phonePaired: true }), emptyMemory()),
    ).toBeNull();
    const long =
      "Always check every invoice total against the purchase order before you write anything";
    expect(
      chooseOffer(signals({ requests: [sent(long, NOW - DAY), sent(long, NOW)] }), emptyMemory()),
    ).toBe("skill-repeat");
  });

  it("stays quiet during Live, typing, an approval or an error", () => {
    for (const quiet of ["live", "typing", "approvalWaiting", "errorShown"] as const) {
      expect(chooseOffer(signals({ working: 3, [quiet]: true }), emptyMemory())).toBeNull();
    }
  });

  it("shows at most one per task and three a day", () => {
    let memory = noteShown(emptyMemory(), "t1", NOW);
    expect(chooseOffer(signals({ working: 3, taskId: "t1" }), memory)).toBeNull();
    for (let index = 1; index < MAX_A_DAY; index += 1) memory = noteShown(memory, null, NOW);
    expect(chooseOffer(signals({ working: 3 }), memory)).toBeNull();
    // A new day starts the count again.
    expect(chooseOffer(signals({ working: 3, now: NOW + DAY }), memory)).toBe("office-busy");
  });

  it("silences an offer for 14 days after Not now, for good after the second, and after Yes", () => {
    let memory = noteAnswer(emptyMemory(), "office-busy", "not-now", NOW);
    expect(chooseOffer(signals({ working: 3, now: NOW + DAY }), memory)).toBeNull();
    expect(chooseOffer(signals({ working: 3, now: NOW + SILENCE_MS + 1 }), memory)).toBe(
      "office-busy",
    );
    memory = noteAnswer(memory, "office-busy", "not-now", NOW + SILENCE_MS + 1);
    expect(chooseOffer(signals({ working: 3, now: NOW + 100 * DAY }), memory)).toBeNull();
    const taken = noteAnswer(emptyMemory(), "board-results", "accepted", NOW);
    expect(chooseOffer(signals({ waitingResults: 5, now: NOW + 100 * DAY }), taken)).toBeNull();
  });

  it("silences the usual next job for 30 days after two closes, and a yes starts the count again", () => {
    let memory = noteUsualAnswer(emptyMemory(), "sheet", "not-now", NOW);
    expect(mayOfferUsual(signals(), memory, "sheet")).toBe(true);
    memory = noteUsualAnswer(memory, "sheet", "accepted", NOW);
    memory = noteUsualAnswer(memory, "sheet", "not-now", NOW);
    expect(mayOfferUsual(signals(), memory, "sheet")).toBe(true);
    memory = noteUsualAnswer(memory, "sheet", "not-now", NOW);
    expect(mayOfferUsual(signals(), memory, "sheet")).toBe(false);
    expect(mayOfferUsual(signals(), memory, "other")).toBe(true);
    expect(mayOfferUsual(signals({ now: NOW + 31 * 86_400_000 }), memory, "sheet")).toBe(true);
    expect(mayOfferUsual(signals({ typing: true }), memory, "other")).toBe(false);
  });

  it("keeps only the first words of a request, never the request", () => {
    expect(requestKey("Send me the daily sales report from the shop, please!")).toEqual({
      key: "send me the daily sales",
      long: false,
    });
  });
});

describe("the offers of 0.43 (A19 point 7)", () => {
  const only = (extra: Partial<NextStepSignals>) => chooseOffer(signals(extra), emptyMemory());
  const days = (count: number) => Array.from({ length: count }, (_, i) => NOW - i * DAY);
  const files = (...names: string[]) => names.map((name) => ({ name, at: NOW }));
  const typed = (count: number, extra = {}) =>
    Array.from({ length: count }, (_, i) => ({ key: `job ${i}`, long: true, at: NOW, ...extra }));

  it("each comes at its own moment", () => {
    expect(only({ chatLength: 150 })).toBe("chat-long");
    expect(only({ switched: days(2), coworkers: 3 })).toBe("team-ai");
    expect(only({ refused: days(3) })).toBe("rule-guard");
    expect(only({ attachments: files("a.pdf", "b.pdf", "c.xlsx") })).toBe("money-leaks");
    expect(only({ requests: typed(1, { big: true }) })).toBe("goal-big");
    expect(only({ attachments: files("a.xlsx", "b.csv") })).toBe("dashboard");
    expect(only({ requests: typed(3, { long: false, mail: true }) })).toBe("mail-connect");
    expect(only({ requests: typed(6) })).toBe("dive-voice");
    expect(only({ finished: 10 })).toBe("checkin");
  });

  it("not one step earlier, not when it was opened, not when it is switched off", () => {
    expect(only({ chatLength: 149, refused: days(2), switched: days(1), finished: 9 })).toBeNull();
    // Three refusals, but one is older than a week.
    expect(only({ refused: [NOW, NOW - DAY, NOW - 9 * DAY] })).toBeNull();
    expect(only({ refused: days(3), opened: { routines: NOW } })).toBeNull();
    expect(chooseOffer(signals({ refused: days(3) }), emptyMemory(), () => false)).toBeNull();
  });

  it("the rare ones wait for their turn: one at a time, each answered once", () => {
    const seen: string[] = [];
    let memory = emptyMemory();
    const much = signals({ finished: 60, coworkers: 4 });
    for (let id = chooseOffer(much, memory); id; id = chooseOffer(much, memory)) {
      seen.push(id);
      memory = noteAnswer(memory, id, "accepted", NOW);
    }
    expect(seen).toEqual(["checkin", "share-coworker", "value-page", "performance"]);
  });

  it("knows a request about mail in any language, and keeps no words of it", () => {
    for (const text of ["Write an email", "ই-মেইল পাঠাও", "メールを書いて", "to anna@example.com"]) {
      expect(requestKey(text).mail, text).toBe(true);
    }
    expect(requestKey("Make a price list").mail).toBeUndefined();
  });
});
