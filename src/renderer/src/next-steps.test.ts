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
  requestKey,
  SILENCE_MS,
} from "./next-steps";

const NOW = Date.UTC(2026, 11, 19, 10);
const DAY = 86_400_000;

function signals(extra: Partial<NextStepSignals> = {}): NextStepSignals {
  return {
    now: NOW,
    requests: [],
    teamRuns: 0,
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
    // Twice is not yet a habit; a week old does not count.
    expect(
      chooseOffer(
        signals({ requests: [sent(same, NOW - 9 * DAY), sent(same, NOW - DAY), sent(same, NOW)] }),
        emptyMemory(),
      ),
    ).toBeNull();
    expect(chooseOffer(signals({ teamRuns: 2 }), emptyMemory())).toBe("workflow-team");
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
