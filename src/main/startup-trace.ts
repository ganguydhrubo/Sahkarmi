import { appendFileSync } from "node:fs";

const file = process.env.SAHKARMI_START_TRACE;

/** Fixed event names only; no user text, filenames, or personal data enter the trace. */
export function traceStart(point: string): void {
  if (!file) return;
  try {
    appendFileSync(file, `${JSON.stringify({ point, ms: Math.round(performance.now()) })}\n`);
  } catch {
    // A diagnostic trace must not affect startup.
  }
}
