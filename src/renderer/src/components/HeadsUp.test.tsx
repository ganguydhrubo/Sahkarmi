import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HeadsUp } from "./HeadsUp";

const GB = 1024 ** 3;
const bridge = window as unknown as { sahkarmi?: unknown };
let before: unknown;

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  before = bridge.sahkarmi;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  bridge.sahkarmi = before;
});

describe("Home heads-up", () => {
  it("shows nothing when the PC is fine or the readings are missing", async () => {
    bridge.sahkarmi = {
      maintenance: {},
      usage: { overview: () => Promise.reject(new Error("x")) },
    };
    render(() => <HeadsUp onOpen={() => undefined} />);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("warns about low disk space, opens the right place and can be hidden for today", async () => {
    bridge.sahkarmi = {
      maintenance: { diskFree: async () => ({ freeBytes: 1.5 * GB, totalBytes: 500 * GB }) },
      usage: { overview: async () => ({ providers: [] }) },
      devices: {
        state: async () => ({ devices: [{ name: "HD Camera", problem: "not-working" }] }),
      },
    };
    const opened: string[] = [];
    render(() => <HeadsUp onOpen={(kind) => opened.push(kind)} />);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(screen.getByText("Only 1.5 GB is free on this computer.")).toBeTruthy();
    expect(screen.getByText("A device on this computer is not working: HD Camera.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Free up space" }));
    expect(opened).toEqual(["disk"]);
    fireEvent.click(screen.getAllByRole("button", { name: "Hide for today" })[0]);
    expect(screen.queryByText("Only 1.5 GB is free on this computer.")).toBeNull();
    expect(screen.getByText("A device on this computer is not working: HD Camera.")).toBeTruthy();
  });

  it("moves a job that started late twice, and keeps the old one until the new one is saved", async () => {
    const at = (day: number) => new Date(2026, 11, day, 9, 20).toISOString();
    const job = {
      id: "s1",
      botId: "riya",
      text: "Send the daily report",
      cadence: { kind: "daily", time: "06:00" },
      enabled: true,
      nextRunAt: null,
      lastRunAt: at(2),
      lastNote: { kind: "late", at: at(2) },
    };
    window.localStorage.setItem("sahkarmi:late-runs", JSON.stringify({ s1: [at(1)] }));
    const order: string[] = [];
    bridge.sahkarmi = {
      schedules: {
        list: async () => [job],
        create: async (input: { cadence: unknown }) =>
          void order.push(`create ${JSON.stringify(input.cadence)}`),
        delete: async (id: string) => void order.push(`delete ${id}`),
      },
    };
    render(() => <HeadsUp onOpen={() => undefined} />);
    await vi.advanceTimersByTimeAsync(2_000);
    fireEvent.click(screen.getByRole("button", { name: "Move to 09:30" }));
    await vi.advanceTimersByTimeAsync(10);
    expect(order).toEqual(['create {"kind":"daily","time":"09:30"}', "delete s1"]);
    expect(screen.queryByText(/started late twice/)).toBeNull();
  });
});
