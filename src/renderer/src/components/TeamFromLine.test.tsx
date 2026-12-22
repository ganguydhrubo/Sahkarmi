import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import TeamFromLine from "./TeamFromLine";

describe("C1: a team from one line", () => {
  it("suggests three coworkers for the line and creates them with one click", async () => {
    const onCreate = vi.fn(async () => undefined);
    render(() => <TeamFromLine onCreate={onCreate} onDismiss={() => undefined} />);
    fireEvent.input(screen.getByRole("textbox", { name: "Tell me your work in one line" }), {
      target: { value: "I need help with GST invoices and accounts" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Suggest my team" }));
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(3));
    fireEvent.click(screen.getByRole("button", { name: "Create these 3 coworkers" }));
    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
    const [team, line] = onCreate.mock.calls[0] as unknown as [Array<{ id: string }>, string];
    expect(team).toHaveLength(3);
    expect(team.map((agent) => agent.id)).toContain("gst-accountant");
    expect(line).toBe("I need help with GST invoices and accounts");
  });
});
