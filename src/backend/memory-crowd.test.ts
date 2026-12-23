// @vitest-environment node

import { describe, expect, it } from "vitest";
import { memoryCrowd, otherPrograms } from "./memory-crowd";

const row = (pid: number, ppid: number, name: string, mb: number) => ({
  pid,
  ppid,
  name,
  bytes: mb * 1024 * 1024,
});
const rows = [
  row(1, 0, "Sahkarmi.exe", 400),
  row(2, 1, "claude.exe", 300),
  row(10, 0, "chrome.exe", 1_200),
  row(11, 10, "chrome.exe", 2_000),
  row(12, 0, "Zoom.exe", 900),
  row(13, 0, "claude.exe", 700),
  row(14, 0, "notes.exe", 50),
  row(15, 0, "svchost.exe", 3_000),
];

describe("which programs hold the memory (A16 point 13)", () => {
  it("names the three largest other programs, each as one sum, never its own or the system's", () => {
    expect(otherPrograms(rows, 1).programs).toEqual([
      { name: "Chrome", mb: 3_200 },
      { name: "Zoom", mb: 900 },
      { name: "Claude", mb: 700 },
    ]);
  });

  it("says how many waiting coworkers fit once the largest is closed", () => {
    const input = { rows, rootPid: 1, freeMb: 1_600, totalMb: 16_000, roomMb: -2_000 };
    expect(memoryCrowd({ ...input, waitingCostsMb: [450, 450, 450] })).toMatchObject({
      usedPercent: 90,
      couldStart: 2,
    });
    expect(memoryCrowd({ ...input, waitingCostsMb: [] })).toBeNull();
  });

  it("blames nobody when Sahkarmi itself is the large one", () => {
    const own = [row(1, 0, "Sahkarmi.exe", 9_000), row(2, 0, "chrome.exe", 500)];
    expect(
      memoryCrowd({
        rows: own,
        rootPid: 1,
        freeMb: 900,
        totalMb: 16_000,
        roomMb: 0,
        waitingCostsMb: [450],
      }),
    ).toBeNull();
  });
});
