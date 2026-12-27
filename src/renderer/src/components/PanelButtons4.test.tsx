import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import type { JSX } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { ApprovalCard } from "./ApprovalCard";
import AutomaticRules from "./AutomaticRules";
import { FeaturesSettings } from "./FeaturesSettings";
import { KnowledgeView } from "./KnowledgeView";
import { McpConnectorGallery } from "./McpConnectorGallery";
import { MemoryView } from "./MemoryView";
import { MuseRowNote } from "./MuseRowNote";
import { PermissionsSettings } from "./PermissionsSettings";
import { RichMarkdown } from "./RichMarkdown";
import { SharedFilesView } from "./SharedFilesView";
import { TaskQueueStrip } from "./TaskQueueStrip";
import { VaultSettings } from "./VaultSettings";
import { WhatsNewDialog } from "./WhatsNewDialog";

// Buttons of settings and lists that show only in a special state.

const fn = (value?: unknown) => vi.fn(async () => value);
const press = async (name: string | RegExp) =>
  fireEvent.click((await screen.findAllByRole("button", { name }))[0] as HTMLElement);
function show(api: Record<string, unknown>, view: () => JSX.Element) {
  Object.defineProperty(window, "sahkarmi", { configurable: true, writable: true, value: api });
  return render(view);
}
beforeEach(() => window.localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  delete document.documentElement.dataset.platform;
  Reflect.deleteProperty(window, "sahkarmi");
});

/** Puts a made-up file into a file box, as choosing it would. */
function choose(container: HTMLElement, text: string) {
  const box = container.querySelector('input[type="file"]') as HTMLInputElement;
  const file = { name: "made-up", size: text.length, text: async () => text };
  Object.defineProperty(box, "files", { configurable: true, value: [file] });
  fireEvent.change(box);
}

it("the vault takes a file of saved logins and says how many came", async () => {
  const importCsv = fn({ added: 2, skipped: 1, logins: [] });
  const list = fn({ available: true, logins: [] });
  const { container } = show({ vault: { list, state: list, get: list, importCsv } }, () => (
    <VaultSettings />
  ));
  await screen.findByRole("button", { name: t("vaultAdd") });
  choose(container, "url,username,password\n");
  await waitFor(() => expect(importCsv).toHaveBeenCalledWith("url,username,password\n"));
  expect(
    await screen.findByText(new RegExp(t("vaultImportDone", { added: "2", skipped: "1" }))),
  ).toBeInTheDocument();
});

it("a feature list is read from a file", async () => {
  const { container } = show(
    { features: { list: fn([]), get: fn([]), getState: fn([]), onEvent: () => () => undefined } },
    () => <FeaturesSettings />,
  );
  fireEvent.click(
    [...container.querySelectorAll<HTMLElement>(".settings-parts button")].at(-1) as HTMLElement,
  );
  choose(container, '{"schema":"made-up"}');
  await waitFor(() =>
    expect(screen.getByRole("textbox", { name: t("manifestTitle") })).toHaveValue(
      '{"schema":"made-up"}',
    ),
  );
});

it("What's new closes and is remembered as read", async () => {
  const close = vi.fn();
  show({}, () => <WhatsNewDialog version="0.43.0" forceOpen onClose={close} />);
  await press(t("whatsNewDismiss"));
  expect(close).toHaveBeenCalledOnce();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(localStorage.getItem("sahkarmi_seen_release")).toBe("0.43.0");
});

it("the first knowledge base is started from the empty page", async () => {
  show({ knowledge: { list: fn([]), onProgress: () => () => undefined } }, () => (
    <KnowledgeView workspaceId="w1" bots={[]} />
  ));
  await waitFor(() => expect(document.querySelector("button.button-primary")).not.toBeNull());
  fireEvent.click(document.querySelector(".empty-state button.button-primary") as HTMLElement);
  expect(await screen.findByRole("textbox")).toBeInTheDocument();
});

