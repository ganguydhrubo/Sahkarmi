import { type ExecFileOptions, execFile } from "node:child_process";
import { promisify } from "node:util";
import { Worker } from "node:worker_threads";

/**
 * Answers when the program has ended, not when its output pipe closes: on Windows a program that
 * another thread starts at that moment can inherit the pipe, and a running AI then kept it open
 * until the time limit, 25 seconds. What was written before the end is read first.
 */
const WORKER_CODE = `
const { parentPort } = require("node:worker_threads");
const { spawn } = require("node:child_process");
parentPort.on("message", ({ id, command, args, options }) => {
  let stdout = "", stderr = "", size = 0, over = false, timer, grace;
  const done = (error) => {
    if (over) return;
    over = true; clearTimeout(timer); clearTimeout(grace);
    parentPort.postMessage({ id, stdout, error });
    if (child) { child.stdout.destroy(); child.stderr.destroy(); }
  };
  let child;
  try { child = spawn(command, args, { ...options, timeout: undefined, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); }
  catch (error) { return done(String(error.message || error)); }
  const limit = options.maxBuffer || 1024 * 1024;
  child.stdout.setEncoding("utf8"); child.stderr.setEncoding("utf8");
  let ended = null;
  const settle = () => done(ended === 0 ? null : "Command failed (" + ended + "): " + command + " " + stderr.slice(-2000));
  const quiet = () => { if (ended === null) return; clearTimeout(grace); grace = setTimeout(settle, 250); };
  child.stdout.on("data", (text) => {
    size += text.length;
    if (size > limit) { child.kill(); return done("The program wrote too much."); }
    stdout += text; quiet();
  });
  child.stderr.on("data", (text) => { stderr = (stderr + text).slice(-4000); quiet(); });
  child.on("error", (error) => done(String(error.message || error)));
  child.on("exit", (code, signal) => { ended = code === null ? signal || "stopped" : code; quiet(); });
  child.on("close", settle);
  if (options.timeout) timer = setTimeout(() => { child.kill(); done("The program did not finish in time."); }, options.timeout);
});
`;
const IDLE_MS = 30_000;

interface Reply {
  id: number;
  stdout: string;
  error: string | null;
}

let worker: Worker | null = null;
let idle: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;
const waiting = new Map<number, (reply: Reply) => void>();

function open(): Worker {
  if (worker) return worker;
  const started = new Worker(WORKER_CODE, { eval: true });
  started.unref();
  started.on("message", (reply: Reply) => waiting.get(reply.id)?.(reply));
  const end = (error: string) => {
    if (worker === started) worker = null;
    for (const [id, settle] of [...waiting]) settle({ id, stdout: "", error });
  };
  started.on("error", (error) => end(String(error)));
  started.on("exit", () => end("The helper thread ended."));
  worker = started;
  return started;
}

/**
 * Runs a program and gives its output, like execFile, but started from another thread. Windows
 * checks a program the first time Sahkarmi starts it, and the thread that starts it waits: up to
 * 1.8 seconds in which the whole window stood still.
 */
export async function runOffThread(
  command: string,
  args: readonly string[],
  options: Pick<ExecFileOptions, "timeout" | "windowsVerbatimArguments" | "maxBuffer"> = {},
): Promise<string> {
  const hidden = { ...options, windowsHide: true };
  let thread: Worker;
  try {
    thread = open();
  } catch {
    // No thread to be had (very little memory): the usual way still works.
    return String((await promisify(execFile)(command, [...args], hidden)).stdout);
  }
  clearTimeout(idle);
  const id = nextId++;
  const reply = await new Promise<Reply>((resolve) => {
    waiting.set(id, resolve);
    thread.postMessage({ id, command, args: [...args], options: hidden });
  });
  waiting.delete(id);
  if (waiting.size === 0) {
    idle = setTimeout(() => {
      if (waiting.size === 0) void worker?.terminate();
    }, IDLE_MS);
    idle.unref?.();
  }
  if (reply.error !== null) throw new Error(reply.error);
  return reply.stdout;
}
