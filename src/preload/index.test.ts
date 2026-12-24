import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { type AttachmentImportEvent, IPC_CHANNELS, type SahkarmiDesktopApi } from "../shared/ipc";

const electron = vi.hoisted(() => ({
  contextBridge: { exposeInMainWorld: vi.fn() },
  ipcRenderer: {
    invoke: vi.fn(async (..._args: unknown[]) => "answer" as unknown),
    on: vi.fn(),
    once: vi.fn(),
    send: vi.fn(),
    removeListener: vi.fn(),
  },
  webFrame: { setZoomFactor: vi.fn() },
  webUtils: { getPathForFile: vi.fn((_file: unknown) => "") },
}));

vi.mock("electron", () => electron);

type Channel = keyof typeof IPC_CHANNELS;
type AnyFn = (...args: unknown[]) => unknown;

let api: SahkarmiDesktopApi;

function member(path: string): AnyFn {
  let target: unknown = api;
  for (const part of path.split(".")) target = (target as Record<string, unknown>)[part];
  if (typeof target !== "function") throw new Error(`${path} is not a function`);
  return target as AnyFn;
}

beforeAll(async () => {
  await import("./index");
  const call = electron.contextBridge.exposeInMainWorld.mock.calls[0];
  expect(call?.[0]).toBe("sahkarmi");
  api = call?.[1] as SahkarmiDesktopApi;
});

beforeEach(() => {
  electron.ipcRenderer.invoke.mockClear();
  electron.ipcRenderer.invoke.mockImplementation(async () => "answer");
  electron.ipcRenderer.on.mockClear();
  electron.ipcRenderer.removeListener.mockClear();
  electron.webUtils.getPathForFile.mockReset();
  electron.webUtils.getPathForFile.mockReturnValue("");
});

afterEach(() => {
  vi.restoreAllMocks();
});

const requests: [string, Channel, unknown[]][] = [
  ["getAppInfo", "getAppInfo", []],
  ["getSetupState", "getSetupState", []],
  ["saveSetup", "saveSetup", [{ name: "x" }]],
  ["getMacPermissions", "getMacPermissions", []],
  ["requestMacPermission", "requestMacPermission", ["screen"]],
  ["openExternal", "openExternal", ["privacy"]],
  ["openUrl", "openUrl", ["https://example.org"]],
  ["agent.getStatus", "agentGetStatus", []],
  ["agent.getUsage", "agentGetUsage", []],
  ["agent.listModels", "agentListModels", []],
  ["agent.listBots", "agentListBots", []],
  ["agent.createBot", "agentCreateBot", ["ws-1", "Riya", "Sales"]],
  ["agent.updateBot", "agentUpdateBot", [{ botId: "b1", name: "N" }]],
  ["agent.deleteBot", "agentDeleteBot", ["b1"]],
  ["agent.readConversation", "agentReadConversation", ["b1", { before: 5 }]],
  ["agent.chooseAttachments", "agentChooseAttachments", []],
  ["agent.discardDraftAttachment", "agentDiscardDraftAttachment", ["att-1"]],
  ["agent.openAttachment", "agentOpenAttachment", [{ attachmentId: "att-1", action: "open" }]],
  ["agent.sendMessage", "agentSendMessage", [{ botId: "b1", text: "hi" }]],
  ["agent.setMessageReaction", "agentSetMessageReaction", [{ messageId: "m", reaction: "up" }]],
  ["agent.listQueue", "agentListQueue", ["b1"]],
  ["agent.cancelQueuedMessage", "agentCancelQueuedMessage", [{ botId: "b1", queueId: "q" }]],
  ["agent.setQueuePaused", "agentSetQueuePaused", [{ botId: "b1", paused: true }]],
  ["agent.interrupt", "agentInterrupt", [{ botId: "b1" }]],
  ["agent.respondToPrompt", "agentRespondToPrompt", [{ promptId: "p", answer: "yes" }]],
  ["browser.open", "browserOpen", [{ url: "https://example.org" }]],
  ["browser.activate", "browserActivate", ["tab-1"]],
  ["browser.close", "browserClose", ["tab-1"]],
  ["browser.listTabs", "browserListTabs", []],
  ["browser.getControlState", "browserGetControlState", []],
  ["browser.setVisible", "browserSetVisible", [{ visible: false }]],
  ["update.getStatus", "updateGetStatus", []],
  ["update.check", "updateCheck", []],
  ["update.download", "updateDownload", []],
  ["update.install", "updateInstall", []],
  ["maintenance.exportData", "maintenanceExportData", []],
  ["maintenance.exportDiagnostics", "maintenanceExportDiagnostics", []],
];

