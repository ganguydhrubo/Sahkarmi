import type { BrowserAction, BrowserSnapshot, BrowserSnapshotElement } from "./types";

/**
 * A page that changed since the coworker read it (C0c point 1). "Stale browser references" was
 * its most repeated error: 182 times in 40 days on the owner's PC. Now the tool reads the page
 * again by itself. When the same control is there, once and beyond doubt, the action is done on
 * it; otherwise nothing is done and the coworker gets the new page in the same answer.
 */

const STALE = /stale browser references|element is no longer on the page/i;
const FIELDS = new Set(["input", "textarea", "select", "a"]);
const READINGS_PER_TAB = 2;
const TABS_KEPT = 40;

type Reading = Pick<BrowserSnapshot, "url" | "elements">;

export function isStaleError(error: unknown): boolean {
  return STALE.test(error instanceof Error ? error.message : String(error));
}

/** "#/order/1" and "#!order/1" name a page of their own in some web apps; "#top" does not (F3). */
const pageOf = (url: string) => url.replace(/#(?![/!]).*$/, "").replace(/\/+$/, "");
const isSame = (a: BrowserSnapshotElement | undefined, b: BrowserSnapshotElement | undefined) =>
  a?.tag === b?.tag && a?.role === b?.role && a?.name === b?.name;

/** The last readings of each page, only to know what an old reference stood for. */
export class PageReadings {
  readonly #tabs = new Map<string, Reading[]>();

  remember(tabId: string, reading: Reading): void {
    const kept = [
      { url: reading.url, elements: reading.elements },
      ...(this.#tabs.get(tabId) ?? []),
    ];
    this.#tabs.delete(tabId);
    this.#tabs.set(tabId, kept.slice(0, READINGS_PER_TAB));
    while (this.#tabs.size > TABS_KEPT) this.#tabs.delete(this.#tabs.keys().next().value as string);
  }

  forget(tabId: string): void {
    this.#tabs.delete(tabId);
  }

  /** The new reference of the control an old one stood for, or null when there is any doubt. */
  sameControl(tabId: string, ref: string, fresh: Reading): string | null {
    const old = this.#tabs
      .get(tabId)
      ?.find((reading) => reading.elements.some((element) => element.ref === ref));
    if (!old || pageOf(old.url) !== pageOf(fresh.url)) return null;
    const at = old.elements.findIndex((element) => element.ref === ref);
    const wanted = old.elements[at];
    if (!wanted?.name || wanted.disabled) return null;
    if (old.elements.filter((element) => isSame(element, wanted)).length !== 1) return null;
    const matches = fresh.elements.filter((element) => isSame(element, wanted));
    const match = matches[0];
    if (matches.length !== 1 || !match || match.disabled) return null;
    if (!FIELDS.has(match.tag)) {
      // A "Delete" button may now belong to something else: what stands beside it must match.
      const now = fresh.elements.indexOf(match);
      const besideSame =
        isSame(old.elements[at - 1], fresh.elements[now - 1]) &&
        isSame(old.elements[at + 1], fresh.elements[now + 1]);
      if (!besideSame) return null;
    }
    return match.ref;
  }
}

/** The same action on the control's new reference; null when it cannot be done safely. */
export function retryAction(
  action: BrowserAction,
  sameControl: (ref: string) => string | null,
): BrowserAction | null {
  if (action.type === "scroll") return action;
  if (!("ref" in action) || !action.ref) return null;
  const ref = sameControl(action.ref);
  return ref ? ({ ...action, ref } as BrowserAction) : null;
}

export const NOT_DONE_NOTICE =
  "Nothing was done: the page had changed since you read it. This is the page as it is now; use these references and do the step again if it is still needed.";
export const DONE_AGAIN_NOTICE =
  "The page had changed since you read it. Sahkarmi read it again, found the same control and used it.";
