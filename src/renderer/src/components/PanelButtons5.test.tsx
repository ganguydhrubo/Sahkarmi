import { cleanup, fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { createSignal, type JSX } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { ActivityView } from "./ActivityView";
import { AccessPicker } from "./AssignAccess";
import { MemoryFields } from "./MemoryFields";
import { MyChromeSettings } from "./MyChromeSettings";
import { PinnedMessages } from "./PinnedMessages";
import PreviewPane from "./PreviewPane";
import { CadencePicker, defaultCadenceDraft } from "./ScheduleControls";
import { SideQuestion } from "./SideQuestion";
import { SupportTicker } from "./SupportTicker";
import { TaskHistory } from "./TaskHistory";
import { WorkspaceTeamDialog } from "./WorkspaceTeamDialog";

// What each button of these panels really does, beyond answering the press.

const fn = (value?: unknown) => vi.fn(async (..._: unknown[]) => value);
const press = async (name: string | RegExp) =>
  fireEvent.click((await screen.findAllByRole("button", { name }))[0] as HTMLElement);
function show(api: Record<string, unknown>, view: () => JSX.Element) {
  Object.defineProperty(window, "sahkarmi", { configurable: true, writable: true, value: api });
  return render(view);
}
const writeText = vi.fn(async (_: string) => undefined);
beforeEach(() => {
  window.localStorage.clear();
  writeText.mockClear();
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, "sahkarmi");
});
const bots = [
  { id: "asha", name: "Asha", role: "Writer", workspaceId: "w1" },
  { id: "ravi", name: "Ravi", role: "Seller", workspaceId: "w1" },
] as BotProfile[];

it("who may use a thing: every tick is saved, and Cancel saves nothing", async () => {
  const save = vi.fn(async (_: unknown) => undefined);
  const close = vi.fn();
  const targets = { bots, workspaces: [{ id: "w1", name: "Shop", createdAt: "" }] } as never;
  const nobody = { everyone: false, ceo: false, botIds: [], workspaceIds: [], providers: [] };
  const open = () =>
    show({}, () => (
      <AccessPicker name="Kite" initial={nobody} targets={targets} onSave={save} onClose={close} />
    ));
  open();
  const ticks = screen.getAllByRole("checkbox") as HTMLInputElement[];
  for (const tick of ticks.slice(1)) fireEvent.click(tick);
  await press(t("assignSave"));
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(save.mock.calls[0]?.[0]).toMatchObject({
    ...{ everyone: false, ceo: true, botIds: ["asha", "ravi"], workspaceIds: ["w1"] },
    providers: expect.arrayContaining(["claude", "codex", "opencode"]),
  });
  cleanup();
  open();
  fireEvent.click(screen.getAllByRole("checkbox")[0] as HTMLElement);
  await press(t("assignCancel"));
  expect(save).toHaveBeenCalledOnce();
  expect(close).toHaveBeenCalledTimes(2);
  await press(t("assignSave"));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  expect(save.mock.calls[1]?.[0]).toMatchObject({ everyone: true });
});

it("a question on the side is asked, answered and closed", async () => {
  const sideAnswer = fn("Kites are red");
  show({ home: { sideAnswer } }, () => <SideQuestion bot={bots[0]} messages={[]} working />);
  await press(new RegExp(t("sideAskOpen")));
  const box = screen.getByPlaceholderText(t("sideAskPlaceholder"));
  fireEvent.input(box, { target: { value: "What colour?" } });
  await press(t("sideAskSend"));
  expect(await screen.findByText("Kites are red")).toBeInTheDocument();
  expect(sideAnswer).toHaveBeenCalledWith(
    expect.objectContaining({ question: "What colour?", coworkerName: "Asha" }),
  );
  expect(box).toHaveValue("");
  await press(t("sideAskClose"));
  expect(screen.queryByText("Kites are red")).toBeNull();
});

it("the permission log is narrowed, read again, saved as a file and cleared after a yes", async () => {
  const entry = (category: string, action: string, decision = "allowed") => ({
    ...{ at: "2026-12-20T08:00:00Z", botId: "asha", provider: "free", category, action },
    ...{ level: "ask", decision, reason: 'said "no"' },
  });
  const audit = fn([
    entry("research", "read kite.txt"),
    entry("money", "open kite page", "denied"),
  ]);
  const clearAudit = fn();
  let saved = "";
  const RealBlob = globalThis.Blob;
  vi.stubGlobal(
    "Blob",
    class extends RealBlob {
      constructor(parts: BlobPart[], options?: BlobPropertyBag) {
        super(parts, options);
        saved = String(parts[0]);
      }
    },
  );
  URL.createObjectURL = () => "blob:kite";
  URL.revokeObjectURL = () => undefined;
  const pressed = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const { container } = show({ permissions: { audit, clearAudit } }, () => (
    <ActivityView bots={bots} />
  ));
  await screen.findByText(/read kite.txt/);
  const kind = container.querySelector("select") as HTMLSelectElement;
  expect([...kind.options].map((option) => option.value)).toContain("research");
  fireEvent.change(kind, { target: { value: "research" } });
  expect(container.querySelectorAll(".activity-row")).toHaveLength(1);
  await press(t("activityExport"));
  expect(pressed).toHaveBeenCalledOnce();
  expect(saved.trimEnd().split("\r\n")).toHaveLength(2);
  expect(saved).toContain('"Asha"');
  expect(saved).toContain('"said ""no"""');
  await press(t("usageRefresh"));
  await waitFor(() => expect(audit).toHaveBeenCalledTimes(2));
  const sure = vi.spyOn(window, "confirm").mockReturnValue(false);
  await press(t("activityClear"));
  expect(clearAudit).not.toHaveBeenCalled();
  sure.mockReturnValue(true);
  await press(t("activityClear"));
  await waitFor(() => expect(clearAudit).toHaveBeenCalledOnce());
});

