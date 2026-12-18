import { render } from "@solidjs/testing-library";
import { createEffect, createRoot, createSignal } from "solid-js";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { CoworkerStatus } from "../../shared/ipc";
import { type BotView, createBotView } from "./bot-view";
import { Sidebar } from "./components/Sidebar";
import type { BotProfile } from "./data";
import { applyFeatures } from "./features";

function bot(id: string, name: string): BotProfile {
  return {
    id,
    name,
    role: "Helper",
    accent: "neutral",
    avatarShape: "circle",
    avatarColor: "black",
    time: "",
    preview: "",
    notifications: true,
  } as unknown as BotProfile;
}

const empty = (): BotView => ({ statuses: {}, unread: {}, planLines: {}, work: {} });

beforeAll(() => {
  window.sahkarmi = {} as unknown as typeof window.sahkarmi;
});
afterEach(() => applyFeatures([]));

describe("the per-coworker store (P1-11)", () => {
  it("re-runs only the coworker whose value changed", () => {
    const runs = { asha: 0, ravi: 0 };
    const [source, setSource] = createSignal<BotView>({
      ...empty(),
      statuses: { asha: "idle", ravi: "idle" },
      unread: { asha: 0, ravi: 2 },
    });
    // Effects first run once the root's setup returns, so the checks sit outside it.
    const dispose = createRoot((done) => {
      const view = createBotView(source);
      createEffect(() => {
        void view.statuses.asha;
        void view.unread.asha;
        runs.asha += 1;
      });
      createEffect(() => {
        void view.statuses.ravi;
        void view.unread.ravi;
        runs.ravi += 1;
      });
      return done;
    });
    expect(runs).toEqual({ asha: 1, ravi: 1 });
    // A new source object (as App builds one on every event) where only Asha changed.
    setSource({
      ...empty(),
      statuses: { asha: "working", ravi: "idle" },
      unread: { asha: 0, ravi: 2 },
    });
    expect(runs).toEqual({ asha: 2, ravi: 1 });
    dispose();
  });

  it("team list: a queue change for one coworker re-reads only that row", () => {
    const counts: Record<string, number> = {};
    /** Counts each row's read of its own status. */
    const counting = (statuses: Record<string, CoworkerStatus>) =>
      new Proxy(statuses, {
        get(target, key) {
          if (typeof key === "string") counts[key] = (counts[key] ?? 0) + 1;
          return Reflect.get(target, key);
        },
      });
    const [source, setSource] = createSignal<BotView>({
      ...empty(),
      statuses: { asha: "idle", ravi: "idle", tara: "idle" },
    });
    const view = createRoot(() => createBotView(source));
    const statuses = counting(view.statuses);
    // Only the props this check needs; the rest of the team list keeps its defaults.
    const props = {
      bots: [bot("asha", "Asha"), bot("ravi", "Ravi"), bot("tara", "Tara")],
      activeBotId: "asha",
      view: "coworker",
      appInfo: null,
      workspaces: { activeWorkspaceId: "", workspaces: [], folders: [] },
      statuses,
      unread: view.unread,
      planLines: view.planLines,
      work: view.work,
      pendingApprovals: 0,
      onSelectBot: vi.fn(),
      onCreateBot: vi.fn(),
      onEditBot: vi.fn(),
      onDeleteBot: vi.fn(async () => undefined),
      onSelectView: vi.fn(),
    } as unknown as Parameters<typeof Sidebar>[0];
    render(() => <Sidebar {...props} />);
    const rowOf = (name: string) =>
      [...document.querySelectorAll(".team-row")].find((row) =>
        (row.getAttribute("aria-label") ?? "").startsWith(`${name},`),
      );
    const [ashaRow, taraRow] = [rowOf("Asha"), rowOf("Tara")];
    const before = { ...counts };
    setSource({ ...empty(), statuses: { asha: "idle", ravi: "working", tara: "idle" } });
    expect((counts.ravi ?? 0) - (before.ravi ?? 0)).toBeGreaterThan(0);
    // The list order and the "team at work" count read every status by design (owner, 18 Dec:
    // who needs you first); the other rows are still never rebuilt.
    expect(rowOf("Asha")).toBe(ashaRow);
    expect(rowOf("Tara")).toBe(taraRow);
  });
});
