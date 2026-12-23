import type { MemoryCrowd } from "../shared/memory-crowd";
import type { ProcessRow } from "./app-memory";

/**
 * The three largest other programs on this PC, for the line that says why coworkers wait. Only a
 * program's name and its memory are read, and nothing of it leaves the PC.
 */
const MB = 1024 * 1024;
/** Smaller programs are not worth closing. */
const WORTH_NAMING_MB = 200;

/** Parts of the system itself: a person cannot or should not close them. */
const SYSTEM =
  /^(system|registry|secure system|memory compression|idle|smss|csrss|wininit|winlogon|services|lsass|lsaiso|svchost|dwm|explorer|fontdrvhost|sihost|taskhostw|ctfmon|conhost|dllhost|runtimebroker|searchhost|searchindexer|startmenuexperiencehost|shellexperiencehost|textinputhost|applicationframehost|msmpeng|nissrv|securityhealthservice|audiodg|spoolsv|wudfhost|wmiprvse|vmmem\w*|kernel_task|windowserver|launchd|finder|dock|powershell|cmd)$/i;

/** Names people know, where the program file is called something else. */
const FRIENDLY: Record<string, string> = {
  chrome: "Chrome",
  "google chrome": "Chrome",
  "google chrome helper": "Chrome",
  msedge: "Edge",
  msedgewebview2: "Edge WebView",
  "ms-teams": "Teams",
  code: "VS Code",
  winword: "Word",
  powerpnt: "PowerPoint",
  olk: "Outlook",
  "photoshop.exe": "Photoshop",
  "whatsapp.root": "WhatsApp",
};

function friendly(file: string): string {
  const plain = file.replace(/\.exe$/i, "");
  return (
    FRIENDLY[plain.toLowerCase()] ??
    `${plain.charAt(0).toUpperCase()}${plain.slice(1)}`.slice(0, 40)
  );
}

/** Splits all memory into Sahkarmi's own tree and the other programs, largest first. */
export function otherPrograms(
  rows: ProcessRow[],
  rootPid: number,
): { ownMb: number; othersMb: number; programs: { name: string; mb: number }[] } {
  const byParent = new Map<number, ProcessRow[]>();
  for (const row of rows) {
    if (row.pid === row.ppid) continue;
    const list = byParent.get(row.ppid);
    if (list) list.push(row);
    else byParent.set(row.ppid, [row]);
  }
  const own = new Set<number>();
  const stack = [rootPid];
  for (let pid = stack.pop(); pid !== undefined; pid = stack.pop()) {
    if (own.has(pid)) continue;
    own.add(pid);
    stack.push(...(byParent.get(pid) ?? []).map((row) => row.pid));
  }
  let ownMb = 0;
  let othersMb = 0;
  const sums = new Map<string, number>();
  for (const row of rows) {
    const mb = row.bytes / MB;
    if (own.has(row.pid)) {
      ownMb += mb;
      continue;
    }
    if (SYSTEM.test(row.name.replace(/\.exe$/i, ""))) continue;
    othersMb += mb;
    const name = friendly(row.name);
    sums.set(name, (sums.get(name) ?? 0) + mb);
  }
  const programs = [...sums]
    .map(([name, mb]) => ({ name, mb: Math.round(mb) }))
    .filter((program) => program.mb >= WORTH_NAMING_MB)
    .sort((left, right) => right.mb - left.mb)
    .slice(0, 3);
  return { ownMb, othersMb, programs };
}

export function memoryCrowd(input: {
  rows: ProcessRow[];
  rootPid: number;
  freeMb: number;
  totalMb: number;
  /** Memory still usable for new work now (may be below zero). */
  roomMb: number;
  /** What each waiting coworker needs. */
  waitingCostsMb: number[];
}): MemoryCrowd | null {
  const { ownMb, othersMb, programs } = otherPrograms(input.rows, input.rootPid);
  const largest = programs[0];
  // Sahkarmi itself is the large one: naming other programs would be unfair.
  if (!largest || othersMb < ownMb || input.waitingCostsMb.length === 0) return null;
  let room = input.roomMb + largest.mb;
  let couldStart = 0;
  for (const cost of [...input.waitingCostsMb].sort((a, b) => a - b)) {
    if (cost > room) break;
    room -= cost;
    couldStart += 1;
  }
  return {
    usedPercent: Math.min(99, Math.round(100 - (input.freeMb / input.totalMb) * 100)),
    programs,
    couldStart,
  };
}
