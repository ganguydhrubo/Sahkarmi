import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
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

  it("writes a file a spreadsheet reads rightly and never runs", async () => {
    const entry = { at: "2026-12-28T08:00:00.000Z", botId: "asha", provider: "free" };
    const rest = { category: "research", level: "ask", decision: "allowed", reason: "ठीक" };
    const entries = [{ ...entry, ...rest, action: '=HYPERLINK("https://x.example")' }];
    (window as unknown as { sahkarmi: unknown }).sahkarmi = {
      permissions: { audit: async () => entries, clearAudit: async () => undefined },
    };
    let file: Blob | undefined;
    const make = vi.fn((blob: Blob) => {
      file = blob;
      return "blob:x";
    });
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: make, revokeObjectURL: vi.fn() }));
    render(() => <ActivityView bots={[]} />);
    const button = screen.getByRole("button", { name: "Export CSV" }) as HTMLButtonElement;
    await waitFor(() => expect(button.disabled).toBe(false));
    fireEvent.click(button);
    const bytes = new Uint8Array(await (file as Blob).arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain(`"'=HYPERLINK(""https://x.example"")"`);
    expect(text).toContain('"ठीक"');
    vi.unstubAllGlobals();
  });
});
