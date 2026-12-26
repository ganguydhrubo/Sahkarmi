import { describe, expect, it } from "vitest";
import { type PageLook, type PageWait, waitMinutes, waitOnPage } from "./page-wait";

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