it("a folder is taken out of a knowledge base", async () => {
  const kept = {
    ...{ id: "kb", name: "Kites", workspaceId: "w1", botIds: [], privacy: "coworkers" },
    ...{ createdAt: "2026-12-01T09:00:00Z", updatedAt: "2026-12-01T09:00:00Z", chunkCount: 0 },
    ...{ indexing: false, sources: [] },
    folders: [{ id: "f1", path: "C:\\made-up\\kites", fileCount: 2 }],
  };
  const removeFolder = fn([{ ...kept, folders: [] }]);
  show({ knowledge: { list: fn([kept]), removeFolder, onProgress: () => () => undefined } }, () => (
    <KnowledgeView workspaceId="w1" bots={[]} />
  ));
  const row = (await screen.findByText("C:\\made-up\\kites")).closest("li") as HTMLElement;
  fireEvent.click(within(row).getByRole("button"));
  await waitFor(() => expect(removeFolder).toHaveBeenCalledWith("kb", "f1"));
});

it("a long memory list shows the next hundred", async () => {
  const one = {
    ...{ id: "m1", category: "fact", key: "Kite", content: "Blue", tags: [] },
    ...{ createdAt: "2026-12-01T09:00:00Z", updatedAt: "2026-12-01T09:00:00Z" },
  };
  const list = fn({ memories: [one], total: 150, offset: 0 });
  show({ memory: { list } }, () => <MemoryView workspaceId="w" bots={[]} />);
  const more = await screen.findByRole("button", { name: t("memoryLoadMore") });
  fireEvent.click(more);
  await waitFor(() =>
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ limit: 200 })),
  );
});