it("a pin opens, is copied, closes, and is unpinned", async () => {
  const unpin = vi.fn();
  const pin = { messageId: "m1", text: "# Kite prices\nRed 20", author: "bot" } as never;
  show({}, () => <PinnedMessages pins={[pin]} onUnpin={unpin} />);
  const chip = screen.getByRole("button", { name: "Kite prices" });
  fireEvent.click(chip);
  expect(chip).toHaveAttribute("aria-expanded", "true");
  await press(t("pinnedCopy"));
  expect(writeText).toHaveBeenCalledWith("# Kite prices\nRed 20");
  expect(await screen.findByText(t("pinnedCopied"))).toBeInTheDocument();
  await press(t("pinUnpin"));
  expect(unpin).toHaveBeenCalledWith(pin);
  expect(chip).toHaveAttribute("aria-expanded", "false");
});

it("the old tasks are searched, sorted out and opened", async () => {
  const task = (id: string, text: string, status: string) => ({
    ...{ id, messageId: `m-${id}`, recipientBotId: "asha", sender: { kind: "user" }, text },
    ...{ attachments: [], status, createdAt: "2026-12-20T08:00:00Z", error: null },
  });
  const open = vi.fn();
  const close = vi.fn();
  const list = [task("1", "Sell kites", "completed"), task("2", "Buy string", "failed")] as never;
  show({}, () => (
    <TaskHistory anchor={() => document.body} deliveries={list} onClose={close} onOpenTask={open} />
  ));
  const box = within(screen.getByRole("dialog"));
  fireEvent.input(box.getByRole("searchbox"), { target: { value: "string" } });
  expect(box.queryByText(/Sell kites/)).toBeNull();
  fireEvent.input(box.getByRole("searchbox"), { target: { value: "" } });
  const filters = box.getAllByRole("button").filter((one) => one.hasAttribute("aria-pressed"));
  fireEvent.click(filters[2] as HTMLElement);
  expect(filters[2]).toHaveAttribute("aria-pressed", "true");
  expect(box.queryByText(/Sell kites/)).toBeNull();
  fireEvent.click(box.getByText(/Buy string/));
  expect(open).toHaveBeenCalledWith("m-2");
  expect(close).toHaveBeenCalledOnce();
});

it("the support line opens its pages, and × puts it away and keeps it away", async () => {
  const openUrl = fn();
  const { container } = show({ openUrl }, () => <SupportTicker />);
  for (const one of [...container.querySelectorAll("button")].slice(0, -1)) {
    fireEvent.click(one);
    expect(openUrl).toHaveBeenLastCalledWith(expect.stringMatching(/^https:/));
  }
  await press(t("tickerHide"));
  expect(container.querySelector("button")).toBeNull();
  cleanup();
  expect(show({ openUrl }, () => <SupportTicker />).container.querySelector("button")).toBeNull();
});

it("my Chrome: folder, code and a new code", async () => {
  const state = (code: string) => ({ enabled: true, connected: false, code, folder: "C:\\x" });
  const myChrome = { status: fn(state("K-1")), newCode: fn(state("K-2")), openFolder: fn() };
  show({ myChrome }, () => <MyChromeSettings />);
  await press(t("myChromeOpenFolder"));
  expect(myChrome.openFolder).toHaveBeenCalledOnce();
  await press(t("myChromeCopy"));
  expect(writeText).toHaveBeenCalledWith("K-1");
  expect(await screen.findByRole("button", { name: t("myChromeCopied") })).toBeInTheDocument();
  await press(t("myChromeNewCode"));
  expect(await screen.findByText("K-2")).toBeInTheDocument();
});

