import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { expect, it, vi } from "vitest";
import type { QueueDelivery, QueueSnapshot } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { IntelligenceOverview } from "./IntelligenceOverview";

const bot = (id: string, workspaceId: string) =>
  ({ id, name: `Coworker ${id}`, role: "", model: "gpt-5.6-luna", workspaceId }) as BotProfile;
const queue = (botId: string, ...statuses: QueueDelivery["status"][]): QueueSnapshot => ({
  botId,
  paused: false,
  deliveries: statuses.map(
    (status, index) =>
      ({
        id: `${botId}-${index}`,
        messageId: `m-${botId}-${index}`,
        recipientBotId: botId,
        sender: { kind: "user" },
        text: `Prepare report number ${index}`,
        status,
        turnId: `turn-${botId}-${index}`,
        error: status === "failed" ? "No credit left" : null,
        createdAt: new Date(Date.now() - 60_000 + index).toISOString(),
        completedAt: new Date().toISOString(),
      }) as unknown as QueueDelivery,
  ),
});

it("lists each workspace on its own, counts what could not finish, and folds idle ones (A13 point 25)", async () => {
  window.sahkarmi = {} as unknown as typeof window.sahkarmi;
  const onOpenCoworker = vi.fn();
  render(() => (
    <IntelligenceOverview
      bots={[bot("a", "one"), bot("b", "two"), bot("c", "two")]}
      queues={{ a: queue("a", "completed"), b: queue("b", "completed", "failed") }}
      approvals={[]}
      workspaces={{
        activeWorkspaceId: "two",
        workspaces: [
          { id: "one", name: "Shop", createdAt: "" },
          { id: "two", name: "Studio", createdAt: "" },
        ],
      }}
      onOpenCoworker={onOpenCoworker}
      onOpenAssignments={() => undefined}
    />
  ));
  const names = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
  expect(names).toEqual(["Studio", "Shop"]);
  const row = screen.getByRole("button", { name: /Coworker b/ });
  expect(within(row).getByText("1 completed")).toBeInTheDocument();
  expect(within(row).getByText("1 could not finish")).toBeInTheDocument();
  expect(screen.getByText("No finished work yet · 1").closest("details")).not.toHaveAttribute(
    "open",
  );
  await fireEvent.click(row);
  expect(onOpenCoworker).toHaveBeenCalledWith("b");
});
