import { type ExecFileOptions, execFile } from "node:child_process";
import { promisify } from "node:util";
import { Worker } from "node:worker_threads";

const WORKER_CODE = `
const { parentPort } = require("node:worker_threads");
const { execFile } = require("node:child_process");
parentPort.on("message", ({ id, command, args, options }) => {
  const done = (error, stdout) => parentPort.postMessage({
    id, stdout: String(stdout || ""), error: error ? String(error.message || error) : null,
  });
  try { execFile(command, args, options, done); } catch (error) { done(error, ""); }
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
