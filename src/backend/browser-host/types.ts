import type { BrowserControlState, BrowserTab } from "../../shared/ipc";

/** What the browser tells its listeners: the tab list changed, or who drives it changed. */
export interface BrowserHostEvents {
  changed: [tabs: BrowserTab[], activeTabId: string | null];
  controlChanged: [state: BrowserControlState];
}

/** One tab as it is written to the browser state file. */
export interface StoredBrowserTab {
  id: string;
  url: string;
  ownerThreadId: string | null;
  ownerBotId: string | null;
  /** When it was last used; missing in a list saved before 0.43. */
  lastUsed?: number;
  title?: string;
  /** The owner opened it: it is never closed by itself. */
  ownerOpened?: boolean;
}

/** The browser state file, shared by both browser engines. */
export interface StoredBrowserState {
  version: 1;
  activeTabId: string | null;
  tabs: StoredBrowserTab[];
}

/** One control on the page, with the ref a coworker acts on. */
export interface BrowserSnapshotElement {
  ref: string;
  tag: string;
  role: string | null;
  name: string;
  disabled: boolean;
}

/** A reading of a page: its text and the controls a coworker can act on. */
export interface BrowserSnapshot {
  tabId: string;
  revision: number;
  title: string;
  url: string;
  text: string;
  elements: BrowserSnapshotElement[];
  /** Something the coworker should follow up on (a new tab, a file picker). */
  notice?: string;
}

/** One thing a coworker does in a page. */
export type BrowserAction =
  | { type: "click"; ref: string }
  | { type: "type"; ref?: string; text: string; submit?: boolean }
  | { type: "key"; key: string }
  | { type: "paste"; text?: string }
  | { type: "scroll"; deltaY: number }
  | { type: "upload"; ref: string; paths: string[] }
  | { type: "back" }
  | { type: "forward" }
  | { type: "reload" };
