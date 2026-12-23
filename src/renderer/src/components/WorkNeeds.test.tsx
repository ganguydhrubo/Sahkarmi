import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import WorkNeeds from "./WorkNeeds";

const slack = { kind: "app", id: "slack", name: "Slack", why: "named", needsKey: false };

describe("C0b point 9: what a workflow still needs", () => {
  it("names a missing app once, though two steps need it, and goes when it is connected", async () => {
    let connected = false;
    const forSteps = vi.fn(async () =>
      connected
        ? []
        : [
            { id: "a", found: slack },
            { id: "b", found: slack },
          ],
    );
    (window as unknown as { sahkarmi: unknown }).sahkarmi = {
      suggest: { forSteps },
      openUrl: async () => undefined,
      composio: {
        getStatus: async () => ({ configured: true }),
        connect: async () => ({ connectionId: "c", redirectUrl: "https://example.com" }),
        connectionStatus: async () => {
          connected = true;
          return { state: "connected" };
        },
      },
    };
    const onReady = vi.fn();
    render(() => (
      <WorkNeeds
        steps={[
          { id: "a", text: "Post it to Slack", botId: "b1" },
          { id: "b", text: "Read the replies in Slack", botId: "b1" },
          { id: "c", text: " " },
        ]}
        onReady={onReady}
      />
    ));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Still missing:"));
    expect(forSteps).toHaveBeenCalledWith({
      steps: [
        { id: "a", text: "Post it to Slack", botId: "b1" },
        { id: "b", text: "Read the replies in Slack", botId: "b1" },
      ],
      language: "en",
    });
    fireEvent.click(screen.getByRole("button", { name: "Slack: Connect" }));
    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1), { timeout: 4_000 });
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows nothing when nothing is missing", async () => {
    const forSteps = vi.fn(async () => []);
    (window as unknown as { sahkarmi: unknown }).sahkarmi = { suggest: { forSteps } };
    render(() => <WorkNeeds steps={[{ id: "a", text: "Write a short note" }]} />);
    await waitFor(() => expect(forSteps).toHaveBeenCalled());
    expect(screen.queryByRole("status")).toBeNull();
  });
});
