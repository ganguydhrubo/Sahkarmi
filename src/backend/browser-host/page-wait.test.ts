import { describe, expect, it } from "vitest";
import {
  BUSY_SOURCE,
  minutesIn,
  ownerLimitOver,
  type PageLook,
  type PageWait,
  WaitPieces,
  waitMinutes,
  waitOnPage,
} from "./page-wait";

const calm: PageLook = {
  text: false,
  gone: false,
  element: false,
  badElement: false,
  busy: false,
};

/** A page whose looks are asked for by the second; time passes only through `pause`. */
function page(at: (second: number) => Partial<PageLook>, more: { files?: number } = {}) {
  let now = 0;
  const state = { stopAt: Number.POSITIVE_INFINITY, looks: 0 };
  const eyes = {
    look: async () => {
      state.looks += 1;
      return { ...calm, ...at(now / 1_000) };
    },
    loading: () => false,
    open: () => true,
    downloads: () => {
      const ready = more.files !== undefined && now >= more.files * 1_000;
      return { running: more.files !== undefined && !ready ? 1 : 0, files: ready ? ["a.png"] : [] };
    },
    stopped: () => now >= state.stopAt,
    pause: async (ms: number) => {
      now += ms;
    },
    now: () => now,
  };
  const run = (wait: PageWait, seconds: number) => waitOnPage(wait, seconds * 1_000, eyes);
  return { run, state };
}

describe("waiting for a result on a page (3r)", () => {
  it.each([20, 90, 300])("a result after %i seconds is waited for", async (after) => {
    const { run } = page((second) => ({ element: second >= after, busy: second < after }));
    expect(await run({ element: "img.result" }, 600)).toMatchObject({
      done: true,
      waitedSeconds: after,
    });
  });

  it("one that never comes is not done, and says whether the page is still at work", async () => {
    const busy = await page(() => ({ busy: true })).run({ text: "Ready" }, 60);
    expect(busy).toMatchObject({ done: false, busy: true, waitedSeconds: 60 });
    const idle = await page(() => ({})).run({ text: "Ready" }, 60);
    expect(idle).toMatchObject({ done: false, busy: false });
  });

  it("says so when it was there, or not there, from the start (C5)", async () => {
    const old = await page(() => ({ text: true })).run({ text: "Download" }, 60);
    expect(old.seen).toContain("It was so when the wait began");
    const never = await page(() => ({ gone: true })).run({ gone: "Creating" }, 60);
    expect(never.seen).toContain('"Creating" is not on the page. It was so');
    const fresh = await page((second) => ({ text: second > 3 })).run({ text: "Download" }, 60);
    expect(fresh).toMatchObject({ done: true, seen: 'The page shows "Download".' });
  });

  it("a bar with a number is at work only while the number changes (C7)", () => {
    const attributes: Record<string, string> = { "aria-valuenow": "35" };
    const bar = {
      getBoundingClientRect: () => ({ width: 90, height: 9 }),
      getAttribute: (name: string) => attributes[name] ?? null,
    };
    let now = 0;
    const look = new Function(
      "globalThis",
      "document",
      "getComputedStyle",
      "Date",
      `return ${BUSY_SOURCE}`,
    );
    const world = {};
    const document = {
      querySelectorAll: (css: string) => (css.includes("progressbar") ? [bar] : []),
    };
    const busy = (at: number) => {
      now = at;
      return look(world, document, () => ({}), { now: () => now });
    };
    expect(busy(0)).toBe(true);
    expect(busy(59_000)).toBe(true);
    expect(busy(61_000)).toBe(false);
    attributes["aria-valuenow"] = "36";
    expect(busy(62_000)).toBe(true);
    delete attributes["aria-valuenow"];
    expect(busy(500_000)).toBe(true);
  });

  it("the end of a 45 s piece is not the end of the wait (C2)", async () => {
    const piece = JSON.stringify(await page(() => ({})).run({ text: "Ready" }, 45));
    const pieces = new WaitPieces();
    const args = { tabId: "tab-1", text: "Ready", minutes: 2 };
    const told = (at: number, answer = piece) => pieces.tell("maya", args, 2, answer, at * 1_000);
    expect(told(1_000)).toContain("0.8 of 2 minutes have passed. The wait is not over");
    expect(told(1_050)).toContain("1.6 of 2 minutes");
    // The two minutes are over: the answer stands, and the next wait begins anew.
    expect(told(1_100)).toBeNull();
    expect(told(1_150)).toContain("0.8 of 2 minutes");
    expect(told(1_160, JSON.stringify({ done: true, seen: "there" }))).toBeNull();
    const stopped = { done: false, seen: "The owner stopped the wait.", busy: false };
    expect(told(1_170, JSON.stringify(stopped))).toBeNull();
    expect(told(1_180, "Error: no such tab")).toBeNull();
  });

  it("the owner's limit is over only when the whole wait ran out (fault 40)", () => {
    const over = JSON.stringify({ done: false, limit: true, busy: true });
    expect(ownerLimitOver({ ownerLimit: true }, over)).toBe(true);
    expect(ownerLimitOver({}, over)).toBe(false);
    expect(ownerLimitOver({ ownerLimit: true }, JSON.stringify({ done: true }))).toBe(false);
    expect(ownerLimitOver({ ownerLimit: true }, "Error: no such tab")).toBe(false);
    // Not marked by the AI: the owner's own words tell (Claude and Gemini, seen in rc11).
    const said = "Create it. Give it 2 minutes at most.";
    expect(ownerLimitOver({ minutes: 2 }, over, said)).toBe(true);
    expect(ownerLimitOver({ minutes: 1 }, over, said)).toBe(false);
    expect(ownerLimitOver({ minutes: 2 }, over, "Create 2 pictures")).toBe(false);
    const named = ["2 min", "two minutes", "২ মিনিট", "२ मिनट", "٢ دقائق", "2 分", "2분", "2 мин."];
    for (const time of named) expect(minutesIn(`${time} max`)).toEqual([2]);
    expect(minutesIn("১৫ মিনিট or 30 seconds, 9 mines")).toEqual([15]);
    // One short piece of a longer wait is not the end of it.
    const piece = JSON.stringify({ done: false, limit: true, waitedSeconds: 45 });
    const told = new WaitPieces().tell("maya", { tabId: "tab-1" }, 2, piece, 1_000_000);
    expect(told && ownerLimitOver({ ownerLimit: true }, told)).toBe(false);
  });

  it("Stop ends it at once", async () => {
    const { run, state } = page(() => ({ busy: true }));
    state.stopAt = 5_000;
    expect(await run({ text: "Ready" }, 600)).toMatchObject({ done: false, waitedSeconds: 5 });
  });

  it("with nothing named it waits for the busy mark to go, not for one calm moment", async () => {
    const { run } = page((second) => ({ busy: second < 10 || second === 12 }));
    const answer = await run({}, 60);
    expect(answer.done).toBe(true);
    expect(answer.waitedSeconds).toBeGreaterThanOrEqual(16);
  });

  it("a download is done when its file is", async () => {
    expect(await page(() => ({}), { files: 7 }).run({ download: true }, 60)).toMatchObject({
      done: true,
      files: ["a.png"],
      waitedSeconds: 7,
    });
  });

  it("the limit stays between a moment and 15 minutes", () => {
    expect([waitMinutes(undefined), waitMinutes(90), waitMinutes(-1)]).toEqual([5, 15, 0.05]);
  });
});
