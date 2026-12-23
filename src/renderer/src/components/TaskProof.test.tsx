import { fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AgentEvent, QueueSnapshot } from "../../../shared/ipc";
import { endingFor, forgetEndings } from "../proofs";
import { InterruptedTaskCard } from "./InterruptedTaskCard";
import { PROOF_WORDS } from "./proof-words";
import TaskProof from "./TaskProof";

const before = window.sahkarmi;
afterEach(() => {
  window.sahkarmi = before;
  forgetEndings();
});

describe("proof before done", () => {
  it("has every sentence in all 17 languages, with the action's place kept", () => {
    const lists = Object.values(PROOF_WORDS);
    expect(lists).toHaveLength(17);
    for (const list of lists) {
      expect(list).toHaveLength(PROOF_WORDS.en.length);
      expect(list.every((word) => word.trim().length > 0)).toBe(true);
      expect(list.filter((word) => word.includes("{what}"))).toHaveLength(1);
    }
  });

  it("shows one word, and what was seen only when asked", async () => {
    const get = vi.fn(async () => ({
      key: "t1",
      botId: "maya",
      ending: "gap" as const,
      lines: [{ kind: "files-missing" as const, detail: "sales-list.xlsx" }],
      files: ["C:/work/notes.txt"],
      at: "2026-12-23T00:00:00.000Z",
    }));
    const open = vi.fn(async () => undefined);
    window.sahkarmi = { ...before, proof: { list: async () => [], get, open } };
    const view = render(() => <TaskProof turnId="t1" ending="gap" />);
    expect(screen.getByText("Done with a gap")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
    const details = view.container.querySelector("details") as HTMLDetailsElement;
    details.open = true;
    fireEvent(details, new Event("toggle"));
    expect(await screen.findByText("sales-list.xlsx")).toBeInTheDocument();
    await fireEvent.click(screen.getByRole("button", { name: "notes.txt" }));
    expect(open).toHaveBeenCalledWith({ key: "t1", path: "C:/work/notes.txt" });
  });

  it("hears new endings and keeps them over the older list", async () => {
    let say: (event: AgentEvent) => void = () => undefined;
    window.sahkarmi = {
      ...before,
      agent: {
        ...before?.agent,
        onEvent: (listener: (event: AgentEvent) => void) => {
          say = listener;
          return () => undefined;
        },
      },
      proof: {
        list: async () => [
          { key: "t1", botId: "maya", ending: "unchecked" },
          { key: "t2", botId: "maya", ending: "checked" },
        ],
        get: async () => null,
        open: async () => undefined,
      },
    } as unknown as typeof window.sahkarmi;
    expect(endingFor("t1")).toBeUndefined();
    say({ type: "proof-saved", proof: { key: "t1", botId: "maya", ending: "checked" } });
    await vi.waitFor(() => expect(endingFor("t2")).toBe("checked"));
    expect(endingFor("t1")).toBe("checked");
  });

  it("asks the owner whether an unknown step happened, and never decides alone", async () => {
    const dismissInterrupted = vi.fn(async () => undefined);
    const rerunInterrupted = vi.fn(async () => undefined);
    window.sahkarmi = {
      ...before,
      agent: { ...before?.agent, dismissInterrupted, rerunInterrupted },
    } as unknown as typeof window.sahkarmi;
    const queue = {
      botId: "maya",
      paused: false,
      deliveries: [
        {
          id: "d1",
          text: "Send the reminder",
          offerRerun: true,
          maybeDone: [{ id: "a1", name: "mail_send", target: "a@example.com", at: "" }],
        },
      ],
    } as unknown as QueueSnapshot;
    render(() => <InterruptedTaskCard botId="maya" botName="Maya" queue={queue} />);
    expect(await screen.findByText(/mail_send: a@example.com/)).toBeInTheDocument();
    expect(rerunInterrupted).not.toHaveBeenCalled();
    await fireEvent.click(await screen.findByRole("button", { name: "Yes, it happened" }));
    expect(dismissInterrupted).toHaveBeenCalledTimes(1);
    expect(rerunInterrupted).not.toHaveBeenCalled();
  });
});
