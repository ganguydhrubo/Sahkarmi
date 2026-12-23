import { expect, it } from "vitest";
import type { RunEvent } from "./ipc";
import { yearToShow, yourYear } from "./your-year";

let id = 0;
const turn = (patch: Partial<RunEvent>): RunEvent =>
  ({
    ...{ id: ++id, botId: "maya", botName: "Maya", origin: "owner", outcome: "completed" },
    ...{ startedAt: "2026-06-01T09:00:00Z", durationMs: 1_800_000, taskId: `t${id}` },
    ...patch,
  }) as RunEvent;
const day = (at: string) => at.slice(0, 10);

it("counts tasks once, hours of schedules only, and the one who finished most", () => {
  const year = yourYear(
    [
      turn({ taskId: "a", startedAt: "2026-01-02T09:00:00Z" }),
      turn({ taskId: "a" }),
      turn({ origin: "schedule" }),
      turn({ origin: "routine", botId: "dev", botName: "Dev" }),
      turn({ origin: "schedule", outcome: "failed" }),
      turn({ startedAt: "2025-12-31T09:00:00Z" }),
    ],
    2026,
    day,
  );
  expect(year).toEqual({
    ...{ year: 2026, tasks: 3, hours: 1, since: null },
    best: { name: "Maya", tasks: 2 },
  });
});

it("names nobody at a tie, and says since when it counts", () => {
  const year = yourYear([turn({}), turn({ botId: "dev", botName: "Dev" })], 2026, day);
  expect(year).toMatchObject({ best: null, since: "2026-06-01" });
});

it("comes from 15 December to the end of January", () => {
  const days = ["2026-12-14", "2026-12-15", "2027-01-31", "2027-02-01"];
  expect(days.map(yearToShow)).toEqual([null, 2026, 2026, null]);
});
