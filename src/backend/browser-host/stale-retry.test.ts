// @vitest-environment node

import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({
  app: { getPath: () => "", on: () => undefined },
  session: {},
  WebContentsView: class {},
  BrowserWindow: class {},
}));

import { BrowserControlTracker, runBrowserTool } from "../browser-host";
import { DONE_AGAIN_NOTICE, NOT_DONE_NOTICE } from "./stale-retry";

type Target = Parameters<typeof runBrowserTool>[0];
type Control = [tag: string, name: string];

/** A page that refuses references of an older reading, as both real browsers do. */
class ChangingPage {
  readonly activeTabId = "tab";
  revision = 0;
  url = "https://a.test/list";
  controls: Control[] = [];
  acts: unknown[] = [];
  /** Runs before each action: the site redraws itself. */
  beforeAct: (() => void) | null = null;

  listTabs() {
    return [{ id: "tab", url: this.url, ownerThreadId: "t", ownerBotId: null }];
  }

  redraw(controls: Control[]) {
    this.controls = controls;
    this.revision += 1;
  }

  async snapshot() {
    this.revision += 1;
    return {
      tabId: "tab",
      revision: this.revision,
      title: "",
      url: this.url,
      text: "",
      elements: this.controls.map(([tag, name], i) => ({
        ref: `${this.revision}:${i}`,
        tag,
        role: null,
        name,
        disabled: false,
      })),
    };
  }

  async act(tabId: string, revision: number, action: { type: string; ref?: string }) {
    this.beforeAct?.();
    if (revision !== this.revision) {
      throw new Error("Stale browser references. Take a fresh snapshot before acting.");
    }
    const at = Number(action.ref?.split(":")[1]);
    this.acts.push([action.type, this.controls[at]?.[1] ?? null]);
    return { tabId, revision, title: "", url: this.url, navigated: false, refs: "valid" };
  }
}

async function call(page: ChangingPage, tool: string, args: Record<string, unknown> = {}) {
  const result = (await runBrowserTool(page as unknown as Target, new BrowserControlTracker(), {
    threadId: "t",
    turnId: "u",
    callId: "c",
    tool,
    arguments: { tabId: "tab", ...args },
  } as Parameters<typeof runBrowserTool>[2])) as {
    success: boolean;
    contentItems: Array<{ text: string }>;
  };
  const text = result.contentItems[0]?.text ?? "";
  return { ok: result.success, text, json: result.success ? JSON.parse(text) : null };
}

const click = (ref: string) => ({
  revision: Number(ref.split(":")[0]),
  action: { type: "click", ref },
});

describe("a page that changed since it was read (C0c point 1)", () => {
  it("reads it again and uses the same control, with no error", async () => {
    const page = new ChangingPage();
    page.controls = [
      ["a", "Home"],
      ["button", "Save"],
      ["a", "Help"],
    ];
    await call(page, "snapshot");
    page.redraw([
      ["a", "News"],
      ["a", "Home"],
      ["button", "Save"],
      ["a", "Help"],
    ]);
    const result = await call(page, "act", click("1:1"));
    expect(result.ok).toBe(true);
    expect(result.json.notice).toContain(DONE_AGAIN_NOTICE);
    expect(page.acts).toEqual([["click", "Save"]]);
  });

  it("does nothing when a button now stands beside something else", async () => {
    const page = new ChangingPage();
    page.controls = [
      ["a", "Invoice 1"],
      ["button", "Delete"],
      ["a", "Help"],
    ];
    await call(page, "snapshot");
    page.redraw([
      ["a", "Invoice 2"],
      ["button", "Delete"],
      ["a", "Help"],
    ]);
    const result = await call(page, "act", click("1:1"));
    expect(result.ok).toBe(true);
    expect(result.json.notice).toBe(NOT_DONE_NOTICE);
    expect(result.json.elements).toHaveLength(3);
    expect(page.acts).toEqual([]);
  });

  it.each<[string, Control[], Control[]]>([
    [
      "the control is there twice",
      [["a", "Open"]],
      [
        ["a", "Open"],
        ["a", "Open"],
      ],
    ],
    [
      "it was there twice before",
      [
        ["a", "Open"],
        ["a", "Open"],
      ],
      [["a", "Open"]],
    ],
    ["the control is gone", [["a", "Open"]], [["a", "Close"]]],
    ["the control has no name", [["input", ""]], [["input", ""]]],
  ])("does nothing when %s", async (_why, before, after) => {
    const page = new ChangingPage();
    page.controls = before;
    await call(page, "snapshot");
    page.redraw(after);
    const result = await call(page, "act", click("1:0"));
    expect(result.json.notice).toBe(NOT_DONE_NOTICE);
    expect(page.acts).toEqual([]);
  });

  it("does nothing on another address, and nothing for a key press", async () => {
    const page = new ChangingPage();
    page.controls = [["a", "Open"]];
    await call(page, "snapshot");
    page.url = "https://a.test/other";
    page.redraw([["a", "Open"]]);
    expect((await call(page, "act", click("1:0"))).json.notice).toBe(NOT_DONE_NOTICE);
    const key = await call(page, "act", { revision: 1, action: { type: "key", key: "Enter" } });
    expect(key.json.notice).toBe(NOT_DONE_NOTICE);
    expect(page.acts).toEqual([]);
  });

  it("tries once more only, then gives the page as it is", async () => {
    const page = new ChangingPage();
    page.controls = [["a", "Open"]];
    await call(page, "snapshot");
    page.beforeAct = () => page.redraw([["a", "Open"]]);
    const result = await call(page, "act", click("1:0"));
    expect(result.ok).toBe(true);
    expect(result.json.notice).toBe(NOT_DONE_NOTICE);
    expect(page.acts).toEqual([]);
  });

  it("still reports every other error", async () => {
    const page = new ChangingPage();
    page.controls = [["a", "Open"]];
    await call(page, "snapshot");
    page.beforeAct = () => {
      throw new Error("Browser action timed out.");
    };
    const result = await call(page, "act", click("1:0"));
    expect(result).toMatchObject({ ok: false, text: "Error: Browser action timed out." });
  });

  it("shows no stale error in twenty tasks on a page that keeps changing", async () => {
    const page = new ChangingPage();
    let errors = 0;
    for (let task = 0; task < 20; task += 1) {
      page.controls = [
        ["a", "Open report"],
        ["input", "Amount"],
      ];
      const seen = (await call(page, "snapshot")).json;
      page.redraw([
        ["a", `Offer ${task}`],
        ["a", "Open report"],
        ["input", "Amount"],
      ]);
      if (!(await call(page, "act", click(`${seen.revision}:0`))).ok) errors += 1;
    }
    expect(errors).toBe(0);
    expect(page.acts).toHaveLength(20);
  });
});
