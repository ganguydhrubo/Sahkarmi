// @vitest-environment node
// The extension's relay (resources/chrome-extension/relay.js) against a fake Chrome.
import { describe, expect, it } from "vitest";
// @ts-expect-error The extension is plain JavaScript without type declarations.
import { createRelay, safeUrl, tabIdOf } from "../../resources/chrome-extension/relay.js";

interface FakeTab {
  id: number;
  windowId: number;
  url: string;
  title: string;
  openerTabId?: number;
}

function fakeChrome() {
  const tabs = new Map<number, FakeTab>();
  const windows = new Map<number, { id: number; state: string; width: number; height: number }>();
  const attached = new Set<number>();
  const calls: string[] = [];
  let nextTab = 100;
  let nextWindow = 10;
  // The owner's own window and tab, which the relay must never touch.
  windows.set(1, { id: 1, state: "normal", width: 1200, height: 800 });
  tabs.set(1, { id: 1, windowId: 1, url: "https://mail.example/inbox", title: "Inbox" });
  const chrome = {
    windows: {
      get: async (id: number) => {
        const win = windows.get(id);
        if (!win) throw new Error("No window");
        return { ...win, left: 0, top: 0 };
      },
      create: async ({ url }: { url: string }) => {
        const id = nextWindow++;
        windows.set(id, { id, state: "normal", width: 1000, height: 700 });
        const tab = { id: nextTab++, windowId: id, url, title: "" };
        tabs.set(tab.id, tab);
        calls.push(`windows.create ${url}`);
        return { id, tabs: [tab] };
      },
      update: async (id: number, update: Record<string, unknown>) => {
        calls.push(`windows.update ${id} ${JSON.stringify(update)}`);
      },
    },
    tabs: {
      get: async (id: number) => {
        const tab = tabs.get(id);
        if (!tab) throw new Error("No tab");
        return tab;
      },
      create: async ({ windowId, url }: { windowId: number; url: string }) => {
        if (!windows.has(windowId)) throw new Error("No window");
        const tab = { id: nextTab++, windowId, url, title: "" };
        tabs.set(tab.id, tab);
        calls.push(`tabs.create ${url}`);
        return tab;
      },
      remove: async (id: number) => {
        tabs.delete(id);
        calls.push(`tabs.remove ${id}`);
      },
      update: async (id: number) => {
        calls.push(`tabs.update ${id}`);
      },
      query: async ({ windowId }: { windowId: number }) =>
        [...tabs.values()].filter((tab) => tab.windowId === windowId),
    },
    debugger: {
      attach: async ({ tabId }: { tabId: number }) => {
        attached.add(tabId);
        calls.push(`attach ${tabId}`);
      },
      detach: async ({ tabId }: { tabId: number }) => {
        attached.delete(tabId);
        calls.push(`detach ${tabId}`);
      },
      sendCommand: async ({ tabId }: { tabId: number }, method: string) => {
        if (!attached.has(tabId)) throw new Error("Debugger is not attached");
        calls.push(`send ${tabId} ${method}`);
        return { ok: true };
      },
    },
  };
  return { chrome, tabs, calls, attached };
}

function memoryStorage() {
  let data: Record<string, unknown> = {};
  return {
    get: async () => data,
    set: async (value: Record<string, unknown>) => {
      data = { ...data, ...value };
    },
  };
}

function setup() {
  const fake = fakeChrome();
  const sent: Array<Record<string, unknown>> = [];
  const relay = createRelay(
    fake.chrome,
    (message: Record<string, unknown>) => sent.push(message),
    memoryStorage(),
  );
  let id = 0;
  const command = async (
    method: string,
    params: Record<string, unknown> = {},
    sessionId?: string,
  ) => {
    const current = ++id;
    await relay.handleCommand({ id: current, method, params, sessionId });
    return sent.find((message) => message.id === current) as {
      result?: Record<string, unknown>;
      error?: string;
    };
  };
  return { ...fake, relay, sent, command };
}

