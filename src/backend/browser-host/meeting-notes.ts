/**
 * Meeting notes: what a web meeting (Google Meet, Zoom, Teams on the web) shows as live captions
 * is collected in the page while the coworker listens, so it can write the notes afterwards.
 * Captions vanish from the screen within seconds, and a snapshot only ever sees the last line.
 * Runs in its own isolated world: the page cannot see or change what is collected.
 */

export const CAPTION_WORLD_ID = 4712;

export type MeetingNotesAction = "start" | "read" | "stop";

export interface MeetingNotesReading {
  recording: boolean;
  lineCount: number;
  /** Everything heard so far, one caption line per row, oldest first (the end kept if long). */
  text: string;
  note?: string;
}

/** Longest text handed back in one call: the newest part is kept. */
export const MEETING_TEXT_LIMIT = 40_000;

export const MEETING_NOTES_DESCRIPTION =
  "Meeting notes for a call open in a tab (Google Meet, Zoom, Teams or any web meeting). " +
  "First turn on the meeting's captions (CC / subtitles) on the page, then call with action " +
  "'start'. 'read' returns everything said so far as text; 'stop' ends listening and returns " +
  "it all. Write the notes from that text: a short summary, decisions, and action items with " +
  "who does what. Captions are lost if the page reloads, so do not reload a meeting tab.";

export function isMeetingNotesAction(value: unknown): value is MeetingNotesAction {
  return value === "start" || value === "read" || value === "stop";
}

/** The page script for one action; its result is a MeetingNotesReading. */
export function meetingNotesScript(action: MeetingNotesAction): string {
  return `(() => {
  const KEY = "__sahkarmiMeetingNotes";
  const LIMIT = ${MEETING_TEXT_LIMIT};
  const read = (state, recording, note) => {
    const rows = state ? state.lines.map((line) => line.text) : [];
    let text = rows.join("\\n");
    if (text.length > LIMIT) text = "…" + text.slice(text.length - LIMIT);
    return { recording, lineCount: rows.length, text, ...(note ? { note } : {}) };
  };
  const action = ${JSON.stringify(action)};
  let state = window[KEY];
  if (action === "read") {
    return read(state, !!state, state ? undefined : "Not listening: call with action 'start' first.");
  }
  if (action === "stop") {
    if (!state) return read(null, false, "Was not listening.");
    state.observer.disconnect();
    clearTimeout(state.timer);
    delete window[KEY];
    return read(state, false);
  }
  if (state) return read(state, true, "Already listening.");
  const SELECTOR = [
    "[aria-live]",
    "[role=log]",
    "[class*=caption i]",
    "[class*=subtitle i]",
    "[class*=transcript i]",
    "[data-tid*=caption i]",
  ].join(",");
  state = { lines: [], seen: new Map(), observer: null, timer: 0 };
  window[KEY] = state;
  const take = (element) => {
    if (element.closest("[aria-hidden=true]")) return;
    const text = (element.innerText || element.textContent || "").replace(/\\s+/g, " ").trim();
    if (!text || text.length > 2000) return;
    if (state.seen.get(element) === text) return;
    state.seen.set(element, text);
    const last = state.lines[state.lines.length - 1];
    // A caption grows word by word: a longer version of the last line replaces it.
    if (last && last.element === element && text.startsWith(last.text.slice(0, 24))) {
      last.text = text;
      return;
    }
    if (state.lines.some((line) => line.text === text)) return;
    state.lines.push({ element, text });
    if (state.lines.length > 5000) state.lines.splice(0, state.lines.length - 5000);
  };
  const scan = () => {
    for (const element of document.querySelectorAll(SELECTOR)) {
      // Only the innermost matching box: a wrapper repeats what its children already gave.
      if (element.querySelector(SELECTOR)) continue;
      take(element);
    }
  };
  state.observer = new MutationObserver(() => {
    clearTimeout(state.timer);
    state.timer = setTimeout(scan, 350);
  });
  state.observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
  });
  scan();
  return read(state, true, "Listening. Make sure the meeting's captions are on.");
})()`;
}

/** Checks what a page handed back. */
export function asMeetingNotesReading(value: unknown): MeetingNotesReading {
  if (!value || typeof value !== "object") throw new Error("The page did not answer.");
  const raw = value as Record<string, unknown>;
  return {
    recording: raw.recording === true,
    lineCount: typeof raw.lineCount === "number" ? raw.lineCount : 0,
    text: typeof raw.text === "string" ? raw.text.slice(-MEETING_TEXT_LIMIT - 1) : "",
    ...(typeof raw.note === "string" ? { note: raw.note } : {}),
  };
}
