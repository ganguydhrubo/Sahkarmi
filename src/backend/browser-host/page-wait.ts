import { isRecord } from "../protocol";

/**
 * A coworker started something on a page that takes time (a picture, an export, a long answer)
 * and waits for its result here, without using its AI. One look a second.
 */
export interface PageWait {
  /** This text is on the page. */
  text?: string;
  /** This text is no longer on the page. */
  gone?: string;
  /** A CSS selector that matches something visible. */
  element?: string;
  /** A download that this page started has finished. */
  download?: boolean;
}

export interface PageWaitResult {
  done: boolean;
  /** What ended the wait, or how the page looked at the limit. */
  seen: string;
  waitedSeconds: number;
  /** The page still shows that it is at work. */
  busy: boolean;
  files?: string[];
}

export const MAX_WAIT_MINUTES = 15;

export const WAIT_DESCRIPTION =
  "Wait on a page until a result is there. Use it after you started something that takes time: a " +
  "picture, video or file being made, an export, an upload or download, a long answer of another " +
  "AI in a page, a form that shows processing. Name what you wait for: text (words that appear), " +
  "gone (words that disappear), element (a CSS selector that becomes visible) or download true. " +
  "With none of them it waits until the page stops showing that it is busy. minutes is the limit " +
  "(default 5, at most 15). It costs nothing while it waits. A started job is not a finished one: " +
  "after the wait look at the result, bring it to the owner (save the picture or file into your " +
  "folder and show it), then say done. When the answer has done: false, call it again if the page " +
  "is still at work; otherwise say what you saw and what you will do, never that it is done.";

export function parseWait(args: Record<string, unknown>): PageWait {
  const word = (key: string) => {
    const value = args[key];
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
  };
  const text = word("text");
  const gone = word("gone");
  const element = word("element");
  return {
    ...(text ? { text } : {}),
    ...(gone ? { gone } : {}),
    ...(element ? { element } : {}),
    ...(args.download === true ? { download: true } : {}),
  };
}

export function waitMinutes(value: unknown): number {
  const minutes = typeof value === "number" && Number.isFinite(value) ? value : 5;
  return Math.min(MAX_WAIT_MINUTES, Math.max(0.05, minutes));
}

/** A visible mark that the page is at work: aria-busy, a progress bar, a "stop generating" button. */
export const BUSY_SOURCE = `(() => {
  const shown = (node) => {
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return box.width > 1 && box.height > 1 && style.visibility !== 'hidden' && style.display !== 'none';
  };
  const marks = '[aria-busy="true"], [role="progressbar"]:not([aria-valuenow="100"]), progress:not([value="100"])';
  if ([...document.querySelectorAll(marks)].some(shown)) return true;
  const stop = /stop.?(generating|streaming|response|answering|creating)|stop-button|cancel (generation|upload|export)/i;
  if ([...document.querySelectorAll('button, [role="button"]')].some((node) =>
    stop.test([node.getAttribute('aria-label') || '', node.getAttribute('data-testid') || '',
      (node.textContent || '').slice(0, 60)].join(' ')) && shown(node))) return true;
  const status = [...document.querySelectorAll('[role="status"], [aria-live]')].filter(shown)
    .map((node) => (node.textContent || '').trim()).filter((text) => text.length < 120);
  return status.some((text) =>
    /^(generating|creating|processing|uploading|exporting|rendering|preparing|loading)\\b/i.test(text));
})()`;

/** What the wait looks at. The text a coworker waits for is data here, never code. */
export function waitScript(wait: PageWait): string {
  return `(() => {
  const wait = ${JSON.stringify(wait).replace(/</g, "\\u003c")};
  const body = (document.body ? document.body.innerText : '').toLowerCase();
  const has = (words) => body.includes(words.toLowerCase());
  let element = false;
  let badElement = false;
  if (wait.element) {
    try {
      element = [...document.querySelectorAll(wait.element)].some((node) => {
        const box = node.getBoundingClientRect();
        return box.width > 1 && box.height > 1 &&
          (node.tagName !== 'IMG' || (node.complete && node.naturalWidth > 0));
      });
    } catch { badElement = true; }
  }
  return { text: wait.text ? has(wait.text) : false, gone: wait.gone ? !has(wait.gone) : false,
    element, badElement, busy: ${BUSY_SOURCE} };
})()`;
}

export interface PageLook {
  text: boolean;
  gone: boolean;
  element: boolean;
  badElement: boolean;
  busy: boolean;
}

export function readLook(value: unknown): PageLook | null {
  if (!isRecord(value)) return null;
  return {
    text: value.text === true,
    gone: value.gone === true,
    element: value.element === true,
    badElement: value.badElement === true,
    busy: value.busy === true,
  };
}

export interface WaitEyes {
  look(): Promise<PageLook | null>;
  loading(): boolean;
  /** The tab is still there. */
  open(): boolean;
  /** Downloads this page has running, and the files that finished since the wait began. */
  downloads(): { running: number; files: string[] };
  stopped(): boolean;
  pause(ms: number): Promise<void>;
  now(): number;
}

const LOOK_MS = 1_000;
/** With nothing named, this many calm looks in a row mean that the page is done. */
const CALM_LOOKS = 4;

export async function waitOnPage(
  wait: PageWait,
  limitMs: number,
  eyes: WaitEyes,
): Promise<PageWaitResult> {
  const began = eyes.now();
  let busy = false;
  let calm = 0;
  const end = (done: boolean, seen: string): PageWaitResult => {
    const { files } = eyes.downloads();
    return {
      done,
      seen,
      waitedSeconds: Math.round((eyes.now() - began) / 1_000),
      busy: !done && busy,
      ...(files.length > 0 ? { files } : {}),
    };
  };
  const named = Boolean(wait.text || wait.gone || wait.element || wait.download);
  for (;;) {
    if (eyes.stopped()) return end(false, "The owner stopped the wait.");
    if (!eyes.open()) return end(false, "The page was closed.");
    const look = await eyes.look();
    const { running, files } = eyes.downloads();
    if (look?.badElement) return end(false, `"${wait.element}" is not a CSS selector.`);
    if (look) busy = look.busy || running > 0;
    if (look?.text) return end(true, `The page shows "${wait.text}".`);
    if (look?.gone && !eyes.loading()) return end(true, `"${wait.gone}" is gone from the page.`);
    if (look?.element) return end(true, `"${wait.element}" is on the page.`);
    if (wait.download && running === 0 && files.length > 0) {
      return end(true, "The download is finished.");
    }
    calm = look && !busy && !eyes.loading() ? calm + 1 : 0;
    if (!named && calm >= CALM_LOOKS) return end(true, "The page no longer shows that it is busy.");
    if (eyes.now() - began >= limitMs) {
      return end(
        false,
        busy ? "The page is still at work." : "What you waited for did not come; the page is calm.",
      );
    }
    await eyes.pause(Math.min(LOOK_MS, Math.max(1, limitMs - (eyes.now() - began))));
  }
}