it("a memory's extras are kept as they were written", () => {
  const [more, setMore] = createSignal<Record<string, unknown>>({});
  const { container } = show({}, () => (
    <MemoryFields more={more() as never} bots={bots} onChange={(next) => setMore({ ...next })} />
  ));
  const part = container.querySelector("details") as HTMLDetailsElement;
  fireEvent.click(part.querySelector("summary") as HTMLElement);
  expect(part.open).toBe(true);
  const [party, from, until, source] = container.querySelectorAll('input:not([type="checkbox"])');
  fireEvent.change(party as HTMLElement, { target: { value: " Mara Foods " } });
  fireEvent.change(from as HTMLElement, { target: { value: "2026-12-01" } });
  fireEvent.change(until as HTMLElement, { target: { value: "2026-12-31" } });
  fireEvent.change(source as HTMLElement, { target: { value: "A mail" } });
  fireEvent.click(container.querySelector('input[type="checkbox"]') as HTMLElement);
  fireEvent.change(container.querySelector("select") as HTMLElement, {
    target: { value: "coworker" },
  });
  expect(more()).toMatchObject({ reach: "coworker", reachId: "asha", unsure: true });
  fireEvent.change(container.querySelectorAll("select")[1] as HTMLElement, {
    target: { value: "ravi" },
  });
  expect(more()).toMatchObject({
    ...{ party: "Mara Foods", source: "A mail", reachId: "ravi" },
    ...{ validFrom: "2026-12-01", validUntil: "2026-12-31" },
  });
});

it("a day and a weekday for a plan are kept", () => {
  const [draft, setDraft] = createSignal({ ...defaultCadenceDraft(), kind: "once" as const });
  const { container } = show({}, () => (
    <CadencePicker draft={draft()} onChange={(next) => setDraft(next as never)} />
  ));
  fireEvent.input(container.querySelector('input[type="date"]') as HTMLElement, {
    target: { value: "2027-01-05" },
  });
  expect(draft().date).toBe("2027-01-05");
  setDraft({ ...draft(), kind: "weekly" as never });
  fireEvent.change(container.querySelector("select") as HTMLElement, { target: { value: "3" } });
  expect(draft().day).toBe(3);
});

it("the team's lead is chosen, a right to say yes is given and taken back", async () => {
  const given = { id: "g1", workspaceId: "w1", botId: "ravi", categories: ["files"] };
  const listAuthority = fn([]);
  const grantAuthority = fn([given]);
  const revokeAuthority = fn([]);
  const setCeo = fn();
  const state = {
    activeWorkspaceId: "w1",
    workspaces: [{ id: "w1", name: "Shop", createdAt: "", ceoBotId: "ravi" }],
  };
  const { container } = show(
    { approvals: { listAuthority, grantAuthority, revokeAuthority } },
    () => (
      <WorkspaceTeamDialog
        {...{ workspaces: state, bots, onClose: vi.fn(), onDelete: fn() as never }}
        onSetCeo={setCeo as never}
      />
    ),
  );
  const dialog = container.ownerDocument;
  fireEvent.change(screen.getByLabelText(t("workspaceCeo")), { target: { value: "asha" } });
  await waitFor(() => expect(setCeo).toHaveBeenCalledWith("w1", "asha"));
  fireEvent.click(dialog.querySelector('input[type="checkbox"]') as HTMLElement);
  await press(t("approvalAuthorityGrant"));
  await waitFor(() => expect(grantAuthority).toHaveBeenCalledOnce());
  await press(t("approvalAuthorityRevoke"));
  await waitFor(() => expect(revokeAuthority).toHaveBeenCalledOnce());
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: t("approvalAuthorityRevoke") })).toBeNull(),
  );
});

it("the file view: chosen from the list, another file, again, the newer one, closed", async () => {
  const file = (id: string, name: string) => ({ id, name, size: 10, mimeType: "text/plain" });
  const [a, b] = [file("a", "kite.txt"), file("b", "string.txt")];
  const select = vi.fn();
  const close = vi.fn();
  const preview = fn({ kind: "text", text: "Red kites" });
  const api = { agent: { previewDocument: preview } };
  const own = {
    ...{ files: [a, b] as never, coworker: "Asha", askedLink: null, onSelect: select },
    ...{ onAction: vi.fn(), onOpenLink: vi.fn(), onDismissLink: vi.fn(), onClose: close },
  };
  show(api, () => <PreviewPane {...own} file={null} newer={null} />);
  await press(/kite.txt/);
  expect(select).toHaveBeenLastCalledWith(a);
  cleanup();
  const { container } = show(api, () => (
    <PreviewPane {...own} file={a as never} newer={b as never} />
  ));
  const list = container.querySelector("select");
  if (list) {
    fireEvent.change(list, { target: { value: "b" } });
    expect(select).toHaveBeenLastCalledWith(b);
  }
  select.mockClear();
  const again = screen.getAllByRole("button", { name: t("previewReload") });
  fireEvent.click(again.at(-1) as HTMLElement);
  expect(select).toHaveBeenLastCalledWith(b);
  fireEvent.click(again[0] as HTMLElement);
  await press(t("previewMore"));
  expect(screen.getAllByRole("menuitem").length).toBeGreaterThan(0);
  await press(t("previewClose"));
  expect(close).toHaveBeenCalledOnce();
});
