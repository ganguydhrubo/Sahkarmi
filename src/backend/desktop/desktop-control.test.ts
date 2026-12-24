import { describe, expect, it, vi } from "vitest";
import type { PermissionLevel } from "../../shared/ipc";
import type { DynamicToolCallParams } from "../protocol";
import {
  appNameOf,
  DESKTOP_APPROVAL_ACTION,
  DesktopControlService,
  formatUiTree,
  formatWindows,
} from "./desktop-control";
import type { DesktopHostLike } from "./desktop-host";

function fakeHost(replies: Record<string, Record<string, unknown>> = {}) {
  const requests: Record<string, unknown>[] = [];
  const host: DesktopHostLike = {
    request: vi.fn(async (body: Record<string, unknown>) => {
      requests.push(body);
      const reply = replies[String(body.op)];
      if (reply instanceof Error) throw reply;
      return { ok: true, ...(reply ?? {}) };
    }),
    dispose: vi.fn(async () => undefined),
  };
  return { host, requests };
}

function setup(options: {
  level?: PermissionLevel;
  allow?: boolean | (() => boolean);
  replies?: Record<string, Record<string, unknown>>;
  now?: () => number;
}) {
  const { host, requests } = fakeHost(options.replies);
  let level: PermissionLevel = options.level ?? "ask";
  const authorize = vi.fn(async (_input: { action: string; reason: string; category?: string }) => {
    const allow = typeof options.allow === "function" ? options.allow() : (options.allow ?? true);
    return { allowed: allow, reason: allow ? "Approved." : "The owner declined this action." };
  });
  const notify = vi.fn();
  const service = new DesktopControlService({
    host,
    level: () => level,
    authorize,
    notify,
    botName: (botId) => (botId === "asha" ? "Asha" : "Ravi"),
    now: options.now,
  });
  return {
    service,
    requests,
    authorize,
    notify,
    setLevel: (next: PermissionLevel) => {
      level = next;
    },
  };
}

function call(tool: string, args: unknown, botId = "asha"): DynamicToolCallParams {
  return {
    threadId: `thread-${botId}`,
    turnId: "turn",
    callId: "call",
    namespace: "sahkarmi_desktop",
    tool,
    arguments: args,
    botId,
  };
}

describe("the right window before typing (F11)", () => {
  const excel = { handle: "0x1", pid: 7, title: "Sales.xlsx - Excel", process: "EXCEL" };
  const mail = { handle: "0x2", pid: 9, title: "New message", process: "mail" };

  it("types nothing when another program came to the front, says which, and asks once", async () => {
    const replies: Record<string, Record<string, unknown>> = {
      focus_window: { window: excel },
      list_windows: { windows: [excel, mail], foreground: "0x1" },
    };
    const { service, requests } = setup({ level: "auto", replies });
    const typed = () => requests.filter((request) => request.op === "type").length;
    const type = () => service.handleDynamicTool(call("type", { text: "120" }), "claude");
    await service.handleDynamicTool(call("focus_window", { title: "Sales" }), "claude");
    expect((await type()).success).toBe(true);
    await service.handleDynamicTool(call("focus_window", { title: "Sales" }), "claude");
    replies.list_windows = { windows: [mail, excel], foreground: "0x2" };
    const refused = await type();
    expect(refused.success).toBe(false);
    expect(JSON.stringify(refused.contentItems)).toContain("New message");
    expect(typed()).toBe(1);
    expect((await type()).success).toBe(true);
    // A click may open another program on purpose: no question then.
    await service.handleDynamicTool(call("focus_window", { title: "Sales" }), "claude");
    await service.handleDynamicTool(call("click", { x: 1, y: 1 }), "claude");
    expect((await type()).success).toBe(true);
  });
});

