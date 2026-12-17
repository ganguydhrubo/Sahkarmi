import { describe, expect, it, vi } from "vitest";
import { type LiveCommand, LiveHub, type LiveHubState } from "./live-hub";

function make() {
  const states: LiveHubState[] = [];
  const commands: LiveCommand[] = [];
  const hub = new LiveHub({
    onChange: (state) => states.push(state),
    onCommand: (command) => commands.push(command),
  });
  return { hub, states, commands };
}

describe("Live hub: one owner of Live's state", () => {
  it("numbers every change, keeps one session, and ignores late or foreign reports", () => {
    const { hub, states } = make();
    expect(hub.report("s1", { phase: "listening" })).toBe(false); // not started
    expect(hub.report("s1", { phase: "preparing", botId: "maya", botName: "Maya" })).toBe(true);
    expect(hub.report("s1", { phase: "listening", heard: "hello" })).toBe(true);
    // Another session may not change it unless it is starting.
    expect(hub.report("s0", { phase: "thinking" })).toBe(false);
    expect(hub.state).toMatchObject({ sessionId: "s1", phase: "listening", heard: "hello" });
    expect(states.map((state) => state.seq)).toEqual([1, 2]);
    // Off from the session clears everything; a later report from it is ignored.
    expect(hub.report("s1", { phase: "off" })).toBe(true);
    expect(hub.report("s1", { phase: "thinking" })).toBe(false);
    expect(hub.state).toMatchObject({ sessionId: null, phase: "off", heard: "" });
    expect(hub.state.seq).toBe(3);
  });

  it("runs each command once, refuses Stop when nothing is on, and starts with the last coworker", () => {
    const { hub, commands } = make();
    expect(hub.command({ id: "c1", type: "stop" })).toBe(false);
    hub.report("s1", { phase: "preparing", botId: "maya" });
    expect(hub.command({ id: "c2", type: "stop" })).toBe(true);
    expect(hub.command({ id: "c2", type: "stop" })).toBe(false); // the same click twice
    hub.report("s1", { phase: "off" });
    expect(hub.command({ id: "c3", type: "start" })).toBe(true);
    expect(commands).toEqual([
      { id: "c2", type: "stop" },
      { id: "c3", type: "start", botId: "maya" },
    ]);
  });

  it("shows off when the main window goes away mid-session", () => {
    const onChange = vi.fn();
    const hub = new LiveHub({ onChange, onCommand: () => undefined });
    hub.report("s1", { phase: "preparing", botId: "maya" });
    hub.report("s1", { phase: "thinking", doing: "Opening Notepad" });
    hub.reset();
    expect(hub.state).toMatchObject({ phase: "off", doing: "", sessionId: null });
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it("stays consistent through 20 quick start/stop rounds from two windows", () => {
    const { hub, commands } = make();
    for (let round = 0; round < 20; round += 1) {
      const session = `s${round}`;
      hub.report(session, { phase: "preparing", botId: "maya" });
      hub.report(session, { phase: "listening" });
      // Chat and panel both press Stop for the same action id: it runs once.
      hub.command({ id: `stop-${round}`, type: "end" });
      hub.command({ id: `stop-${round}`, type: "end" });
      hub.report(session, { phase: "off" });
      // A late report from the ended session changes nothing.
      expect(hub.report(session, { phase: "speaking" })).toBe(false);
      expect(hub.state.phase).toBe("off");
    }
    expect(commands.filter((command) => command.type === "end")).toHaveLength(20);
  });
});
