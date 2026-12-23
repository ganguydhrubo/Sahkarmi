import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TaskChanges } from "./TaskChanges";

const turn = { botId: "asha", turnId: "turn-1" };
const bridge = window as unknown as { sahkarmi?: unknown };
const before = bridge.sahkarmi;
afterEach(() => {
  bridge.sahkarmi = before;
});

describe("what a task changed (A14 row 8)", () => {
  it("lists the files, puts them back and says which it left alone", async () => {
    const undo = vi.fn(async () => ({ restored: 1, kept: 1 }));
    bridge.sahkarmi = {
      undo: { files: async () => ["C:\\work\\report.xlsx", "/work/notes.txt"], turn: undo },
    };
    render(() => <TaskChanges turn={turn} />);
    expect(await screen.findByText("Changes: 2")).toBeInTheDocument();
    expect(screen.getByText("report.xlsx")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Undo"));
    expect(undo).toHaveBeenCalledWith(turn);
    expect(await screen.findByRole("status", { hidden: true })).toHaveTextContent(
      "1 files are back as they were. Changed since, so left as they are: 1",
    );
  });

  it("draws nothing when nothing can be put back", async () => {
    bridge.sahkarmi = { undo: { files: async () => [] } };
    const { container } = render(() => <TaskChanges turn={turn} />);
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
  });
});