describe("DesktopControlService permission gate", () => {
  it("asks once per coworker per session, then acts without asking", async () => {
    const { service, authorize, requests } = setup({ level: "ask" });
    const first = await service.handleDynamicTool(call("click", { x: 10, y: 20 }), "claude");
    expect(first.success).toBe(true);
    await service.handleDynamicTool(call("key", { keys: "ctrl+s" }), "claude");
    expect(authorize).toHaveBeenCalledTimes(1);
    expect(authorize.mock.calls[0]?.[0]).toMatchObject({
      action: DESKTOP_APPROVAL_ACTION,
      reason: "First step: Click at (10, 20).",
    });
    expect(requests.map((request) => request.op)).toEqual(["click", "key"]);
    // Another coworker needs its own approval.
    await service.handleDynamicTool(call("list_windows", {}, "ravi"), "codex");
    expect(authorize).toHaveBeenCalledTimes(2);
  });

  it.runIf(process.platform === "win32")(
    "asks under Commands every time a step opens the Run box, even after a desktop approval",
    async () => {
      let shellAllowed = false;
      const { service, authorize, requests } = setup({ level: "ask" });
      authorize.mockImplementation(async (input: { action: string; category?: string }) => {
        const allowed = input.category === "shell" ? shellAllowed : true;
        return { allowed, reason: allowed ? "Approved." : "The owner declined this action." };
      });
      await service.handleDynamicTool(call("click", { x: 1, y: 1 }), "claude");
      const refused = await service.handleDynamicTool(call("key", { keys: "win+r" }), "claude");
      expect(refused.success).toBe(false);
      expect(authorize.mock.calls.at(-1)?.[0]).toMatchObject({ category: "shell" });
      expect(requests.map((request) => request.op)).toEqual(["click"]);
      shellAllowed = true;
      const allowed = await service.handleDynamicTool(call("key", { keys: "win+r" }), "claude");
      expect(allowed.success).toBe(true);
      expect(requests.map((request) => request.op)).toEqual(["click", "key"]);
      // Ordinary shortcuts still need nothing more.
      const before = authorize.mock.calls.length;
      await service.handleDynamicTool(call("key", { keys: "ctrl+s" }), "claude");
      expect(authorize.mock.calls.length).toBe(before);
    },
  );

  it("does nothing when the owner declines, and asks again next time", async () => {
    const { service, authorize, requests } = setup({ allow: false });
    const result = await service.handleDynamicTool(call("type", { text: "hi" }), "codex");
    expect(result.success).toBe(false);
    expect(result.contentItems[0]).toMatchObject({ text: "The owner declined this action." });
    await service.handleDynamicTool(call("type", { text: "hi" }), "codex");
    expect(authorize).toHaveBeenCalledTimes(2);
    expect(requests).toEqual([]);
  });

  it("refuses everything when desktop control is denied, even after an approval", async () => {
    const { service, authorize, requests, setLevel } = setup({ level: "ask" });
    await service.handleDynamicTool(call("move", { x: 1, y: 1 }), "claude");
    setLevel("deny");
    const result = await service.handleDynamicTool(call("move", { x: 1, y: 1 }), "claude");
    expect(result.success).toBe(false);
    expect(result.contentItems[0]).toMatchObject({ text: expect.stringContaining("turned off") });
    expect(authorize).toHaveBeenCalledTimes(1);
    expect(requests).toHaveLength(1);
  });

  it("forgets an approval when the owner changes the level", async () => {
    const { service, authorize, setLevel } = setup({ level: "ask" });
    await service.handleDynamicTool(call("move", { x: 1, y: 1 }), "claude");
    expect(service.isApproved("asha")).toBe(true);
    setLevel("auto");
    await service.handleDynamicTool(call("move", { x: 1, y: 1 }), "claude");
    setLevel("ask");
    await service.handleDynamicTool(call("move", { x: 1, y: 1 }), "claude");
    expect(authorize).toHaveBeenCalledTimes(3);
  });

  it("checks arguments before asking the owner", async () => {
    const { service, authorize } = setup({});
    const result = await service.handleDynamicTool(call("key", { keys: "ctrl+banana" }), "claude");
    expect(result.success).toBe(false);
    expect(authorize).not.toHaveBeenCalled();
  });

  it("needs a coworker behind the chat", async () => {
    const { service, authorize } = setup({});
    const result = await service.handleDynamicTool(
      { ...call("move", { x: 1, y: 1 }), botId: undefined },
      "claude",
    );
    expect(result.success).toBe(false);
    expect(authorize).not.toHaveBeenCalled();
  });
});

