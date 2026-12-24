// @vitest-environment node

import { spawn } from "node:child_process";
import { describe, expect, it } from "vitest";
import { parseSystemProcesses, readProcesses } from "./process-reader";

/** A made-up answer of Windows: records one after another, each name behind its record. */
function answer(
  rows: { name: string; pid: number; ppid: number; bytes: number }[],
  base: bigint,
): Buffer {
  const size = 0x180;
  const buffer = Buffer.alloc(size * rows.length);
  rows.forEach((row, index) => {
    const at = index * size;
    const name = Buffer.from(row.name, "utf16le");
    name.copy(buffer, at + 0x100);
    buffer.writeUInt32LE(index === rows.length - 1 ? 0 : size, at);
    buffer.writeBigUInt64LE(BigInt(row.bytes), at + 0x08);
    buffer.writeBigUInt64LE(7n, at + 0x20);
    buffer.writeBigUInt64LE(20n, at + 0x28);
    buffer.writeBigUInt64LE(10n, at + 0x30);
    buffer.writeUInt16LE(name.length, at + 0x38);
    buffer.writeBigUInt64LE(name.length ? base + BigInt(at + 0x100) : 0n, at + 0x40);
    buffer.writeBigUInt64LE(BigInt(row.pid), at + 0x50);
    buffer.writeBigUInt64LE(BigInt(row.ppid), at + 0x58);
  });
  return buffer;
}

describe("process reader", () => {
  it("reads name, parent, private memory and processor time; a nameless record is left out", () => {
    const base = 0x1_0000_0000n;
    const buffer = answer(
      [
        { name: "", pid: 0, ppid: 0, bytes: 0 },
        { name: "Sahkarmi.exe", pid: 10, ppid: 1, bytes: 5_000 },
        { name: "claude.exe", pid: 11, ppid: 10, bytes: 9_000 },
      ],
      base,
    );
    expect(parseSystemProcesses(buffer, base)).toEqual([
      { pid: 10, ppid: 1, name: "Sahkarmi.exe", bytes: 5_000, cpuTicks: 30, startedTicks: 7 },
      { pid: 11, ppid: 10, name: "claude.exe", bytes: 9_000, cpuTicks: 30, startedTicks: 7 },
    ]);
  });

  it("never reads a name outside the answer", () => {
    const buffer = answer([{ name: "a.exe", pid: 1, ppid: 0, bytes: 1 }], 0n);
    expect(parseSystemProcesses(buffer, 0x5000n)).toEqual([]);
  });

  it.runIf(process.platform === "win32")("sees a program it started, quickly", async () => {
    const child = spawn(process.execPath, ["-e", "setTimeout(() => {}, 20000)"], {
      windowsHide: true,
    });
    try {
      await new Promise((resolve) => child.once("spawn", resolve));
      readProcesses();
      const from = performance.now();
      const rows = readProcesses();
      expect(performance.now() - from).toBeLessThan(250);
      const row = rows?.find((candidate) => candidate.pid === child.pid);
      expect(row?.ppid).toBe(process.pid);
      expect(row?.bytes).toBeGreaterThan(0);
    } finally {
      child.kill();
    }
  });
});
