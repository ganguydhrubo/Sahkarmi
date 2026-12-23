import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { localDay } from "../../../shared/agent-memory";
import type { AgentMemory } from "../../../shared/ipc";
import { MEMORY_KEYS, MEMORY_WORDS } from "../memory-words";
import { MemoryView, readableText } from "./MemoryView";

const LONG = `Daily cycles at 10:00 AM and 6:00 PM IST. ${"Check the ledger before posting. ".repeat(14)}`;

function memory(overrides: Partial<AgentMemory>): AgentMemory {
  return {
    id: "m1",
    category: "fact",
    key: "Dhrubo LinkedIn Day 19 Completion &amp; Status",
    content: "Posted &amp; checked.",
    tags: ["linkedin"],
    createdAt: "2026-10-25T09:00:00.000Z",
    updatedAt: "2026-10-25T09:00:00.000Z",
    ...overrides,
  };
}

afterEach(() => {
  Reflect.deleteProperty(window, "sahkarmi");
});

describe("MemoryView", () => {
  it("shows saved entities as the characters they stand for", () => {
    expect(readableText("Q&amp;A &lt;b&gt; &quot;x&quot; it&#39;s &amp;amp;")).toBe(
      `Q&A <b> "x" it's &amp;`,
    );
  });

  it("decodes titles, folds long notes and counts each kind", async () => {
    Object.defineProperty(window, "sahkarmi", {
      configurable: true,
      value: {
        memory: {
          list: vi.fn().mockResolvedValue({
            memories: [
              memory({}),
              memory({ id: "m2", category: "decision", key: "Social schedule", content: LONG }),
            ],
            total: 2,
            offset: 0,
          }),
        },
      },
    });
    render(() => <MemoryView workspaceId="shop" />);

    expect(
      await screen.findByRole("heading", { name: "Dhrubo LinkedIn Day 19 Completion & Status" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Posted & checked.")).toBeInTheDocument();
    expect(screen.queryByText(/&amp;/)).not.toBeInTheDocument();

    // Only the long note can fold, and it opens and closes in place.
    const more = screen.getByRole("button", { name: "Show all" });
    const note = document.getElementById(more.getAttribute("aria-controls") ?? "");
    expect(note).toHaveClass("memory-content-folded");
    await fireEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(note).not.toHaveClass("memory-content-folded");
    expect(screen.getByRole("button", { name: "Show fewer" })).toBe(more);
    expect(screen.getAllByRole("button", { name: /Show/ })).toHaveLength(1);

    expect(screen.getByRole("button", { name: /^All/ })).toHaveTextContent("2");
    expect(screen.getByRole("button", { name: /^Decision/ })).toHaveTextContent("1");
  });

  it("a waiting rule comes first with yes and no; earlier words and the end day show (F10)", async () => {
    const act = vi.fn().mockResolvedValue(true);
    const day = (offset: number) => localDay(new Date(Date.now() + offset * 86_400_000));
    Object.defineProperty(window, "sahkarmi", {
      configurable: true,
      value: {
        memory: {
          act,
          export: vi.fn(),
          save: vi.fn(),
          list: vi.fn().mockResolvedValue({
            memories: [
              memory({
                ...{ id: "a", key: "Price of tea", content: "12", category: "price-rule" },
                more: {
                  validUntil: day(10),
                  party: "Nordlys",
                  versions: [{ content: "11", at: "2026-01-01" }],
                },
              }),
              memory({
                ...{ id: "b", key: "Approval", content: "500", category: "approval-rule" },
                more: { waiting: { content: "500", at: "2026-01-01" } },
              }),
            ],
            total: 2,
            offset: 0,
          }),
        },
      },
    });
    render(() => <MemoryView workspaceId="shop" />);
    await screen.findByRole("heading", { name: "Price of tea" });
    expect(screen.getAllByRole("heading", { level: 2 })[0]).toHaveTextContent("Approval");
    const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    await press("Yes, use it");
    const said = (id: string, what: object) =>
      expect(act).toHaveBeenLastCalledWith({ id, workspaceId: "shop", act: what });
    said("b", { do: "confirm" });
    await screen.findByText(/Nordlys · Valid until/);
    await press("Go back to this");
    said("a", { do: "restore", version: 0 });
    await fireEvent.click(await screen.findByRole("button", { name: /^Ends soon/ }));
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
    // Editing keeps what is not shown in the short form.
    await press("Edit");
    await press("Save");
    expect(window.sahkarmi.memory.save).toHaveBeenCalledWith(
      expect.objectContaining({ more: { party: "Nordlys", validUntil: day(10) } }),
    );
  });

  it("has its words in 17 languages", () => {
    const marks = (text: string) => text.split("|").map((one) => /\{\w+\}/.exec(one)?.[0]);
    expect(Object.keys(MEMORY_WORDS)).toHaveLength(17);
    for (const words of Object.values(MEMORY_WORDS)) {
      expect(words.split("|")).toHaveLength(MEMORY_KEYS.length);
      expect(marks(words)).toEqual(marks(MEMORY_WORDS.en));
      // The chat takes the rule out of its line again: the text stands last.
      expect(words.split("|").at(-2)?.endsWith("{text}")).toBe(true);
    }
  });

  it("lists, searches, edits and deletes only the active workspace's memories", async () => {
    const list = vi.fn().mockResolvedValue({
      memories: [memory({ id: "m1", key: "Supplier", content: "Ravi", authorBotId: "asha" })],
      total: 1,
      offset: 0,
    });
    const save = vi.fn().mockResolvedValue(memory({}));
    const remove = vi.fn().mockResolvedValue(true);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    Object.defineProperty(window, "sahkarmi", {
      configurable: true,
      value: { memory: { list, save, delete: remove } },
    });
    render(() => (
      <MemoryView workspaceId="shop-a" bots={[{ id: "asha", name: "Asha" } as never]} />
    ));
    expect(await screen.findByRole("heading", { name: "Supplier" })).toBeInTheDocument();
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ workspaceId: "shop-a" }));
    expect(screen.getByText("Saved by Asha")).toBeInTheDocument();

    await fireEvent.input(screen.getByRole("searchbox"), { target: { value: "ravi" } });
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({ workspaceId: "shop-a", query: "ravi" }),
    );

    await fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("heading", { name: "Edit memory" })).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "m1",
        workspaceId: "shop-a",
        key: "Supplier",
        content: "Ravi",
      }),
    );

    await fireEvent.click(screen.getByRole("button", { name: "Delete: Supplier" }));
    expect(remove).toHaveBeenCalledWith("m1", "shop-a");
  });
});