describe("DesktopControlService while acting", () => {
  it("tells the chat that the coworker is using the desktop, not on every step", async () => {
    let now = 1_000;
    const { service, notify } = setup({ now: () => now });
    await service.handleDynamicTool(call("move", { x: 1, y: 1 }), "claude");
    now += 10_000;
    await service.handleDynamicTool(call("move", { x: 1, y: 1 }), "claude");
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify.mock.calls[0]?.[1]).toContain("Asha is using your desktop");
    now += 31 * 60_000;
    await service.handleDynamicTool(call("move", { x: 1, y: 1 }), "claude");
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it("does not repeat the line during one long task or its follow-up turns", async () => {
    let now = 1_000;
    const { service, notify } = setup({ now: () => now });
    await service.handleDynamicTool(call("move", { x: 1, y: 1 }), "claude");
    // A slow upload, then the follow-up turns that check the screen after the reply.
    for (const gap of [4 * 60_000, 10 * 60_000, 25 * 60_000]) {
      now += gap;
      await service.handleDynamicTool(
        { ...call("move", { x: 1, y: 1 }), turnId: `turn-${gap}` },
        "claude",
      );
    }
    expect(notify).toHaveBeenCalledTimes(1);
    // A different chat of the same coworker gets its own line.
    now += 1_000;
    await service.handleDynamicTool(
      { ...call("move", { x: 1, y: 1 }), threadId: "thread-other" },
      "claude",
    );
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it("lets one coworker drive at a time", async () => {
    let now = 0;
    const { service } = setup({ now: () => now });
    await service.handleDynamicTool(call("move", { x: 1, y: 1 }, "asha"), "claude");
    now += 5_000;
    const busy = await service.handleDynamicTool(call("move", { x: 1, y: 1 }, "ravi"), "codex");
    expect(busy.success).toBe(false);
    expect(busy.contentItems[0]).toMatchObject({ text: expect.stringContaining("Asha is using") });
    now += 30_000;
    const later = await service.handleDynamicTool(call("move", { x: 1, y: 1 }, "ravi"), "codex");
    expect(later.success).toBe(true);
  });

  it("returns the screenshot as an image and remembers how it maps to the screen", async () => {
    const { service, requests } = setup({
      replies: {
        screenshot: {
          data: "QUJD",
          mime: "image/jpeg",
          width: 1280,
          height: 720,
          captureWidth: 2560,
          captureHeight: 1440,
          left: 0,
          top: 0,
          scale: 0.5,
        },
      },
    });
    const shot = await service.handleDynamicTool(call("screenshot", {}), "claude");
    expect(shot.success).toBe(true);
    expect(shot.contentItems[1]).toEqual({
      type: "inputImage",
      imageUrl: "data:image/jpeg;base64,QUJD",
    });
    expect(shot.contentItems[0]).toMatchObject({ text: expect.stringContaining("scale 0.5000") });
    await service.handleDynamicTool(
      call("click", { x: 100, y: 100, coordinateSpace: "screenshot" }),
      "claude",
    );
    expect(requests.at(-1)).toMatchObject({ op: "click", x: 200, y: 200 });
  });

  it("clicks a named control at its centre", async () => {
    const { service, requests } = setup({
      replies: {
        find_element: {
          element: { type: "Button", name: "Don't save", x: 100, y: 50, width: 80, height: 30 },
        },
      },
    });
    const result = await service.handleDynamicTool(
      call("click", { element: "Don't save", title: "Notepad" }),
      "claude",
    );
    expect(result.success).toBe(true);
    expect(requests.map((request) => request.op)).toEqual(["find_element", "click"]);
    expect(requests[1]).toMatchObject({ x: 140, y: 65 });
  });

  it("passes host refusals (password field, Sahkarmi's window) back to the coworker", async () => {
    const { service } = setup({
      replies: { type: new Error("A password field has the keyboard focus.") as never },
    });
    const result = await service.handleDynamicTool(call("type", { text: "secret" }), "claude");
    expect(result.success).toBe(false);
    expect(result.contentItems[0]).toMatchObject({
      text: "A password field has the keyboard focus.",
    });
  });
});

describe("formatting", () => {
  it("lists windows compactly", () => {
    const text = formatWindows({
      windows: [
        {
          title: "Untitled - Notepad",
          process: "Notepad",
          pid: 12,
          handle: "0x1",
          x: 0,
          y: 0,
          width: 800,
          height: 600,
          foreground: true,
        },
        {
          title: "Sahkarmi",
          process: "Sahkarmi",
          pid: 1,
          handle: "0x2",
          minimized: true,
          sahkarmi: true,
        },
      ],
    });
    expect(text).toContain(
      '"Untitled - Notepad" — Notepad pid 12 handle 0x1 at (0, 0) 800x600 [in front]',
    );
    expect(text).toContain("Sahkarmi itself, cannot be controlled");
  });

  it("shows controls with a point to click and never a password value", () => {
    const text = formatUiTree({
      window: { title: "Sign in", process: "app" },
      nodes: [
        { depth: 0, type: "Window", name: "Sign in", x: 0, y: 0, width: 400, height: 300 },
        {
          depth: 1,
          type: "Edit",
          name: "Password",
          password: true,
          x: 10,
          y: 10,
          width: 100,
          height: 20,
        },
        { depth: 1, type: "Button", name: "OK", x: 10, y: 40, width: 60, height: 20 },
      ],
      truncated: true,
    });
    expect(text).toContain('  Button "OK" @(10,40 60x20) click (40, 50)');
    expect(text).toContain("password field: never typed into");
    expect(text).toContain("Cut short");
  });
});

const categories = (authorize: ReturnType<typeof setup>["authorize"]) =>
  authorize.mock.calls.map((args) => args[0].category ?? "desktop_control");

describe("DesktopControlService send, pay and post checks", () => {
  it("asks again before Enter sends what the coworker typed, showing the text", async () => {
    const { service, authorize, requests } = setup({ level: "ask" });
    await service.handleDynamicTool(call("type", { text: "Your order is ready" }), "claude");
    const sent = await service.handleDynamicTool(call("key", { keys: "enter" }), "claude");
    expect(sent.success).toBe(true);
    expect(categories(authorize)).toEqual(["desktop_control", "external_messages"]);
    expect(authorize.mock.calls[1]?.[0].action).toContain('"Your order is ready"');
    expect(requests.filter((request) => request.op === "key")).toHaveLength(1);
  });

  it("does not press Enter when the owner says no", async () => {
    let calls = 0;
    const { service, requests } = setup({ level: "ask", allow: () => ++calls === 1 });
    await service.handleDynamicTool(call("type", { text: "Hello" }), "claude");
    const refused = await service.handleDynamicTool(call("key", { keys: "enter" }), "claude");
    expect(refused.success).toBe(false);
    expect(requests.some((request) => request.op === "key")).toBe(false);
  });

  it("asks before clicking Send, Pay, Post or Delete buttons, each under its own permission", async () => {
    let clock = 0;
    const { service, authorize } = setup({
      level: "ask",
      // 20 minutes between steps, past the 15-minute send trust.
      now: () => (clock += 20 * 60_000),
      replies: { find_element: { element: { x: 1, y: 1, width: 2, height: 2 } } },
    });
    for (const element of ["Send", "Pay now", "Publish", "Delete chat"]) {
      await service.handleDynamicTool(call("click", { element, title: "App" }), "claude");
    }
    expect(categories(authorize)).toEqual([
      "desktop_control",
      "external_messages",
      "payments",
      "publication",
      "business_actions",
    ]);
  });

  it("asks before a bare click after typing (the Send arrow), but not for a plain click", async () => {
    const { service, authorize } = setup({ level: "ask" });
    await service.handleDynamicTool(call("click", { x: 5, y: 5 }), "claude");
    expect(authorize).toHaveBeenCalledTimes(1);
    await service.handleDynamicTool(call("type", { text: "See you at 5" }), "claude");
    await service.handleDynamicTool(call("click", { x: 900, y: 700 }), "claude");
    expect(categories(authorize)).toEqual(["desktop_control", "external_messages"]);
    // Approved once: the typed text is cleared, so the next plain click is not asked.
    await service.handleDynamicTool(call("click", { x: 5, y: 5 }), "claude");
    expect(authorize).toHaveBeenCalledTimes(2);
  });

  it("asks before typing text with a line break", async () => {
    const { service, authorize } = setup({ level: "ask" });
    await service.handleDynamicTool(call("type", { text: "Thanks!\n" }), "claude");
    expect(categories(authorize)).toEqual(["desktop_control", "external_messages"]);
  });
});

describe("DesktopControlService send checks stay easy to use", () => {
  it("asks for the first send also when Control this PC is set to Auto", async () => {
    const { service, authorize } = setup({ level: "auto" });
    for (const text of ["Hello", "Hello again"]) {
      await service.handleDynamicTool(call("type", { text }), "claude");
      await service.handleDynamicTool(call("key", { keys: "enter" }), "claude");
    }
    expect(categories(authorize).filter((kind) => kind === "external_messages")).toHaveLength(1);
  });

  it("a yes to a message is no yes to paying, posting or deleting", async () => {
    const { service, authorize } = setup({
      level: "auto",
      now: () => 1_000,
      replies: { find_element: { element: { x: 1, y: 1, width: 2, height: 2 } } },
    });
    for (const element of ["Send", "Pay now", "Pay now", "Publish", "Delete chat", "Send"]) {
      await service.handleDynamicTool(call("click", { element, title: "App" }), "claude");
    }
    expect(categories(authorize).filter((kind) => kind !== "desktop_control")).toEqual([
      "external_messages",
      "payments",
      "payments",
      "publication",
      "business_actions",
    ]);
  });

  it("after one allowed send, sends again for 15 minutes without asking", async () => {
    let clock = 1_000;
    const { service, authorize } = setup({ level: "ask", now: () => clock });
    await service.handleDynamicTool(call("type", { text: "Hi Ravi" }), "claude");
    await service.handleDynamicTool(call("key", { keys: "enter" }), "claude");
    expect(authorize).toHaveBeenCalledTimes(2);
    clock += 5 * 60_000;
    await service.handleDynamicTool(call("type", { text: "Order is ready" }), "claude");
    await service.handleDynamicTool(call("key", { keys: "enter" }), "claude");
    expect(authorize).toHaveBeenCalledTimes(2);
    clock += 16 * 60_000;
    await service.handleDynamicTool(call("type", { text: "Thanks" }), "claude");
    await service.handleDynamicTool(call("key", { keys: "enter" }), "claude");
    expect(authorize).toHaveBeenCalledTimes(3);
  });
});

describe("Stop and the desktop", () => {
  it("lets go of the desktop for the coworker driving it, and only for that one", async () => {
    const { service } = setup({ level: "auto" });
    const stop = vi.fn(async () => undefined);
    const { host } = fakeHost();
    const stoppable = new DesktopControlService({
      host: { ...host, stop },
      level: () => "auto",
      authorize: async () => ({ allowed: true, reason: "" }),
      notify: () => undefined,
      botName: () => "Asha",
    });
    await stoppable.handleDynamicTool(call("move", { x: 1, y: 1 }), "codex");
    await stoppable.stopFor("ravi");
    expect(stop).not.toHaveBeenCalled();
    await stoppable.stopFor("asha");
    expect(stop).toHaveBeenCalledTimes(1);
    // Nobody holds it any more: another coworker may use it at once.
    const next = await stoppable.handleDynamicTool(call("move", { x: 2, y: 2 }, "ravi"), "codex");
    expect(next.success).toBe(true);
    await service.dispose();
  });
});

describe("Show me where", () => {
  it("outlines a named control without clicking, and points the mouse when outlines are not there", async () => {
    const { service, requests } = setup({
      level: "auto",
      replies: {
        find_element: {
          element: { x: 10, y: 20, width: 40, height: 10, name: "Filter", type: "Button" },
        },
      },
    });
    const shown = await service.handleDynamicTool(
      call("show", { element: "Filter", title: "Book1" }),
      "codex",
    );
    expect(requests.at(-1)).toEqual({ op: "show", x: 30, y: 25, width: 40, height: 10 });
    expect(JSON.stringify(shown.contentItems)).toContain("Nothing was clicked");
    expect(requests.some((body) => body.op === "click")).toBe(false);

    const { service: plain, requests: plainRequests } = setup({
      level: "auto",
      replies: { show: new Error("Unknown request: show") as unknown as Record<string, unknown> },
    });
    await plain.handleDynamicTool(call("show", { x: 5, y: 6 }), "codex");
    expect(plainRequests.at(-1)).toEqual({ op: "move", x: 5, y: 6 });
  });

  it("tells the owner where to confirm when Hands-on holds a risky step", async () => {
    const review = Object.assign(new Error("waiting"), { name: "HandsOnReviewError" });
    const { service, notify } = setup({
      level: "auto",
      replies: { move: review as unknown as Record<string, unknown> },
    });
    const result = await service.handleDynamicTool(call("move", { x: 1, y: 1 }), "codex");
    expect(result.success).toBe(false);
    expect(notify).toHaveBeenLastCalledWith(
      "asha",
      expect.stringContaining("Advanced control bar"),
    );
  });
});

describe("Hands-on Live session authority", () => {
  it("asks once for the session, runs routine steps without asking, still asks to send, and ends with Live", async () => {
    const { service, authorize } = setup({ level: "ask" });
    const begun = await service.beginLive({
      botId: "asha",
      provider: "codex",
      threadId: "thread-asha",
    });
    expect(begun.allowed).toBe(true);
    expect(authorize).toHaveBeenCalledTimes(1);
    expect(authorize.mock.calls[0]?.[0].action).toBe("Use this PC during a call");
    await service.handleDynamicTool(call("move", { x: 1, y: 1 }), "codex");
    await service.handleDynamicTool(call("scroll", { x: 1, y: 1, deltaY: 3 }), "codex");
    expect(authorize).toHaveBeenCalledTimes(1);
    // A risky step still asks, even inside Live.
    await service.handleDynamicTool(call("click", { element: "Send", title: "Mail" }), "codex");
    expect(authorize).toHaveBeenCalledTimes(2);
    expect(authorize.mock.calls[1]?.[0].category).toBe("external_messages");
    // Live ends: the next step needs the owner again.
    service.endLive("asha");
    expect(service.isApproved("asha")).toBe(false);
    await service.handleDynamicTool(call("move", { x: 2, y: 2 }), "codex");
    expect(authorize).toHaveBeenCalledTimes(3);
  });

  it("never starts while Control this PC is blocked, and stops at a declined card", async () => {
    const blocked = setup({ level: "deny" });
    expect(
      (await blocked.service.beginLive({ botId: "asha", provider: "codex", threadId: "t" }))
        .allowed,
    ).toBe(false);
    const declined = setup({ level: "ask", allow: false });
    expect(
      (await declined.service.beginLive({ botId: "asha", provider: "codex", threadId: "t" }))
        .allowed,
    ).toBe(false);
    expect(declined.service.isApproved("asha")).toBe(false);
  });
});

describe("Hands-on Live instant commands", () => {
  const front = {
    windows: [
      { handle: "0x10", title: "Notepad", x: 0, y: 0, width: 800, height: 600 },
      { handle: "0x20", title: "Sahkarmi", sahkarmi: true, x: 0, y: 0, width: 10, height: 10 },
    ],
    foreground: "0x10",
  };
  const tree = {
    nodes: [
      { name: "File", type: "MenuItem", x: 10, y: 10, width: 30, height: 20 },
      { name: "Edit", type: "MenuItem", x: 50, y: 10, width: 30, height: 20 },
      { name: "Edit", type: "Button", x: 90, y: 10, width: 30, height: 20 },
      { name: "Save", type: "Button", disabled: true, x: 130, y: 10, width: 30, height: 20 },
    ],
  };

  it("runs only inside a Live session, through the same steps a coworker uses", async () => {
    const { service, requests } = setup({
      level: "ask",
      replies: { list_windows: front, read_ui: tree, find_element: { element: tree.nodes[0] } },
    });
    expect(
      await service.runInstant("asha", "codex", "thread-asha", {
        kind: "scroll",
        direction: "down",
      }),
    ).toMatchObject({ done: false, reason: "No call is on." });
    expect(requests).toHaveLength(0);
    await service.beginLive({ botId: "asha", provider: "codex", threadId: "thread-asha" });
    expect(
      (
        await service.runInstant("asha", "codex", "thread-asha", {
          kind: "scroll",
          direction: "down",
        })
      ).done,
    ).toBe(true);
    expect(requests.at(-1)).toMatchObject({ op: "scroll", x: 400, y: 300, deltaY: 5 });
    await service.runInstant("asha", "codex", "thread-asha", { kind: "tab", direction: "next" });
    expect(requests.at(-1)).toMatchObject({ op: "key" });
    await service.runInstant("asha", "codex", "thread-asha", { kind: "back" }, "win32");
    // Alt (18) + Left (37): the browser's Back on Windows.
    expect(requests.at(-1)).toMatchObject({ chords: [[{ vk: 18 }, { vk: 37 }]] });
  });

  it("shows or clicks only a control whose name matches exactly one enabled control", async () => {
    const { service, requests } = setup({
      level: "auto",
      replies: { list_windows: front, read_ui: tree, find_element: { element: tree.nodes[0] } },
    });
    await service.beginLive({ botId: "asha", provider: "codex", threadId: "thread-asha" });
    expect(
      await service.runInstant("asha", "codex", "t", { kind: "show", name: "file" }),
    ).toMatchObject({ done: true });
    expect(
      requests.some((request) => request.op === "find_element" && request.name === "File"),
    ).toBe(true);
    const before = requests.length;
    // Two controls are named "Edit": nothing is guessed.
    expect(await service.runInstant("asha", "codex", "t", { kind: "click", name: "Edit" })).toEqual(
      {
        done: false,
        reason: "several",
      },
    );
    // A disabled control does not count, and a missing one neither.
    expect(await service.runInstant("asha", "codex", "t", { kind: "click", name: "Save" })).toEqual(
      {
        done: false,
        reason: "none",
      },
    );
    expect(requests.slice(before).every((request) => request.op !== "click")).toBe(true);
  });
});

describe("Open Dive: volume, windows, the click ring and no useless loops (B1)", () => {
  const windows = {
    windows: [
      { handle: "0x10", title: "Untitled - Notepad", process: "notepad" },
      { handle: "0x20", title: "Sahkarmi", sahkarmi: true },
      { handle: "0x30", title: "Budget.xlsx - Excel", process: "EXCEL" },
      { handle: "0x40", title: "A - Word", process: "WINWORD" },
      { handle: "0x50", title: "B - Word", process: "WINWORD" },
    ],
    foreground: "0x10",
  };
  const live = async (screenAfter?: () => Promise<string | null>) => {
    const { host, requests } = fakeHost({ list_windows: windows });
    const pointAt = vi.fn(async () => undefined);
    const service = new DesktopControlService({
      host,
      level: () => "auto",
      authorize: async () => ({ allowed: true, reason: "" }),
      notify: () => undefined,
      botName: () => "Asha",
      screenAfter,
      pointAt,
    });
    await service.beginLive({ botId: "asha", provider: "codex", threadId: "thread-asha" });
    return { service, requests, pointAt };
  };

  it("turns the volume and goes to a window by its app's name, never guessing between two", async () => {
    const { service, requests } = await live();
    const say = (command: Parameters<typeof service.runInstant>[3]) =>
      service.runInstant("asha", "codex", "t", command);
    expect((await say({ kind: "volume", direction: "down" })).done).toBe(true);
    expect(requests.at(-1)).toMatchObject({ op: "key", chords: [[{ vk: 0xae }]], repeat: 5 });
    await say({ kind: "window", name: "excel" });
    expect(requests.at(-1)).toMatchObject({ handle: "0x30" });
    await say({ kind: "window", name: null });
    expect(requests.at(-1)).toMatchObject({ handle: "0x30" });
    expect(await say({ kind: "window", name: "word" })).toEqual({ done: false, reason: "several" });
    expect(await say({ kind: "window", name: "paint" })).toEqual({ done: false, reason: "none" });
  });

  it("shows the ring where it will click, before the click", async () => {
    const { service, requests, pointAt } = await live();
    pointAt.mockImplementation(async () => {
      expect(requests.some((request) => request.op === "click")).toBe(false);
      return undefined;
    });
    await service.handleDynamicTool(call("click", { x: 10, y: 20 }), "codex");
    expect(pointAt).toHaveBeenCalledWith(10, 20);
    expect(requests.at(-1)).toMatchObject({ op: "click" });
  });

  it("stops after three steps that change nothing, until the owner speaks again", async () => {
    let screen: string | null = "";
    const { service, requests } = await live(async () => screen);
    const click = (turnId: string) =>
      service.handleDynamicTool({ ...call("click", { x: 1, y: 2 }), turnId }, "codex");
    expect((await click("t1")).success).toBe(true);
    expect((await click("t1")).success).toBe(true);
    const third = await click("t1");
    expect(third.success).toBe(false);
    expect(JSON.stringify(third)).toContain("ask the owner");
    const before = requests.length;
    expect((await click("t1")).success).toBe(false);
    expect(requests).toHaveLength(before);
    expect((await click("t2")).success).toBe(true);
    // A screen that could not be read is no proof of anything.
    screen = null;
    for (let step = 0; step < 5; step += 1) {
      expect((await click("t3")).success).toBe(true);
    }
  });

  it("reads nothing of the app in front while control of this PC is off", async () => {
    const { service, requests } = setup({ level: "deny" });
    expect(await service.frontControl("Save")).toBeNull();
    await service.warm();
    expect(requests).toHaveLength(0);
  });
});

describe("Several safe steps in one call, and the screen after each step during Live", () => {
  const front = {
    windows: [{ handle: "0x10", title: "Untitled - Notepad", x: 0, y: 0, width: 800, height: 600 }],
    foreground: "0x10",
  };

  it("runs a short list through the usual checks and stops at the wrong window or a stop", async () => {
    const { service, requests } = setup({ level: "auto", replies: { list_windows: front } });
    await service.beginLive({ botId: "asha", provider: "codex", threadId: "thread-asha" });
    const ok = await service.handleDynamicTool(
      call("steps", {
        steps: [
          { tool: "key", args: { keys: "ctrl+n" }, expectWindow: "notepad" },
          { tool: "type", args: { text: "hello" }, expectWindow: "Notepad" },
        ],
      }),
      "codex",
    );
    expect(ok.success).not.toBe(false);
    expect(requests.filter((request) => request.op === "type")).toHaveLength(1);
    // A step meant for another window stops the list before it runs.
    const wrong = await service.handleDynamicTool(
      call("steps", { steps: [{ tool: "type", args: { text: "x" }, expectWindow: "Excel" }] }),
      "codex",
    );
    expect(wrong.success).toBe(false);
    expect(JSON.stringify(wrong)).toContain('not \\"Excel\\"');
    // Risky or unknown steps cannot ride in a list.
    const refused = await service.handleDynamicTool(
      call("steps", { steps: [{ tool: "close_window", args: {} }] }),
      "codex",
    );
    expect(refused.success).toBe(false);
  });

  it("adds what the screen now reads after a step during Live, and nothing outside Live", async () => {
    const screenAfter = vi.fn(async () => "Screen now: hello");
    const { host } = fakeHost({ list_windows: front });
    const service = new DesktopControlService({
      host,
      level: () => "auto",
      authorize: async () => ({ allowed: true, reason: "" }),
      notify: () => undefined,
      botName: () => "Asha",
      screenAfter,
    });
    const before = await service.handleDynamicTool(call("type", { text: "a" }), "codex");
    expect(JSON.stringify(before)).not.toContain("Screen now");
    await service.beginLive({ botId: "asha", provider: "codex", threadId: "thread-asha" });
    const after = await service.handleDynamicTool(call("type", { text: "b" }), "codex");
    expect(JSON.stringify(after)).toContain("Screen now: hello");
    // Reading the screen is not a change: nothing added.
    await service.handleDynamicTool(call("list_windows", {}), "codex");
    expect(screenAfter).toHaveBeenCalledTimes(1);
  });
});

describe("Ask-when-unsure: the app in front and its control (read-only)", () => {
  const tree = {
    nodes: [
      { name: "Settings", type: "Button", x: 10, y: 10, width: 60, height: 20 },
      { name: "Edit", type: "Button", x: 90, y: 10, width: 30, height: 20 },
      { name: "Edit", type: "MenuItem", x: 130, y: 10, width: 30, height: 20 },
    ],
  };
  const windows = (foreground: string) => ({
    windows: [
      { handle: "0x10", title: "Budget.xlsx - Excel", x: 0, y: 0, width: 800, height: 600 },
      { handle: "0x20", title: "Sahkarmi", sahkarmi: true, x: 0, y: 0, width: 10, height: 10 },
    ],
    foreground,
  });

  it("finds one control by name in the app in front and never clicks", async () => {
    const { service, requests } = setup({
      replies: { list_windows: windows("0x10"), read_ui: tree },
    });
    expect(await service.frontControl("settings")).toEqual({ app: "Excel", found: true });
    // Two controls by the same name: not one clear match.
    expect(await service.frontControl("Edit")).toEqual({ app: "Excel", found: false });
    expect(await service.frontControl("Board")).toEqual({ app: "Excel", found: false });
    expect(requests.map((request) => request.op)).toEqual([
      "list_windows",
      "read_ui",
      "list_windows",
      "read_ui",
      "list_windows",
      "read_ui",
    ]);
  });

  it("is null when Sahkarmi itself is in front: the phrase means Sahkarmi", async () => {
    const { service, requests } = setup({
      replies: { list_windows: windows("0x20"), read_ui: tree },
    });
    expect(await service.frontControl("settings")).toBeNull();
    expect(requests.map((request) => request.op)).toEqual(["list_windows"]);
  });

  it("names the app from its window title", () => {
    expect(appNameOf("Budget.xlsx - Excel")).toBe("Excel");
    expect(appNameOf("Inbox – Outlook")).toBe("Outlook");
    expect(appNameOf("Notepad")).toBe("Notepad");
    expect(appNameOf("")).toBe("this app");
  });
});
