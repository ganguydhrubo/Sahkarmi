// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Nothing may open a black console window on the person's screen (owner, 24 December). Sahkarmi
 * has no console, so on Windows every console program it starts opens one unless the call says
 * `windowsHide: true`. `detached: true` is as bad: the program itself has no console then, and
 * each console program IT starts (ping, PowerShell) opens a window. Tests count too: they run on
 * the owner's own computer.
 */
const CALL =
  /(?<![\w.#])(?:spawn|spawnImpl|spawnSync|execFile|execFileSync|execFileAsync|execSync|exec|fork)\(/g;

/** Programs that exist only on Mac or Linux. */
const NOT_WINDOWS = /^\w+\(\s*(?:"\/(?:bin|usr)\/|"codesign"|"open")/;

/** Calls whose options come in a variable, or that are meant to show: file, text, reason. */
const ALLOWED: ReadonlyArray<readonly [string, string, string]> = [
  ["backend/mac-path.ts", "execFile(file, args", "Mac only"],
  ["backend/desktop/desktop-mac-host.ts", "execFile( file, args", "Mac only"],
  ["backend/provider-setup.ts", "windowsHide: false", "the sign-in window the person asked for"],
  ["backend/provider-setup.ts", "spawnImpl(executable, signIn.args", "Linux branch"],
  ["backend/off-thread.ts", "execFile(command, args, options, done)", "options get windowsHide"],
  ["backend/chrome-browser-host.ts", "spawn(executable, args", "a browser, hidden when it works"],
  [
    "backend/chrome-browser-host.ts",
    "humanBrowserArguments(",
    "the browser the person asked to see",
  ],
];

/** `detached` is for Mac and Linux, or for a program that starts no console program itself. */
const DETACHED: ReadonlyArray<readonly [string, string]> = [
  ["backend/provider-setup.ts", "windowsHide: false"],
  ["backend/provider-setup.ts", "spawnImpl(executable, signIn.args"],
  ["backend/provider-setup.ts", '"/bin/sh"'],
  ["main/index.ts", '"-WindowStyle", "Hidden"'],
  // A copy of Node that only waits: it starts no program, so no console can open.
  ["backend/engine-guard.test.ts", 'spawn(file, ["-e", ${JSON.stringify(stay)}]'],
];

/** The whole call, from its name to the closing bracket. */
function callAt(text: string, start: number): string {
  let depth = 0;
  let quote = "";
  for (let at = text.indexOf("(", start); at < text.length; at += 1) {
    const char = text[at] as string;
    if (quote) {
      if (char === "\\") at += 1;
      else if (char === quote) quote = "";
    } else if (char === '"' || char === "'" || char === "`") quote = char;
    else if ("([{".includes(char)) depth += 1;
    else if (")]}".includes(char)) {
      depth -= 1;
      if (depth === 0) return text.slice(start, at + 1).replace(/\s+/g, " ");
    }
  }
  return text.slice(start).replace(/\s+/g, " ");
}

function consoleWindows(file: string, text: string): string[] {
  if (!/child_process/.test(text)) return [];
  return [...text.matchAll(CALL)].flatMap((match) => {
    const call = callAt(text, match.index);
    const line = `${file}:${text.slice(0, match.index).split("\n").length} ${call.slice(0, 90)}`;
    if (NOT_WINDOWS.test(call)) return [];
    if (/\bfunction $/.test(text.slice(0, match.index))) return [];
    const known = (list: ReadonlyArray<readonly string[]>) =>
      list.some(([name, part]) => name === file && call.includes(part as string));
    if (/detached: true/.test(call) && !known(DETACHED)) return [`${line} (detached)`];
    return /windowsHide: true|\.\.\.HIDDEN\b/.test(call) || known(ALLOWED) ? [] : [line];
  });
}

describe("no console window on the person's screen", () => {
  it("every program started from src is started hidden on Windows", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((name) =>
      /\.tsx?$/.test(name),
    );
    const found = files.flatMap((name) =>
      consoleWindows(name.replace(/\\/g, "/"), readFileSync(join("src", name), "utf8")),
    );
    expect(found).toEqual([]);
  });

  it("sees a call without it, and a detached one", () => {
    const head = 'import { spawn } from "node:child_process";\n';
    expect(consoleWindows("a.ts", `${head}spawn("ping", ["x)"], { cwd });`)).toHaveLength(1);
    expect(
      consoleWindows("a.ts", `${head}spawn("ping", [], { windowsHide: true, detached: true });`),
    ).toHaveLength(1);
    expect(consoleWindows("a.ts", `${head}spawn("ping", [], { windowsHide: true });`)).toEqual([]);
  });
});
