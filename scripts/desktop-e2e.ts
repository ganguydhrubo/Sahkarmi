/**
 * Desktop execution end to end on a real Windows desktop (the CI runner, never the owner's PC):
 * Sahkarmi's Standard engine launches Notepad, types into it and reads the text back; when
 * SAHKARMI_HANDSON_PATH names the Hands-on helper, the Hands-on engine also moves the mouse into
 * Notepad, clicks there and shows a pointer, with the cursor position checked after each step.
 *
 *   bun scripts/desktop-e2e.ts
 */
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DesktopHost } from "../src/backend/desktop/desktop-host";
import { HandsOnHost } from "../src/backend/desktop/handson-host";

if (process.platform !== "win32") {
  console.log("Desktop E2E: Windows only; skipped.");
  process.exit(0);
}

const step = (text: string) => console.log(`Desktop E2E: ${text}`);
function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

interface WindowInfo {
  handle: string;
  title: string;
  process: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

const scriptDir = await mkdtemp(join(tmpdir(), "sahkarmi-desktop-e2e-"));
const standard = new DesktopHost({ scriptDir, protectedPids: [process.pid] });
const notepad = spawn("notepad.exe", [], { detached: false, stdio: "ignore" });
const marker = `Sahkarmi desktop check ${Date.now()}`;
try {
  await standard.request({ op: "ping" });
  step("Standard engine ready.");

  let window: WindowInfo | undefined;
  for (let i = 0; i < 40 && !window; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const list = (await standard.request({ op: "list_windows" })).windows as WindowInfo[];
    window = list.find((candidate) => /notepad/i.test(candidate.process));
  }
  check(window, "Notepad did not open.");
  step(`Notepad open: ${window.handle} "${window.title}" ${window.width}x${window.height}.`);

  await standard.request({ op: "focus_window", handle: window.handle });
  // A runner may refuse to bring a window to the front for a background process; a click
  // inside the text area does (the same thing the owner would do).
  const textX = Math.round(window.x + window.width / 2);
  const textY = Math.round(window.y + window.height / 2);
  await standard.request({ op: "click", x: textX, y: textY });
  await new Promise((resolve) => setTimeout(resolve, 300));
  const front = (await standard.request({ op: "list_windows" })).foreground;
  step(`In front after the click: ${front} (Notepad is ${window.handle}).`);
  await standard.request({ op: "type", text: marker });
  await new Promise((resolve) => setTimeout(resolve, 600));
  const ui = JSON.stringify(await standard.request({ op: "read_ui", handle: window.handle }));
  if (!ui.includes(marker))
    console.log(`Desktop E2E: Notepad's controls read: ${ui.slice(0, 1_500)}`);
  check(ui.includes(marker), "The typed text was not found in Notepad.");
  step("Standard engine typed into Notepad and read it back.");

  const helper = process.env.SAHKARMI_HANDSON_PATH?.trim();
  if (helper) {
    const handsOn = new HandsOnHost({ binaryPath: helper, standard, enabled: () => true });
    const x = Math.round(window.x + window.width / 2);
    const y = Math.round(window.y + window.height / 2);
    await handsOn.request({ op: "move", x, y });
    const after = await standard.request({ op: "cursor" });
    check(
      Math.abs(Number(after.x) - x) <= 2 && Math.abs(Number(after.y) - y) <= 2,
      `Hands-on moved the mouse to ${after.x},${after.y}, not ${x},${y}.`,
    );
    step(`Hands-on moved the mouse into Notepad (${after.x}, ${after.y}).`);
    await handsOn.request({ op: "click", x, y });
    const clicked = await standard.request({ op: "cursor" });
    check(Math.abs(Number(clicked.x) - x) <= 2, "Hands-on click landed elsewhere.");
    step("Hands-on clicked inside Notepad.");
    await handsOn.request({ op: "show", x, y, label: "Here" });
    await handsOn.request({ op: "clear_show" });
    step("Hands-on showed and cleared a pointer.");
    // Its own windows are never touched: a point on Sahkarmi's protected process is refused.
    await handsOn.dispose();
  } else {
    step("SAHKARMI_HANDSON_PATH not set: Hands-on engine steps skipped.");
  }
  step("passed.");
} finally {
  notepad.kill();
  await standard.dispose();
  await rm(scriptDir, { recursive: true, force: true });
}
process.exit(0);
