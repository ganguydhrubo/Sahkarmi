import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ActivityView } from "./components/ActivityView";
import { BusinessView } from "./components/BusinessView";
import { KnowledgeView } from "./components/KnowledgeView";
import { MemoryView } from "./components/MemoryView";
import { MoneyLeaks } from "./components/MoneyLeaks";
import { moneyWord } from "./components/money-words";
import { PerformanceView } from "./components/PerformanceView";
import { SharedFilesView } from "./components/SharedFilesView";
import { WorkflowsView } from "./components/WorkflowsView";
import { t } from "./i18n";
import { createLoad, Loaded, READ_AGAIN_MS } from "./load";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("says loading only when it takes long, tries once more by itself, then one line and one button", async () => {
  const read = vi.fn(async () => undefined as unknown).mockRejectedValue(new Error("EACCES"));
  const load = createLoad(read);
  render(() => <Loaded load={load}>Nothing here yet</Loaded>);
  void load.run();
  expect(screen.queryByText(t("boardLoading"))).toBeNull();
  await vi.advanceTimersByTimeAsync(400);
  expect(screen.getByRole("status")).toHaveTextContent(t("boardLoading"));
  await vi.advanceTimersByTimeAsync(READ_AGAIN_MS);
  expect(read).toHaveBeenCalledTimes(2);
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.queryByText("Nothing here yet")).toBeNull();
  read.mockResolvedValue(undefined);
  fireEvent.click(screen.getByRole("button", { name: t("voiceTryAgain") }));
  await vi.advanceTimersByTimeAsync(0);
  expect(screen.getByText("Nothing here yet")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("keeps an answer that came as an event while the first read was failing", async () => {
  const load = createLoad(() => Promise.reject(new Error("no")));
  void load.run();
  load.arrived();
  await vi.advanceTimersByTimeAsync(READ_AGAIN_MS * 2);
  expect(load.phase()).toBe("ready");
});

// Every screen that lists saved things: an unread list is never called empty (A20).
const no = () => Promise.reject(new Error("EACCES"));
type Any = Parameters<typeof KnowledgeView>[0] &
  Parameters<typeof MemoryView>[0] &
  Parameters<typeof WorkflowsView>[0];
const none = () => undefined;
const SCREENS = {
  knowledge: () => <KnowledgeView {...({ bots: [], workspaceId: "w" } as unknown as Any)} />,
  memory: () => <MemoryView {...({ bots: [], workspaceId: "w" } as unknown as Any)} />,
  files: () => <SharedFilesView />,
  business: () => <BusinessView bots={[]} />,
  performance: () => <PerformanceView {...({ workspaceId: "w" } as unknown as Any)} />,
  activity: () => <ActivityView bots={[]} />,
  money: () => <MoneyLeaks workspaceId="w" onAsk={async () => true} onAddFiles={none} />,
  workflows: () => <WorkflowsView {...({ bots: [], onOpenCoworker: none } as unknown as Any)} />,
};
const EMPTY = [
  ...(["knowledgeEmpty", "memoryEmpty", "emptyFolder", "targetsEmpty"] as const),
  ...(["performanceEmpty", "activityEmpty", "wfEmpty"] as const),
];

it.each(Object.keys(SCREENS) as (keyof typeof SCREENS)[])(
  "%s says it could not be read, once, and not that it is empty",
  async (name) => {
    window.sahkarmi = {
      agent: { onEvent: () => none },
      knowledge: { list: no },
      memory: { list: no },
      files: { list: no },
      business: {
        ...{ listTargets: no, integrations: no },
        records: { leaks: no, sources: no, leakSettings: no },
      },
      orchestrator: { performanceReport: no, getRuns: no },
      permissions: { audit: no },
      workflows: { list: no },
    } as never;
    render(SCREENS[name]);
    await vi.advanceTimersByTimeAsync(READ_AGAIN_MS + 500);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: t("voiceTryAgain") })).toHaveLength(1);
    expect(screen.queryByText(moneyWord("no-files"))).toBeNull();
    for (const key of EMPTY) expect(screen.queryByText(t(key))).toBeNull();
  },
);
