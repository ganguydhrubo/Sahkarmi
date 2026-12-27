import { fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { FeatureState, WorkspaceState } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { applyFeatures } from "../features";
import { t } from "../i18n";
import { noteRailState, resetRailMemory } from "../rail-memory";
import { AppNavigation, preloadSidebarDialogs, Sidebar, SidebarToggleIcon } from "./Sidebar";

type SidebarArgs = Parameters<typeof Sidebar>[0];

function coworker(id: string, name: string, extra: Partial<BotProfile> = {}): BotProfile {
  return {
    id,
    workspaceId: "ws-a",
    name,
    role: "",
    description: "",
    notifications: true,
    model: "gpt-5.5",
    reasoningEffort: "medium",
    threadId: null,
    accent: "neutral",
    avatarShape: "circle",
    avatarColor: "black",
    time: "",
    preview: "",
    ...extra,
  } as BotProfile;
}

const crew: BotProfile[] = [
  coworker("c-ravi", "Ravi Ledger", { role: "Bookkeeper", preview: "Invoices reconciled" }),
  coworker("c-mina", "Mina Draft", { role: "Copywriter", preview: "Wrote the launch email" }),
  coworker("c-tara", "Tara Scout", { role: "Researcher", preview: "Pricing table ready" }),
];

const teams: WorkspaceState = {
  activeWorkspaceId: "ws-a",
  workspaces: [{ id: "ws-a", name: "Studio", createdAt: "" }],
  folders: [],
};

function mount(overrides: Partial<SidebarArgs> = {}) {
  const handlers = {
    onSelectBot: vi.fn(),
    onCreateBot: vi.fn(),
    onEditBot: vi.fn(),
    onDeleteBot: vi.fn(async () => undefined),
    onSelectView: vi.fn(),
    onSelectWorkspace: vi.fn(),
    onCreateWorkspace: vi.fn(async () => undefined),
    onRenameWorkspace: vi.fn(async () => undefined),
    onCollapse: vi.fn(),
  };
  const props: SidebarArgs = {
    bots: crew,
    activeBotId: "c-mina",
    view: "coworker",
    appInfo: null,
    workspaces: teams,
    statuses: {},
    unread: {},
    pendingApprovals: 0,
    ...handlers,
    ...overrides,
  };
  const result = render(() => <Sidebar {...props} />);
  return { ...handlers, ...overrides, result };
}

/** A coworker's row (not its Message / ⋯ buttons, which also carry the name). */
const row = (name: RegExp) => {
  const rows = screen
    .getAllByRole("button", { name })
    .filter((b) => b.classList.contains("team-row"));
  if (rows.length !== 1) throw new Error(`expected one row for ${name}, found ${rows.length}`);
  return rows[0] as HTMLElement;
};
const rowOrNull = (name: RegExp) =>
  screen.queryAllByRole("button", { name }).find((b) => b.classList.contains("team-row")) ?? null;
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

beforeAll(async () => {
  // The footer asks a once-only question through the preload bridge; give it an empty one.
  window.sahkarmi = {} as unknown as typeof window.sahkarmi;
  // The click-only dialogs load lazily; load them first so they open at once here too.
  await preloadSidebarDialogs();
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("SidebarToggleIcon", () => {
  it("is a decorative svg with the toggle icon class", () => {
    const { container } = render(() => <SidebarToggleIcon />);
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.getAttribute("class")).toContain("sidebar-toggle-icon");
    expect(svg?.getAttribute("viewBox")).toBe("0 0 20 20");
  });
});

describe("sidebar frame and hide button", () => {
  it("is a complementary region with the id the hide button controls", () => {
    const { onCollapse } = mount();
    const aside = screen.getByRole("complementary", { name: "Your team" });
    expect(aside.id).toBe("bot-sidebar");
    const hide = screen.getByRole("button", { name: "Hide sidebar" });
    expect(hide).toHaveAttribute("aria-controls", "bot-sidebar");
    expect(hide).toHaveAttribute("aria-expanded", "true");
    expect(hide).toHaveAttribute("title", "Hide sidebar");
    expect(hide.classList.contains("sidebar-toggle-button")).toBe(true);
    expect(hide.classList.contains("no-drag")).toBe(true);
    expect(hide.querySelector("svg.sidebar-toggle-icon")).not.toBeNull();
    fireEvent.click(hide);
    expect(onCollapse).toHaveBeenCalledTimes(1);
  });

  it("carries the app version for screen readers only when app info is known", () => {
    mount();
    expect(screen.queryByTestId("app-version")).toBeNull();
    document.body.innerHTML = "";
    mount({ appInfo: { version: "4.5.6", platform: "win32" } as SidebarArgs["appInfo"] });
    const version = screen.getByTestId("app-version");
    expect(version.textContent).toBe("Version 4.5.6 · win32");
    expect(version.classList.contains("sr-only")).toBe(true);
  });
});

describe("search field", () => {
  it("is a labelled search box", () => {
    mount();
    const box = screen.getByRole("searchbox", { name: "Search team" });
    expect(box).toHaveAttribute("placeholder", "Search team");
    expect(box.closest("label")?.classList.contains("search-field")).toBe(true);
  });

  it("matches name, job and last message, ignoring case and outer spaces", () => {
    mount();
    const box = screen.getByRole("searchbox", { name: "Search team" });
    fireEvent.input(box, { target: { value: "  LAUNCH " } });
    expect(row(/Mina Draft/)).toBeInTheDocument();
    expect(rowOrNull(/Ravi Ledger/)).toBeNull();
    fireEvent.input(box, { target: { value: "researcher" } });
    expect(row(/Tara Scout/)).toBeInTheDocument();
    expect(rowOrNull(/Mina Draft/)).toBeNull();
    fireEvent.input(box, { target: { value: "ravi" } });
    expect(row(/Ravi Ledger/)).toBeInTheDocument();
  });

  it("says No matches when nothing fits, and shows everyone again when cleared", () => {
    mount();
    const box = screen.getByRole("searchbox", { name: "Search team" });
    fireEvent.input(box, { target: { value: "zzz-nobody" } });
    expect(screen.getByText("Nothing matched.")).toBeInTheDocument();
    fireEvent.input(box, { target: { value: "" } });
    expect(row(/Ravi Ledger/)).toBeInTheDocument();
    expect(row(/Tara Scout/)).toBeInTheDocument();
  });
});

describe("coworker row", () => {
  it("names the coworker, job and status, and selects on click", () => {
    const { onSelectBot } = mount({ statuses: { "c-ravi": "working" } });
    const ravi = row(/Ravi Ledger/);
    expect(ravi.classList.contains("bot-row")).toBe(true);
    expect(ravi.getAttribute("aria-label")).toMatch(/^Ravi Ledger, Bookkeeper, \S/);
    fireEvent.click(ravi);
    expect(onSelectBot).toHaveBeenCalledWith("c-ravi");
  });

  it("falls back to the new-coworker label when there is no job", () => {
    mount({ bots: [coworker("c-x", "Xia")] });
    expect(row(/Xia/).getAttribute("aria-label")).toMatch(/^Xia, New coworker, /);
  });

  it("is pressed only for the open coworker while the coworker view shows", () => {
    mount();
    const mina = row(/Mina Draft/);
    expect(mina).toHaveAttribute("aria-pressed", "true");
    expect(mina.classList.contains("bot-row-active")).toBe(true);
    expect(row(/Ravi Ledger/)).toHaveAttribute("aria-pressed", "false");
    document.body.innerHTML = "";
    mount({ view: "tasks" });
    expect(row(/Mina Draft/)).toHaveAttribute("aria-pressed", "false");
    expect(row(/Mina Draft/).classList.contains("bot-row-active")).toBe(false);
  });

  it("shows avatar, heading, time, job, unread count and CEO tag", () => {
    mount({
      bots: [coworker("c-ravi", "Ravi Ledger", { role: "Bookkeeper", time: "9:41" })],
      unread: { "c-ravi": 3 },
      workspaces: {
        ...teams,
        workspaces: [{ id: "ws-a", name: "Studio", createdAt: "", ceoBotId: "c-ravi" }],
      },
    });
    const ravi = row(/Ravi Ledger/);
    expect(ravi.querySelector(".bot-row-avatar")).not.toBeNull();
    expect(ravi.querySelector(".bot-row-copy .bot-row-heading strong")?.textContent).toBe(
      "Ravi Ledger",
    );
    expect(ravi.querySelector("time.bot-row-time")?.textContent).toBe("9:41");
    expect(ravi.querySelector(".team-row-job")?.textContent).toBe("Bookkeeper");
    const badge = ravi.querySelector(".team-row-unread");
    expect(badge?.textContent).toBe("3");
    expect(badge?.getAttribute("aria-hidden")).toBe("true");
    expect(ravi.querySelector(".team-row-ceo")?.textContent).toBe("CEO");
  });

  it("shows a crew robot as its still frame, never a looping image", () => {
    mount({ bots: [coworker("c-pub", "Pia Post", { avatarModel: "publisher" })] });
    const images = Array.from(row(/Pia Post/).querySelectorAll("img"));
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) expect(image.getAttribute("src")).toMatch(/-still\.webp$/);
  });

  it("hides the time when it is empty or 'now'", () => {
    mount({ bots: [coworker("c-n", "Nova", { time: "now" })] });
    expect(row(/Nova/).querySelector("time")).toBeNull();
  });

  it("shows the plan step instead of the last message", () => {
    mount({
      bots: [coworker("c-p", "Pia", { preview: "old message" })],
      planLines: { "c-p": "Step 2 of 4: drafting" },
    });
    const line = row(/Pia/).querySelector(".team-row-role");
    expect(line?.getAttribute("title")).toBe("Step 2 of 4: drafting");
    expect(line?.classList.contains("team-row-plan")).toBe(true);
  });

  it("falls back to last message, then job, then a dash", () => {
    mount({
      bots: [
        coworker("c-1", "One", { preview: "hello there" }),
        coworker("c-2", "Two", { role: "Analyst" }),
        coworker("c-3", "Three"),
      ],
    });
    expect(row(/^One/).querySelector(".team-row-role")?.getAttribute("title")).toBe("hello there");
    expect(row(/^Two/).querySelector(".team-row-role")?.getAttribute("title")).toBe("Analyst");
    expect(
      row(/^Three/)
        .querySelector(".team-row-role")
        ?.getAttribute("title"),
    ).toBe("—");
  });
});

describe("coworker actions menu", () => {
  it("opens on right click at the pointer and marks the row", () => {
    mount();
    fireEvent.contextMenu(row(/Ravi Ledger/), { clientX: 60, clientY: 70 });
    const menu = screen.getByRole("menu", { name: "Edit coworker" });
    expect(menu.classList.contains("bot-context-menu")).toBe(true);
    expect(menu.style.left).toBe("60px");
    expect(menu.style.top).toBe("70px");
    expect(row(/Ravi Ledger/).classList.contains("bot-row-menu-open")).toBe(true);
  });

  it("gives every item one outlined icon, so all words start on one edge", () => {
    mount({ onShareBot: vi.fn(), onMarkUnread: vi.fn(), onSetBotMuted: vi.fn() });
    fireEvent.contextMenu(row(/Ravi Ledger/), { clientX: 60, clientY: 70 });
    const items = [...screen.getByRole("menu").querySelectorAll('[role="menuitem"]')];
    expect(items.length).toBeGreaterThan(7);
    for (const item of items) {
      const icons = [...item.querySelectorAll("svg")];
      expect(icons, item.textContent ?? "").toHaveLength(1);
      // Without this class an icon falls back to a big solid black shape.
      expect(icons[0]?.classList.contains("bot-context-icon"), item.textContent ?? "").toBe(true);
    }
  });

  it("keeps the menu inside the window", () => {
    mount();
    fireEvent.contextMenu(row(/Ravi Ledger/), { clientX: 99_999, clientY: 99_999 });
    const menu = screen.getByRole("menu", { name: "Edit coworker" });
    expect(menu.style.left).toBe(`${window.innerWidth - 190}px`);
    expect(menu.style.top).toBe(`${window.innerHeight - 116}px`);
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.contextMenu(row(/Ravi Ledger/), { clientX: -40, clientY: 2 });
    const again = screen.getByRole("menu", { name: "Edit coworker" });
    expect(again.style.left).toBe("8px");
    expect(again.style.top).toBe("8px");
  });

  it("opens from the keyboard with the menu key or Shift+F10 and focuses the first item", async () => {
    mount();
    const ravi = row(/Ravi Ledger/);
    fireEvent.keyDown(ravi, { key: "Enter" });
    fireEvent.keyDown(ravi, { key: "F10" });
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.keyDown(ravi, { key: "ContextMenu" });
    expect(screen.getByRole("menu", { name: "Edit coworker" })).toBeInTheDocument();
    await nextFrame();
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Open chat" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.keyDown(ravi, { key: "F10", shiftKey: true });
    expect(screen.getByRole("menu", { name: "Edit coworker" })).toBeInTheDocument();
  });

  it("edits the coworker and closes", () => {
    const { onEditBot } = mount();
    fireEvent.contextMenu(row(/Tara Scout/), { clientX: 10, clientY: 10 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Edit coworker" }));
    expect(onEditBot).toHaveBeenCalledWith("c-tara");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("only offers mark-unread, mute and clear when the app handles them", () => {
    mount();
    fireEvent.contextMenu(row(/Ravi Ledger/), { clientX: 10, clientY: 10 });
    const items = screen.getAllByRole("menuitem").map((item) => item.textContent);
    expect(items).toEqual([
      "Open chat",
      "Edit coworker",
      "Pin to top",
      t("moveUp"),
      t("moveDown"),
      "Delete coworker",
    ]);
  });

  it("marks a chat unread", () => {
    const onMarkUnread = vi.fn();
    mount({ onMarkUnread });
    fireEvent.contextMenu(row(/Ravi Ledger/), { clientX: 10, clientY: 10 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Mark as unread" }));
    expect(onMarkUnread).toHaveBeenCalledWith("c-ravi");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("mutes a coworker that notifies, and unmutes a muted one", () => {
    const onSetBotMuted = vi.fn();
    mount({
      onSetBotMuted,
      bots: [coworker("c-on", "Loud"), coworker("c-off", "Quiet", { notifications: false })],
    });
    fireEvent.contextMenu(row(/Loud/), { clientX: 10, clientY: 10 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Mute this coworker" }));
    expect(onSetBotMuted).toHaveBeenLastCalledWith("c-on", true);
    fireEvent.contextMenu(row(/Quiet/), { clientX: 10, clientY: 10 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Unmute this coworker" }));
    expect(onSetBotMuted).toHaveBeenLastCalledWith("c-off", false);
  });

  it("clears a chat only on the second press, and alerts the reason on failure", async () => {
    const onClearChat = vi.fn(async () => {
      throw new Error("Busy right now");
    });
    const alert = vi.spyOn(window, "alert").mockImplementation(() => undefined);
    mount({ onClearChat });
    fireEvent.contextMenu(row(/Ravi Ledger/), { clientX: 10, clientY: 10 });
    const clear = screen.getByRole("menuitem", { name: "Clear this chat" });
    expect(clear.classList.contains("bot-context-danger")).toBe(true);
    fireEvent.click(clear);
    expect(onClearChat).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("menuitem", { name: "Press again to clear" }));
    expect(onClearChat).toHaveBeenCalledWith("c-ravi");
    expect(screen.queryByRole("menu")).toBeNull();
    await waitFor(() => expect(alert).toHaveBeenCalledWith("Busy right now"));
  });

  it("moves a coworker into a folder of its own workspace, or out of folders", async () => {
    const onSetBotFolder = vi.fn(async () => undefined);
    mount({
      onSetBotFolder,
      workspaces: {
        ...teams,
        workspaces: [...teams.workspaces, { id: "ws-b", name: "Other", createdAt: "" }],
        folders: [
          { id: "f-1", workspaceId: "ws-a", name: "Clients", parentId: null },
          { id: "f-2", workspaceId: "ws-b", name: "Elsewhere", parentId: null },
        ] as WorkspaceState["folders"],
      },
    });
    fireEvent.contextMenu(row(/Ravi Ledger/), { clientX: 10, clientY: 10 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Move to folder…" }));
    const menu = screen.getByRole("menu", { name: "Edit coworker" });
    expect(within(menu).queryByRole("menuitem", { name: "Edit coworker" })).toBeNull();
    expect(within(menu).queryByRole("menuitem", { name: "Elsewhere" })).toBeNull();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Clients" }));
    await waitFor(() => expect(onSetBotFolder).toHaveBeenCalledWith("c-ravi", "f-1"));
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.contextMenu(row(/Ravi Ledger/), { clientX: 10, clientY: 10 });
    expect(screen.getByRole("menuitem", { name: "Edit coworker" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "Move to folder…" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "No folder" }));
    await waitFor(() => expect(onSetBotFolder).toHaveBeenLastCalledWith("c-ravi", null));
  });

  it("closes on Escape, on a press elsewhere and when the window loses focus", () => {
    mount();
    fireEvent.contextMenu(row(/Ravi Ledger/), { clientX: 10, clientY: 10 });
    const menu = screen.getByRole("menu");
    fireEvent.pointerDown(menu);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.pointerDown(window);
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.contextMenu(row(/Ravi Ledger/), { clientX: 10, clientY: 10 });
    fireEvent.blur(window);
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.contextMenu(row(/Ravi Ledger/), { clientX: 10, clientY: 10 });
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("delete confirmation", () => {
  /** The dialog loads on first use, so the test waits for it to open. */
  async function openDelete(name: RegExp) {
    fireEvent.contextMenu(row(name), { clientX: 10, clientY: 10 });
    const item = screen.getByRole("menuitem", { name: "Delete coworker" });
    expect(item.classList.contains("bot-context-danger")).toBe(true);
    fireEvent.click(item);
    await screen.findByRole("alertdialog");
  }

  it("asks with an alert dialog that names the coworker", async () => {
    mount();
    await openDelete(/Mina Draft/);
    expect(screen.queryByRole("menu")).toBeNull();
    const dialog = screen.getByRole("alertdialog", { name: "Delete Mina Draft?" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("aria-labelledby", "bot-delete-title");
    expect(dialog).toHaveAttribute("aria-describedby", "bot-delete-description");
    expect(dialog.classList.contains("bot-delete-dialog")).toBe(true);
    expect(document.getElementById("bot-delete-description")?.textContent).toContain(
      "removes the coworker",
    );
    expect(dialog.parentElement?.classList.contains("bot-delete-backdrop")).toBe(true);
  });

  it("Cancel and Escape back out without deleting", async () => {
    const { onDeleteBot } = mount();
    await openDelete(/Mina Draft/);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await openDelete(/Mina Draft/);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onDeleteBot).not.toHaveBeenCalled();
  });

  it("a press on the backdrop closes, a press inside does not", async () => {
    mount();
    await openDelete(/Mina Draft/);
    const dialog = screen.getByRole("alertdialog");
    fireEvent.pointerDown(dialog);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    fireEvent.pointerDown(dialog.parentElement as HTMLElement);
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("deletes, showing a busy state, then closes", async () => {
    let finish: () => void = () => undefined;
    const onDeleteBot = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    mount({ onDeleteBot });
    await openDelete(/Mina Draft/);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onDeleteBot).toHaveBeenCalledWith("c-mina");
    const busy = await screen.findByRole("button", { name: "Deleting…" });
    expect(busy).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    fireEvent.click(busy);
    expect(onDeleteBot).toHaveBeenCalledTimes(1);
    finish();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  });

  it("keeps the dialog open with the error when deleting fails", async () => {
    const onDeleteBot = vi.fn(async () => {
      throw new Error("Disk is locked");
    });
    mount({ onDeleteBot });
    await openDelete(/Ravi Ledger/);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const error = await waitFor(() => {
      const found = document.querySelector(".bot-delete-error");
      expect(found).not.toBeNull();
      return found as HTMLElement;
    });
    expect(error.textContent).toBe("Disk is locked");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).not.toBeDisabled();
  });

  it("clears an old delete error when the menu opens again", async () => {
    const onDeleteBot = vi.fn(async () => {
      throw new Error("nope");
    });
    mount({ onDeleteBot });
    await openDelete(/Ravi Ledger/);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(document.querySelector(".bot-delete-error")).not.toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await openDelete(/Ravi Ledger/);
    expect(document.querySelector(".bot-delete-error")).toBeNull();
  });
});

describe("the living team rail (owner, 18 Dec)", () => {
  const order = () =>
    [...document.querySelectorAll(".team-row")].map(
      (row) => (row.getAttribute("aria-label") ?? "").split(",")[0],
    );

  it("puts who needs the owner first, then who is working, then everyone as before", () => {
    mount({ statuses: { "c-tara": "waiting", "c-mina": "working" } });
    expect(order()).toEqual(["Tara Scout", "Mina Draft", "Ravi Ledger"]);
  });

  it("keeps a pinned coworker on top, and the pin outlives a restart", () => {
    window.localStorage.clear();
    mount();
    fireEvent.contextMenu(row(/Tara Scout/), { clientX: 10, clientY: 10 });
    fireEvent.click(screen.getByRole("menuitem", { name: "Pin to top" }));
    expect(order()[0]).toBe("Tara Scout");
    expect(JSON.parse(window.localStorage.getItem("sahkarmi:pinned-coworkers") ?? "[]")).toEqual([
      "c-tara",
    ]);
  });

  it("offers Stop on a working coworker's row and stops only that one", () => {
    const onStopBot = vi.fn();
    mount({ statuses: { "c-mina": "working" }, onStopBot });
    expect(screen.queryByRole("button", { name: "Stop Ravi Ledger" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Stop Mina Draft" }));
    expect(onStopBot).toHaveBeenCalledWith("c-mina");
    expect(onStopBot).toHaveBeenCalledTimes(1);
  });
});

describe("each workspace's own Rename and Delete (A12)", () => {
  it("deletes a workspace from its row in the switcher, moving its coworkers", async () => {
    const onDeleteWorkspace = vi.fn(async () => undefined);
    mount({
      onDeleteWorkspace,
      workspaces: {
        ...teams,
        workspaces: [...teams.workspaces, { id: "ws-b", name: "Other", createdAt: "" }],
      },
    });
    fireEvent.click(document.querySelector(".workspace-button") as HTMLElement);
    fireEvent.click(screen.getByRole("menuitem", { name: `${t("deleteWorkspace")}: Other` }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: t("deleteWorkspace") }));
    fireEvent.click(within(dialog).getByRole("button", { name: t("deleteWorkspaceConfirm") }));
    await waitFor(() =>
      expect(onDeleteWorkspace).toHaveBeenCalledWith({
        workspaceId: "ws-b",
        moveCoworkersTo: "ws-a",
      }),
    );
  });

  it("says why the last workspace cannot be deleted, and renames from the row", async () => {
    const onDeleteWorkspace = vi.fn(async () => undefined);
    mount({ onDeleteWorkspace });
    fireEvent.click(document.querySelector(".workspace-button") as HTMLElement);
    expect(screen.getByRole("menuitem", { name: `${t("renameWorkspace")}: Studio` })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: `${t("deleteWorkspace")}: Studio` }));
    expect(await screen.findByText(t("deleteWorkspaceOnlyOne"))).toBeInTheDocument();
    expect(onDeleteWorkspace).not.toHaveBeenCalled();
  });
});

describe("moving a coworker up or down (A12)", () => {
  const names = () =>
    screen
      .getAllByRole("button")
      .filter((button) => button.classList.contains("team-row"))
      .map((button) => button.getAttribute("aria-label")?.split(",")[0]);

  beforeEach(() => {
    resetRailMemory();
    window.localStorage.removeItem("sahkarmi:team-order");
  });
  afterEach(() => {
    resetRailMemory();
    window.localStorage.removeItem("sahkarmi:team-order");
  });

  it("shows one state with an icon under each name, and waiting for memory is one (A14 row 3)", () => {
    const waiting = crew[0];
    mount({ navigation: <nav />, waitsForMemory: (botId: string) => botId === waiting.id });
    const line = row(new RegExp(waiting.name)).querySelector(".rail-line") as HTMLElement;
    expect(line).toHaveTextContent("Waiting for memory");
    expect(line.querySelector(".rail-state-icon")).not.toBeNull();
    fireEvent.contextMenu(row(new RegExp(waiting.name)), { clientX: 10, clientY: 10 });
    expect(screen.getByRole("menuitem", { name: "Open chat" })).toBeInTheDocument();
  });

  it("shows how many need the owner above the list, with no order of its own set (A14 row 4)", () => {
    mount({
      navigation: <nav />,
      statuses: { [crew[0].id]: "waiting" },
      pendingApprovals: 1,
    });
    expect(screen.getByRole("status")).toHaveTextContent("Needs you · 1");
  });

  it("counts the workspaces and offers a search only for a long list (A14 row 5)", () => {
    const list = (count: number) => ({
      activeWorkspaceId: "w0",
      workspaces: Array.from({ length: count }, (_, index) => ({
        id: `w${index}`,
        name: index === 12 ? "Kolkata Showroom" : `Office ${index}`,
        createdAt: "",
      })),
    });
    const few = mount({ workspaces: list(3) as never });
    fireEvent.click(screen.getByRole("button", { name: /^Workspace: / }));
    expect(screen.getByText("Workspaces · 3")).toBeInTheDocument();
    expect(screen.queryByRole("searchbox", { name: "Find a workspace" })).toBeNull();
    few.result.unmount();
    mount({ workspaces: list(13) as never });
    fireEvent.click(screen.getByRole("button", { name: /^Workspace: / }));
    fireEvent.input(screen.getByRole("searchbox", { name: "Find a workspace" }), {
      target: { value: "kolkata" },
    });
    expect(screen.getAllByRole("menuitemradio")).toHaveLength(1);
  });

  it("opens All features from the team's menu (A14 row 2)", async () => {
    const onOpenAllFeatures = vi.fn();
    mount({ navigation: <nav />, onOpenAllFeatures });
    fireEvent.click(screen.getByRole("button", { name: t("teamOptions") }));
    const dialog = await screen.findByRole("dialog", { name: t("teamOptions") });
    const row = within(dialog).getByText("All features").closest("li") as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Open" }));
    expect(onOpenAllFeatures).toHaveBeenCalled();
  });

  it("moves a coworker with Move up / Move down, and then a waiting row stays put", async () => {
    const view = mount();
    const before = names();
    const last = before.at(-1) as string;
    const expected = [...before.slice(0, -2), last, before.at(-2)];
    fireEvent.contextMenu(row(new RegExp(last)), { clientX: 10, clientY: 10 });
    fireEvent.click(screen.getByRole("menuitem", { name: t("moveUp") }));
    await waitFor(() => expect(names()).toEqual(expected));
    expect(JSON.parse(window.localStorage.getItem("sahkarmi:team-order") ?? "[]")).toHaveLength(3);
    view.result.unmount();

    // The row now at the bottom needs the owner: it does not jump up; a count shows instead.
    const bottom = crew.find((bot) => bot.name === expected.at(-1));
    mount({
      statuses: { [bottom?.id ?? ""]: "waiting" },
      pendingApprovals: 1,
      navigation: <nav />,
    });
    expect(names()).toEqual(expected);
    expect(screen.getByRole("status").textContent).toContain("1");
  });
});

describe("folder menu", () => {
  it("moves and deletes the folder it was opened for, with no error (59)", async () => {
    const onReorderFolder = vi.fn(async () => undefined);
    const onMoveFolder = vi.fn(async () => undefined);
    const onDeleteFolder = vi.fn(async () => undefined);
    mount({
      workspaces: {
        ...teams,
        folders: [
          { id: "f-desk", workspaceId: "ws-a", name: "Desk", parentId: null },
          { id: "f-shelf", workspaceId: "ws-a", name: "Shelf", parentId: "f-desk" },
        ],
      },
      onReorderFolder,
      onMoveFolder,
      onDeleteFolder,
    });
    const press = async (item: string) => {
      const menus = screen.getAllByRole("button", { name: t("folderMenu") });
      fireEvent.click(menus.at(-1) as HTMLElement);
      fireEvent.click(await screen.findByRole("menuitem", { name: item }));
      await waitFor(() => expect(screen.queryByRole("menuitem", { name: item })).toBeNull());
      expect(screen.queryByRole("alert")).toBeNull();
    };
    await press(t("moveUp"));
    expect(onReorderFolder).toHaveBeenLastCalledWith("f-shelf", "up");
    await press(t("moveDown"));
    expect(onReorderFolder).toHaveBeenLastCalledWith("f-shelf", "down");
    await press(t("moveOutOfFolder"));
    expect(onMoveFolder).toHaveBeenLastCalledWith("f-shelf", null);
    await press(t("deleteFolder"));
    expect(onDeleteFolder).toHaveBeenLastCalledWith("f-shelf");
  });
});

describe("Buttons that show only now and then", () => {
  it("a team without a CEO offers to choose one", async () => {
    window.sahkarmi = {
      approvals: { listAuthority: async () => [] },
    } as unknown as typeof window.sahkarmi;
    mount({ onSetCeo: vi.fn(async () => undefined) } as Partial<SidebarArgs>);
    fireEvent.click(screen.getByRole("button", { name: t("ceoChoose") }));
    expect(await screen.findByRole("dialog", { name: "Studio" })).toBeInTheDocument();
    window.sahkarmi = {} as unknown as typeof window.sahkarmi;
  });

  it("a finished part of a team job opens its coworker, and Dive opens for a row", () => {
    const now = Date.now();
    noteRailState({ "c-tara": "working", "c-ravi": "working" }, {}, now - 3000);
    const given = { kind: "writing", line: "Draft the offer", from: "c-tara" } as never;
    noteRailState({ "c-tara": "working", "c-ravi": "working" }, { "c-ravi": given }, now - 2000);
    noteRailState({ "c-tara": "working", "c-ravi": "idle" }, {}, now - 1000);
    const onHandsOn = vi.fn();
    const { onSelectBot } = mount({
      ...{ navigation: <nav />, onHandsOn, statuses: { "c-tara": "working" } },
    } as unknown as Partial<SidebarArgs>);
    fireEvent.click(screen.getByRole("button", { name: t("railTimelineOpen") }));
    expect(onSelectBot).toHaveBeenCalledWith("c-ravi");
    const dive = t("railHandsOn", { name: "Mina Draft" });
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${dive}`) }));
    expect(onHandsOn).toHaveBeenCalledWith("c-mina");
    resetRailMemory();
  });

  it("the mark on top of the icon menu shows the team", () => {
    applyFeatures([{ id: "simple-home", enabled: false } as FeatureState]);
    const onShowTeam = vi.fn();
    const { container } = render(() => (
      <AppNavigation
        view="home"
        pendingApprovals={0}
        onSelectView={vi.fn()}
        onShowTeam={onShowTeam}
      />
    ));
    fireEvent.click(container.querySelector(".app-rail-brand") as HTMLElement);
    expect(onShowTeam).toHaveBeenCalledOnce();
    applyFeatures([]);
  });
});