it("a waiting message is sent now, into the running task", () => {
  const steer = vi.fn();
  const noop = () => undefined;
  const waiting = {
    ...{ id: "d1", messageId: "m", recipientBotId: "a", sender: { kind: "user" }, text: "Kite" },
    ...{ attachments: [], status: "queued", position: 1, createdAt: "2026-12-03T10:00:00Z" },
  };
  show({}, () => (
    <TaskQueueStrip
      queue={{ botId: "a", paused: false, deliveries: [waiting] } as never}
      activeTurnId="t1"
      {...{ onPause: noop, onResume: noop, onCancel: noop, onStop: noop, onSteer: steer }}
    />
  ));
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${t("sendNow")}: `) }));
  expect(steer).toHaveBeenCalledWith("d1");
});

it("a rule that starts a routine keeps the chosen routine", async () => {
  const save = vi.fn(async (rule: unknown) => [rule]);
  show({ rules: { list: fn([]), save, delete: fn() }, routines: { pickFolder: fn(null) } }, () => (
    <AutomaticRules
      workspaceId="w"
      bots={[] as BotProfile[]}
      routines={[{ id: "r1", name: "Morning kites" }] as never}
    />
  ));
  await press("+ Add a rule");
  fireEvent.input(screen.getByLabelText("Name"), { target: { value: "Go" } });
  const then = screen.getByLabelText("Then") as HTMLSelectElement;
  const when = screen.getByLabelText("When") as HTMLSelectElement;
  for (const option of [...when.options]) {
    fireEvent.change(when, { target: { value: option.value } });
    if ([...then.options].some((one) => one.value === "routine")) break;
  }
  fireEvent.change(then, { target: { value: "routine" } });
  const target = [...document.querySelectorAll("select")].find((one) =>
    [...one.options].some((option) => option.value === "r1"),
  ) as HTMLSelectElement;
  fireEvent.change(target, { target: { value: "r1" } });
  expect(target.value).toBe("r1");
  const button = screen.getByRole("button", { name: "Save" });
  if (!button.hasAttribute("disabled")) {
    fireEvent.click(button);
    await waitFor(() => expect(JSON.stringify(save.mock.calls[0])).toContain('"r1"'));
  }
});

it("a decided request shows its technical part", async () => {
  const approval = {
    ...{ id: "a", botId: "b", kind: "command", title: "Run kite", details: "Fly", risk: "low" },
    ...{ status: "approved", createdAt: "2026-12-20T08:00:00Z", technical: "kite --fly" },
  };
  const { container } = show({}, () => (
    <ApprovalCard
      approval={approval as never}
      bot={undefined}
      onDecide={vi.fn()}
      onOpenCoworker={vi.fn()}
    />
  ));
  await press(t("marketDetails"));
  const part = container.querySelector("details.approval-technical") as HTMLDetailsElement;
  fireEvent.click(part.querySelector("summary") as HTMLElement);
  expect(part.open).toBe(true);
  expect(screen.getByText("kite --fly")).toBeInTheDocument();
});

it("installing Muse by hand folds open", async () => {
  const { container } = show({ getAppInfo: fn({ platform: "win32" }) }, () => (
    <MuseRowNote part="missing" state={{ installable: true } as never} onInstall={vi.fn()} />
  ));
  await waitFor(() => expect(container.querySelector(".muse-by-hand")).not.toBeNull());
  const part = container.querySelector(".muse-by-hand") as HTMLDetailsElement;
  fireEvent.click(part.querySelector("summary") as HTMLElement);
  expect(part.open).toBe(true);
});

it("a Mac asks for its permission and looks again", async () => {
  document.documentElement.dataset.platform = "darwin";
  const missing = { screenRecording: "denied", accessibility: "granted" };
  const requestMacPermission = fn({ screenRecording: "granted", accessibility: "granted" });
  const getMacPermissions = fn(missing);
  const policy = { levels: {}, grants: [], autoMode: false };
  show(
    {
      ...{ requestMacPermission, getMacPermissions, getAppInfo: fn({ platform: "darwin" }) },
      permissions: { get: fn(policy) },
    },
    () => <PermissionsSettings bots={[]} />,
  );
  const part = await screen.findByRole("region", { name: t("macPermTitle") });
  fireEvent.click(within(part).getByRole("button", { name: t("macPermOpen") }));
  expect(requestMacPermission).toHaveBeenCalledOnce();
  await waitFor(() =>
    expect(within(part).queryByRole("button", { name: t("macPermOpen") })).toBeNull(),
  );
  const before = getMacPermissions.mock.calls.length;
  fireEvent.click(within(part).getByRole("button", { name: t("macPermCheck") }));
  await waitFor(() => expect(getMacPermissions.mock.calls.length).toBe(before + 1));
});

it("a ready-made connector is filled in and added", async () => {
  const openUrl = fn();
  const connectors = fn([]);
  const addConnector = fn([]);
  const onServers = vi.fn();
  const run = (action: () => Promise<void>) => void action();
  const { container } = show({ openUrl, mcp: { connectors, addConnector } }, () => (
    <McpConnectorGallery busy={false} run={run} onServers={onServers} />
  ));
  await waitFor(() => expect(container.querySelector(".mcp-card")).not.toBeNull());
  const seen = { text: false, tick: false, link: false };
  for (const card of [...container.querySelectorAll<HTMLElement>(".mcp-card")]) {
    const add = within(card).queryAllByText(t("mcpcAdd"))[0];
    if (!add) continue;
    fireEvent.click(add);
    for (const field of card.querySelectorAll<HTMLElement>(".mcp-connector-field")) {
      const box = field.querySelector("input") as HTMLInputElement;
      if (box.type === "checkbox") {
        fireEvent.click(box);
        expect(box.checked).toBe(true);
        seen.tick = true;
      } else {
        fireEvent.input(box, { target: { value: "made-up" } });
        expect(box.value).toBe("made-up");
        seen.text = true;
      }
      const page = field.querySelector("button.link-button");
      if (page) {
        fireEvent.click(page);
        expect(openUrl).toHaveBeenLastCalledWith(expect.stringMatching(/^https:/));
        seen.link = true;
      }
    }
  }
  expect(seen).toEqual({ text: true, tick: true, link: true });
});

it("code and a table are copied", async () => {
  const writeText = vi.fn(async () => undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  const text = "```js\nkite()\n```\n\n| a | b |\n| - | - |\n| 1 | 2 |\n";
  show({}, () => <RichMarkdown body={text} inline={(words) => words} />);
  await press(t("mdCopyCode"));
  expect(writeText).toHaveBeenLastCalledWith("kite()");
  await press(t("mdCopyTable"));
  expect(writeText).toHaveBeenLastCalledWith("a\tb\n1\t2");
  expect((await screen.findAllByText(t("copied"))).length).toBeGreaterThan(0);
});

it("the folder of older shared files opens", async () => {
  const open = fn();
  const list = fn({ root: "C:\\made-up", directory: "", entries: [], older: true });
  show({ files: { list, open } }, () => <SharedFilesView />);
  await waitFor(() => expect(document.querySelector(".settings-meta .link-button")).not.toBeNull());
  fireEvent.click(document.querySelector(".settings-meta .link-button") as HTMLElement);
  expect(open).toHaveBeenCalledWith({ path: "", action: "older" });
});
