import { describe, expect, it } from "vitest";
import { idleCloseMs } from "./memory-pressure";

const QUARTER_HOUR = 15 * 60_000;

describe("closing unused AI programs", () => {
  it("keeps the usual time on a PC with plenty of free memory", () => {
    expect(idleCloseMs(QUARTER_HOUR, { freeMb: 9000, totalMb: 16000, pressure: "ok" })).toBe(
      QUARTER_HOUR,
    );
  });

  it("closes sooner when less than 30% of memory is free, and soonest when memory is low", () => {
    expect(idleCloseMs(QUARTER_HOUR, { freeMb: 4000, totalMb: 16000, pressure: "ok" })).toBe(
      5 * 60_000,
    );
    expect(idleCloseMs(QUARTER_HOUR, { freeMb: 900, totalMb: 8000, pressure: "low" })).toBe(
      2 * 60_000,
    );
  });

  it("closes sooner on a PC with 8 GB, however much is free", () => {
    expect(idleCloseMs(QUARTER_HOUR, { freeMb: 6000, totalMb: 8192, pressure: "ok" })).toBe(
      5 * 60_000,
    );
  });

  it("never waits longer than the usual time", () => {
    expect(idleCloseMs(60_000, { freeMb: 900, totalMb: 8000, pressure: "critical" })).toBe(60_000);
  });
});
