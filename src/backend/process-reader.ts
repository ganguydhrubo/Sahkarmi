import { createRequire } from "node:module";
import type { ProcessRow } from "./app-memory";

/**
 * Every process on this PC in one Windows call, in this process (about 4 ms; the PowerShell query
 * it replaces took over half a second and started a program each time). Memory is the private
 * working set, the number Task Manager shows: shared pages are not counted again for each program.
 *
 * Only a program's name, its parent, its memory and its processor time are read. Never a window
 * title, a command line or a file name.
 */

/** Offsets in one SYSTEM_PROCESS_INFORMATION record, 64-bit Windows. */
const AT = {
  next: 0x00,
  privateBytes: 0x08,
  startTime: 0x20,
  userTime: 0x28,
  kernelTime: 0x30,
  nameLength: 0x38,
  nameAddress: 0x40,
  pid: 0x50,
  parentPid: 0x58,
} as const;
const RECORD_BYTES = 0x100;

/** Reads the records out of the filled buffer; `base` is the buffer's own address. */
export function parseSystemProcesses(buffer: Buffer, base: bigint): ProcessRow[] {
  const rows: ProcessRow[] = [];
  let at = 0;
  while (at + RECORD_BYTES <= buffer.length) {
    const length = buffer.readUInt16LE(at + AT.nameLength);
    const start = Number(buffer.readBigUInt64LE(at + AT.nameAddress) - base);
    const inside = length > 0 && start >= 0 && start + length <= buffer.length;
    if (inside) {
      rows.push({
        pid: Number(buffer.readBigUInt64LE(at + AT.pid)),
        ppid: Number(buffer.readBigUInt64LE(at + AT.parentPid)),
        name: buffer.toString("utf16le", start, start + length),
        bytes: Number(buffer.readBigUInt64LE(at + AT.privateBytes)),
        cpuTicks: Number(
          buffer.readBigUInt64LE(at + AT.userTime) + buffer.readBigUInt64LE(at + AT.kernelTime),
        ),
        startedTicks: Number(buffer.readBigUInt64LE(at + AT.startTime)),
      });
    }
    const next = buffer.readUInt32LE(at + AT.next);
    if (next === 0) break;
    at += next;
  }
  return rows;
}

type Query = (kind: number, buffer: Buffer, size: number, needed: [number]) => number;
interface Native {
  query: Query;
  address: (buffer: Buffer) => bigint;
}

const PROCESS_LIST = 5;
const TOO_SMALL = 0xc0000004;
let native: Native | null | undefined;
let buffer: Buffer | null = null;

function load(): Native | null {
  if (native !== undefined) return native;
  native = null;
  if (process.platform !== "win32" || (process.arch !== "x64" && process.arch !== "arm64")) {
    return native;
  }
  try {
    const koffi = createRequire(import.meta.url)("koffi") as typeof import("koffi");
    const query = koffi
      .load("ntdll.dll")
      .func(
        "int32 __stdcall NtQuerySystemInformation(int32 kind, void* buffer, uint32 size, _Out_ uint32* needed)",
      ) as unknown as Query;
    native = { query, address: (value) => BigInt(koffi.address(value)) };
  } catch {
    // No library in this build: the caller falls back to the slower query.
  }
  return native;
}

/** Every process now, or null where this PC cannot be read this way. */
export function readProcesses(): ProcessRow[] | null {
  const api = load();
  if (!api) return null;
  try {
    buffer ??= Buffer.alloc(1024 * 1024);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const needed: [number] = [0];
      const status = api.query(PROCESS_LIST, buffer, buffer.length, needed) >>> 0;
      if (status === 0) {
        const rows = parseSystemProcesses(buffer, api.address(buffer));
        return rows.length > 0 ? rows : null;
      }
      if (status !== TOO_SMALL) return null;
      buffer = Buffer.alloc(needed[0] + 128 * 1024);
    }
  } catch {
    native = null;
  }
  return null;
}