describe("window.sahkarmi request members", () => {
  it.each(requests)("%s invokes %s with its arguments", async (path, channel, args) => {
    const answer = { from: path };
    electron.ipcRenderer.invoke.mockResolvedValueOnce(answer);
    const result = member(path)(...args);
    expect(electron.ipcRenderer.invoke).toHaveBeenCalledTimes(1);
    expect(electron.ipcRenderer.invoke).toHaveBeenCalledWith(IPC_CHANNELS[channel], ...args);
    await expect(result).resolves.toBe(answer);
  });

  it("passes a failed request straight to the page", async () => {
    electron.ipcRenderer.invoke.mockRejectedValueOnce(new Error("main said no"));
    await expect(api.update.check()).rejects.toThrow("main said no");
  });

  it("only ever uses known channels", () => {
    const known = new Set<string>(Object.values(IPC_CHANNELS));
    const visit = (value: unknown, path: string) => {
      if (typeof value === "function") {
        electron.ipcRenderer.invoke.mockClear();
        electron.ipcRenderer.on.mockClear();
        try {
          (value as AnyFn)(() => undefined, "b", "c", "d");
        } catch {
          // A member that needs real input (for example files) is covered elsewhere.
        }
        for (const [channel] of [
          ...electron.ipcRenderer.invoke.mock.calls,
          ...electron.ipcRenderer.on.mock.calls,
        ]) {
          expect(known.has(channel as string), `${path} used ${String(channel)}`).toBe(true);
        }
        return;
      }
      if (value && typeof value === "object") {
        for (const [key, child] of Object.entries(value))
          visit(child, path ? `${path}.${key}` : key);
      }
    };
    visit(api, "");
  });
});

describe("window.sahkarmi event members", () => {
  it.each([
    ["agent.onEvent", "agentEvent", { type: "status" }],
    ["update.onEvent", "updateEvent", { phase: "ready" }],
  ] as const)("%s subscribes to %s and unsubscribes the same handler", (path, channel, payload) => {
    const listener = vi.fn();
    const unsubscribe = member(path)(listener) as () => void;
    expect(electron.ipcRenderer.on).toHaveBeenCalledTimes(1);
    const [subscribed, handler] = electron.ipcRenderer.on.mock.calls[0] as [string, AnyFn];
    expect(subscribed).toBe(IPC_CHANNELS[channel]);
    handler({ sender: "ignored" }, payload);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(payload);
    unsubscribe();
    expect(electron.ipcRenderer.removeListener).toHaveBeenCalledWith(
      IPC_CHANNELS[channel],
      handler,
    );
  });
});

function fakeFile(name: string, type: string, text: string) {
  const bytes = new TextEncoder().encode(text);
  return {
    name,
    type,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
  };
}

function fire(
  type: "drop" | "paste" | "dragover",
  field: "dataTransfer" | "clipboardData" | null,
  value: unknown,
) {
  const event = new Event(type, { cancelable: true });
  if (field) Object.defineProperty(event, field, { value });
  window.dispatchEvent(event);
  return event;
}

function collectImports() {
  const seen: AttachmentImportEvent[] = [];
  const stop = api.agent.onAttachmentImport((event) => seen.push(event));
  return { seen, stop };
}

