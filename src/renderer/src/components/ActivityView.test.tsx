import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";
import type { PermissionAuditEntry } from "../../../shared/ipc";
import { ActivityView } from "./ActivityView";

afterEach(() => {
  (window as unknown as { sahkarmi?: unknown }).sahkarmi = undefined;
});

describe("ActivityView", () => {
  it("draws a long log in steps, and Show more adds the next rows", async () => {
    const entries = Array.from(
      { length: 1000 },
      (_, index) =>
        ({
          at: new Date(Date.UTC(2026, 11, 10, 8, 0, index)).toISOString(),
          botId: "asha",
          provider: "free",
          category: "files",
          action: `read file ${index}`,
          level: "ask",
          decision: "allowed",
          reason: "",
        }) as unknown as PermissionAuditEntry,
    );
    (window as unknown as { sahkarmi: unknown }).sahkarmi = {
      permissions: { audit: async () => entries, clearAudit: async () => undefined },
    };
    const { container } = render(() => <ActivityView bots={[]} />);
    await waitFor(() => expect(container.querySelectorAll(".activity-row")).toHaveLength(150));
    fireEvent.click(screen.getByRole("button", { name: /Show more \(850 left\)/ }));
    expect(container.querySelectorAll(".activity-row")).toHaveLength(300);
  });
});
