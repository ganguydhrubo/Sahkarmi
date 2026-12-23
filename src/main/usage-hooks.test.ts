// @vitest-environment node
import { expect, it, vi } from "vitest";
import { noteUsage, setUsageRecorder } from "./usage-hooks";

it("keeps what happened before the recorder was there, and hands it over once", () => {
  noteUsage("update_step", { step: "installed" });
  const record = vi.fn();
  setUsageRecorder(record);
  expect(record.mock.calls).toEqual([["update_step", { step: "installed" }]]);
  setUsageRecorder(null);
  noteUsage("update_step", { step: "found" });
  setUsageRecorder(record);
  expect(record).toHaveBeenCalledTimes(1);
});