describe("My Chrome relay", () => {
  it("opens coworker tabs in their own window and never lists the owner's tabs", async () => {
    const { command, calls } = setup();
    const first = await command("Target.createTarget", { url: "https://shop.example/" });
    const second = await command("Target.createTarget", { url: "https://bank.example/" });
    expect(first.result?.targetId).toMatch(/^tab-\d+$/);
    expect(calls[0]).toBe("windows.create https://shop.example/");
    expect(calls[1]).toBe("tabs.create https://bank.example/");
    const listed = await command("Target.getTargets");
    const ids = ((listed.result?.targetInfos ?? []) as Array<{ targetId: string }>).map(
      (t) => t.targetId,
    );
    expect(ids).toEqual([first.result?.targetId, second.result?.targetId]);
    expect(ids).not.toContain("tab-1");
  });

  it("refuses to attach to, close or drive the owner's own tab", async () => {
    const { command, calls } = setup();
    expect((await command("Target.attachToTarget", { targetId: "tab-1" })).error).toMatch(
      /not one of Sahkarmi's tabs/,
    );
    expect((await command("Target.closeTarget", { targetId: "tab-1" })).error).toBeTruthy();
    expect(
      (await command("Runtime.evaluate", { expression: "1" }, "session-1")).error,
    ).toBeTruthy();
    expect(calls).toEqual([]);
  });

  it("attaches, relays tab commands, and attaches again after the owner pressed Cancel", async () => {
    const { command, relay, calls } = setup();
    const created = await command("Target.createTarget", { url: "https://shop.example/" });
    const attached = await command("Target.attachToTarget", { targetId: created.result?.targetId });
    const sessionId = String(attached.result?.sessionId);
    expect((await command("Page.enable", {}, sessionId)).result).toEqual({ ok: true });
    const tabId = tabIdOf(sessionId);
    relay.onDebuggerDetach({ tabId });
    await (async () => {
      // the fake forgets the attachment as Chrome does
    })();
    expect((await command("Page.reload", {}, sessionId)).result).toEqual({ ok: true });
    expect(calls.filter((call) => call.startsWith("attach"))).toHaveLength(2);
  });

  it("lets go of tabs on Browser.close without closing them or the owner's Chrome", async () => {
    const { command, calls, tabs } = setup();
    const created = await command("Target.createTarget", { url: "https://shop.example/" });
    await command("Target.attachToTarget", { targetId: created.result?.targetId });
    await command("Browser.close");
    expect(calls.some((call) => call.startsWith("detach"))).toBe(true);
    expect(calls.some((call) => call.startsWith("tabs.remove"))).toBe(false);
    expect(tabs.size).toBe(2);
  });

  it("only ever resizes the Sahkarmi window", async () => {
    const { command, calls } = setup();
    const created = await command("Target.createTarget", { url: "https://shop.example/" });
    const found = await command("Browser.getWindowForTarget", {
      targetId: created.result?.targetId,
    });
    const windowId = found.result?.windowId;
    expect(
      (await command("Browser.setWindowBounds", { windowId: 1, bounds: { width: 10 } })).error,
    ).toMatch(/Not the Sahkarmi window/);
    await command("Browser.setWindowBounds", { windowId, bounds: { width: 900, height: 600 } });
    expect(calls).toContain(`windows.update ${windowId} {"width":900,"height":600}`);
  });

  it("reports pop-ups from coworker tabs, and ignores the owner's new tabs", async () => {
    const { command, relay, sent } = setup();
    const created = await command("Target.createTarget", { url: "https://shop.example/" });
    const opener = Number(tabIdOf(created.result?.targetId));
    await relay.onTabCreated({
      id: 500,
      windowId: 1,
      url: "https://pay.example/",
      title: "",
      openerTabId: opener,
    });
    await relay.onTabCreated({ id: 501, windowId: 1, url: "https://news.example/", title: "" });
    const announced = sent.filter((message) => message.method === "Target.targetCreated");
    expect(announced).toHaveLength(1);
    expect(announced[0]).toMatchObject({
      params: { targetInfo: { targetId: "tab-500", openerId: created.result?.targetId } },
    });
  });

  it("opens only web addresses", () => {
    expect(safeUrl("https://shop.example/")).toBe("https://shop.example/");
    expect(safeUrl("file:///C:/secret.txt")).toBe("about:blank");
    expect(safeUrl("chrome://settings")).toBe("about:blank");
    expect(safeUrl("javascript:alert(1)")).toBe("about:blank");
  });
});
