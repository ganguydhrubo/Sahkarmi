import { describe, expect, it } from "vitest";
import { StartupMeasurement } from "./startup-measurement";

describe("startup measurement", () => {
  it("records the first screen even when ready-to-show never fires", () => {
    const measurement = new StartupMeasurement();
    expect(measurement.firstScreen(11_786)).toBe(11_786);
    expect(measurement.firstScreen(13_000)).toBeNull();
    expect(measurement.firstScreenMs).toBe(11_786);
    expect(measurement.readyToShowMs).toBeNull();
  });

  it("keeps the old ready-to-show duration separately in either event order", () => {
    const measurement = new StartupMeasurement();
    expect(measurement.readyToShow(1_680)).toBe(1_680);
    expect(measurement.firstScreen(921)).toBe(921);
    expect(measurement.readyToShow(2_500)).toBeNull();
    expect(measurement).toMatchObject({ firstScreenMs: 921, readyToShowMs: 1_680 });
  });
});