describe("dropped and pasted files", () => {
  it("accepts a drag only when it carries files", () => {
    expect(fire("dragover", "dataTransfer", { items: [{ kind: "file" }] }).defaultPrevented).toBe(
      true,
    );
    expect(fire("dragover", "dataTransfer", { items: [{ kind: "string" }] }).defaultPrevented).toBe(
      false,
    );
    expect(fire("dragover", null, undefined).defaultPrevented).toBe(false);
  });

  it("imports dropped files by path, or by content when they have no path", async () => {
    const onDisk = fakeFile("report.pdf", "application/pdf", "pdf");
    const inMemory = fakeFile("note.txt", "text/plain", "hello");
    electron.webUtils.getPathForFile.mockImplementation((file) =>
      file === onDisk ? "C:\\docs\\report.pdf" : "",
    );
    electron.ipcRenderer.invoke.mockResolvedValueOnce([{ id: "att-9" }]);
    const { seen, stop } = collectImports();

    const event = fire("drop", "dataTransfer", { files: [onDisk, inMemory] });
    expect(event.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(seen.at(-1)?.type).toBe("completed"));
    stop();

    expect(electron.ipcRenderer.invoke).toHaveBeenCalledTimes(1);
    const [channel, input] = electron.ipcRenderer.invoke.mock.calls[0] as [
      string,
      { paths: string[]; data: { name: string; mimeType: string; bytes: Uint8Array }[] },
    ];
    expect(channel).toBe(IPC_CHANNELS.agentImportAttachments);
    expect(input.paths).toEqual(["C:\\docs\\report.pdf"]);
    expect(input.data).toHaveLength(1);
    expect(input.data[0].name).toBe("note.txt");
    expect(input.data[0].mimeType).toBe("text/plain");
    expect(input.data[0].bytes).toBeInstanceOf(Uint8Array);
    expect(new TextDecoder().decode(input.data[0].bytes)).toBe("hello");

    const requestId = seen[0].requestId;
    expect(typeof requestId).toBe("string");
    expect(requestId.length).toBeGreaterThan(0);
    expect(seen).toEqual([
      { type: "started", requestId },
      { type: "completed", requestId, attachments: [{ id: "att-9" }] },
    ]);
  });

  it("names a pasted image without a name after the time", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
    const { seen, stop } = collectImports();
    const event = fire("paste", "clipboardData", { files: [fakeFile("", "image/png", "png")] });
    expect(event.defaultPrevented).toBe(true);
    await vi.waitFor(() => expect(seen.at(-1)?.type).toBe("completed"));
    stop();
    const input = electron.ipcRenderer.invoke.mock.calls[0][1] as {
      paths: string[];
      data: { name: string; mimeType: string }[];
    };
    expect(input.paths).toEqual([]);
    expect(input.data[0]).toMatchObject({
      name: "pasted-1700000000000.png",
      mimeType: "image/png",
    });
  });

  it("leaves drops and pastes without files alone", () => {
    expect(fire("drop", "dataTransfer", { files: [] }).defaultPrevented).toBe(false);
    expect(fire("drop", null, undefined).defaultPrevented).toBe(false);
    expect(fire("paste", "clipboardData", { files: [] }).defaultPrevented).toBe(false);
    expect(fire("paste", null, undefined).defaultPrevented).toBe(false);
    expect(electron.ipcRenderer.invoke).not.toHaveBeenCalled();
  });

  it("reports a failed import with the error's message", async () => {
    electron.ipcRenderer.invoke.mockRejectedValueOnce(new Error("too large"));
    electron.webUtils.getPathForFile.mockReturnValue("C:\\big.iso");
    const { seen, stop } = collectImports();
    fire("drop", "dataTransfer", { files: [fakeFile("big.iso", "", "")] });
    await vi.waitFor(() => expect(seen.at(-1)?.type).toBe("error"));
    stop();
    expect(seen).toEqual([
      { type: "started", requestId: seen[0].requestId },
      { type: "error", requestId: seen[0].requestId, message: "too large" },
    ]);
  });

  it("reports a thrown non-Error as text", async () => {
    electron.ipcRenderer.invoke.mockRejectedValueOnce("plain failure");
    electron.webUtils.getPathForFile.mockReturnValue("C:\\a.txt");
    const { seen, stop } = collectImports();
    fire("paste", "clipboardData", { files: [fakeFile("a.txt", "text/plain", "a")] });
    await vi.waitFor(() => expect(seen.at(-1)?.type).toBe("error"));
    stop();
    expect(seen.at(-1)).toMatchObject({ message: "plain failure" });
  });

  it("stops telling a listener once it unsubscribed", async () => {
    electron.webUtils.getPathForFile.mockReturnValue("C:\\a.txt");
    const early = vi.fn();
    const stopEarly = api.agent.onAttachmentImport(early);
    stopEarly();
    const { seen, stop } = collectImports();
    fire("drop", "dataTransfer", { files: [fakeFile("a.txt", "text/plain", "a")] });
    await vi.waitFor(() => expect(seen.at(-1)?.type).toBe("completed"));
    stop();
    expect(early).not.toHaveBeenCalled();
  });
});
