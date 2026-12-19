import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { MuseRowNote } from "./MuseRowNote";

describe("Meta Muse sign-in row note (reviewer's points, 19 Dec)", () => {
  it("shows one line, Beta and what Muse does without asking; the notes stay closed", async () => {
    window.sahkarmi = {
      ...window.sahkarmi,
      getAppInfo: vi.fn(async () => ({ name: "Sahkarmi", version: "0.41.0", platform: "win32" })),
    } as unknown as typeof window.sahkarmi;
    render(() => <MuseRowNote />);
    expect(screen.getByText("Beta")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Uses your own Muse Code sign-in on this computer. Meta's terms for that account apply.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Muse reads files, and writes inside the coworker's folder, without asking.",
      ),
    ).toBeInTheDocument();
    const notes = screen.getByText("Notes for Windows and business accounts").closest("details");
    expect(notes?.open).toBe(false);
    expect(await screen.findByText("On Windows Muse uses PowerShell.")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/unavailable/);
  });

  it("copies the sign-in code", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(() => (
      <MuseRowNote
        part="code"
        state={{ provider: "muse", phase: "waiting", userCode: "ABCD-1234" } as never}
      />
    ));
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith("ABCD-1234"));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });
});
