import { randomUUID } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import { rm, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import {
  app,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  type Session,
  session,
  type WebContents,
  WebContentsView,
  webContents,
} from "electron";
import type {
  BrowserBounds,
  BrowserControlSession,
  BrowserControlState,
  BrowserNavigation,
  BrowserPermissionKind,
  BrowserTab,
  BrowserVisibilityInput,
  ClosedBrowserTab,
  ClosedBrowserTabs,
  SocialPlatform,
} from "../shared/ipc";
import { addTeachStep, plainAddress, type TeachStep } from "../shared/teach";
import {
  ActionMemory,
  actionMemoryEnabled,
  describeElementScript,
  type ElementLocator,
  findElementScript,
  hideSecretsEnabled,
  hideSecretsInReading,
  isElementLocator,
  isMissingElement,
  locatorLabel,
  recalledNotice,
  sameLocator,
  uniqueMatch,
} from "./browser-guard";
import { pagesOverBudget, restingSiteMessage, SiteCrashGuard, siteOfPage } from "./browser-guards";
import {
  browserLoadOptions,
  isAllowedMainUrl,
  isPersistableBrowserUrl,
  normalizeBrowserUrl,
  readBrowserState,
} from "./browser-host/addresses";
import {
  delay,
  isInputPoint,
  isSnapshotElement,
  uniqueDownloadPath,
  validateBounds,
  withTimeout,
} from "./browser-host/checks";
import {
  asMeetingNotesReading,
  CAPTION_WORLD_ID,
  isMeetingNotesAction,
  type MeetingNotesAction,
  type MeetingNotesReading,
  meetingNotesScript,
} from "./browser-host/meeting-notes";
import {
  SNAPSHOT_ELEMENT_LIMIT,
  SNAPSHOT_TEXT_LIMIT,
  snapshotScript,
} from "./browser-host/page-script";
import {
  type PageWait,
  type PageWaitResult,
  parseWait,
  readLook,
  waitMinutes,
  waitOnPage,
  waitScript,
} from "./browser-host/page-wait";
import {
  DONE_AGAIN_NOTICE,
  isStaleError,
  NOT_DONE_NOTICE,
  PageReadings,
  retryAction,
} from "./browser-host/stale-retry";
import { ClosedTabs, tabsToClose, tidySavedTabs } from "./browser-host/tab-keeping";
import {
  BROWSER_DYNAMIC_TOOLS,
  browserControlAction,
  controlSessionId,
  parseAction,
  requiredString,
  SAHKARMI_BROWSER_NAMESPACE,
} from "./browser-host/tools";
import type {
  BrowserAction,
  BrowserHostEvents,
  BrowserSnapshot,
  StoredBrowserState,
  StoredBrowserTab,
} from "./browser-host/types";
import { type CdpSend, pasteEventScript, pressCdpKey, typeIntoFocus } from "./browser-keys";
import { permissionKinds, siteOf } from "./browser-permission-desk";
import { profileFolderName, profilePartition } from "./browser-profiles";
import { persistentBrowserUrl } from "./browser-state";
import { attachContextMenu } from "./context-menu";
import { isSmallPc, readMemory } from "./memory-pressure";
import {
  type HelpHint,
  type HelpPage,
  type HelpSignal,
  type HelpStep,
  helpLookScript,
  OwnerHelpWatch,
} from "./owner-help-watch";
import type { DynamicToolCallParams, DynamicToolResult } from "./protocol";
import { isRecord } from "./protocol";
import {
  ACCOUNT_COOKIES,
  linkedinAccountFromRedirect,
  siteOfHost,
  siteOfUrl,
} from "./publishing-accounts";
import { readTeachLine, teachRecorderScript } from "./teach-recorder";

export type {
  BrowserAction,
  BrowserHostEvents,
  BrowserSnapshot,
  StoredBrowserState,
  StoredBrowserTab,
};
export {
  BROWSER_DYNAMIC_TOOLS,
  delay,
  isAllowedMainUrl,
  isInputPoint,
  isPersistableBrowserUrl,
  isSnapshotElement,
  normalizeBrowserUrl,
  readBrowserState,
  SAHKARMI_BROWSER_NAMESPACE,
  snapshotScript,
  uniqueDownloadPath,
  validateBounds,
  withTimeout,
};

/** How long the window says that a link was not followed. */
const REFUSED_SHOWN_MS = 10_000;

/** Everything the host keeps about one tab, awake (with a page) or asleep (address only). */
interface InternalTab {
  id: string;
  /** The live page; null while the tab sleeps. */
  view: WebContentsView | null;
  /** The address to load when the tab wakes (kept up to date while it is awake). */
  requestedUrl: string;
  title: string;
  lastUsed: number;
  /** When the current live page was made; 0 when there is none. */
  liveSince: number;
  ownerTyped: boolean;
  /** The owner opened it themselves: it never closes by itself. */
  ownerOpened: boolean;
  /** Tabs a link opened during the running coworker action. */
  openedTabs: string[];
  /** Coworker operations running or waiting in this tab. */
  busy: number;
  mutedWhileHidden?: boolean;
  ownerThreadId: string | null;
  ownerBotId: string | null;
  revision: number;
  /** ref -> what the element is called, for approvals. */
  labels: Map<string, string>;
  /** This tab's operations, one after another. */
  queue: Promise<void>;
  stale: boolean;
  ownerTouched: boolean;
  coworkerTyped: boolean;
  loadFailed: boolean;
  /** Its last load brought no page at all, not even the site's own error page. */
  noPage: boolean;
  /** When the page last asked for something that is not a web page (a mail, a phone call). */
  refusedAt: number;
  lastAutoReload: number;
}

const STALE_REFS_MESSAGE = "Stale browser references. Take a fresh snapshot before acting.";
/** Time a page gets for one script, action or capture. */
const PAGE_CALL_LIMIT_MS = 10_000;

/** Actions that can change what a site stores (a scroll or a back never does). */
const CHANGING_ACTIONS = new Set<BrowserAction["type"]>([
  "click",
  "type",
  "key",
  "paste",
  "upload",
]);
const OWNER_INPUT = new Set(["mouseDown", "keyDown", "rawKeyDown", "char"]);
/** How long saving an open file may take before the coworker is told to look later. */
const PAGE_SAVE_LIMIT_MS = 90_000;
/** Apart from the page's scripts and from the other watchers of the app. */
const HELP_WORLD_ID = 4713;
/** Actions that leave unsaved input in the page. */
const TYPING_ACTIONS = new Set<BrowserAction["type"]>(["type", "key", "paste", "upload"]);

/**
 * How long to wait before reloading an out-of-date tab: null when it must not be reloaded at
 * all (the owner or a coworker has unsaved input there, or it is an error page), otherwise the
 * milliseconds left until the tab may be reloaded again.
 */
/** A page with nothing on it: a new tab nobody went anywhere with. */
export function isEmptyPage(url: string | null | undefined): boolean {
  const address = (url ?? "").trim().toLowerCase();
  return address === "" || address === "about:blank" || address.startsWith("chrome://newtab");
}

/**
 * How long an awake page may stay unused before it sleeps. An empty page holds a whole page
 * process (about 100 MB) for nothing: one minute (A13 point 9: three empty "New tab" pages were
 * awake on the owner's laptop). Any other page: the usual time, five minutes on an 8 GB PC (C0).
 */
export function idleSleepAfter(
  url: string | null | undefined,
  usualMs: number,
  smallPc = false,
): number {
  if (isEmptyPage(url)) return Math.min(usualMs, EMPTY_PAGE_SLEEP_MS);
  return smallPc ? Math.min(usualMs, SMALL_PC_SLEEP_MS) : usualMs;
}

const EMPTY_PAGE_SLEEP_MS = 60_000;
const SMALL_PC_SLEEP_MS = 5 * 60_000;

export function staleReloadDelay(
  tab: {
    stale: boolean;
    ownerTouched: boolean;
    /** Keys the owner typed since the page loaded, even before the coworker's change. */
    ownerTyped?: boolean;
    coworkerTyped: boolean;
    loadFailed: boolean;
    lastAutoReload: number;
  },
  now: number,
  minimumGapMs: number,
): number | null {
  if (!tab.stale || tab.ownerTouched || tab.ownerTyped || tab.coworkerTyped || tab.loadFailed) {
    return null;
  }
  return Math.max(0, tab.lastAutoReload + minimumGapMs - now);
}

/**
 * Tabs that show the same site as the tab a coworker just changed. Their page was loaded
 * before the change, so it is out of date (a draft saved in one tab is not in the other).
 * Only the same coworker's tabs: another coworker's browser is signed in separately (often as
 * another account), so its pages are never reloaded because of a colleague's work.
 */
export function sameSiteTabIds(
  tabs: Array<{ id: string; url: string; ownerBotId?: string | null }>,
  actedTabId: string,
  actedUrl: string,
  actedOwnerBotId?: string | null,
): string[] {
  const origin = webOrigin(actedUrl);
  if (!origin) return [];
  return tabs
    .filter(
      (tab) =>
        tab.id !== actedTabId &&
        webOrigin(tab.url) === origin &&
        (actedOwnerBotId === undefined || (tab.ownerBotId ?? null) === actedOwnerBotId),
    )
    .map((tab) => tab.id);
}

/**
 * The tab the browser panel may show to the owner while they look at one coworker: the
 * selected tab when it is that coworker's, otherwise that coworker's most recently used tab,
 * otherwise none (the panel stays empty rather than showing a colleague's page).
 * `viewer` undefined means nobody in particular is looking (the old behaviour).
 */
export function tabForViewer(
  tabs: Array<{
    id: string;
    ownerBotId: string | null;
    ownerThreadId: string | null;
    lastUsed: number;
  }>,
  activeTabId: string | null,
  viewer: { botId: string | null; threadId: string | null } | undefined,
): string | null {
  if (!viewer) return activeTabId;
  const visible = (tab: (typeof tabs)[number]) =>
    tab.ownerBotId
      ? tab.ownerBotId === viewer.botId
      : Boolean(viewer.threadId && tab.ownerThreadId === viewer.threadId);
  const active = tabs.find((tab) => tab.id === activeTabId);
  if (active && visible(active)) return active.id;
  let best: (typeof tabs)[number] | null = null;
  for (const tab of tabs) {
    if (visible(tab) && (!best || tab.lastUsed > best.lastUsed)) best = tab;
  }
  return best?.id ?? null;
}

function webOrigin(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.origin : null;
  } catch {
    return null;
  }
}

/** What an action returns unless the coworker asks for a snapshot: enough to pick the next step. */
export interface BrowserActStatus {
  tabId: string;
  revision: number;
  title: string;
  url: string;
  /** The address changed, so this is a different page. */
  navigated: boolean;
  /** The page is still loading; a snapshot a moment later sees more. */
  loading: boolean;
  /** Whether refs from the last snapshot still work, or the page was replaced. */
  refs: "valid" | "stale";
  /** The focused element, so typing without a ref goes to a known place. */
  focus: string | null;
  notice?: string;
}

export interface BrowserActOptions {
  /** true: read the page and new refs in the same call. false: a short status only. */
  snapshot?: boolean;
}

/** A tab's ref bookkeeping, shared by both browser engines. */
interface RefTab {
  id: string;
  revision: number;
  labels: Map<string, string>;
}

/** A hidden page gets this long, this many times, to paint before its preview is taken. */
const PREVIEW_PAINT_MS = 120;
const PREVIEW_WIDTH = 480;
const PREVIEW_JPEG_QUALITY = 70;
/** The picture that stands in for the live page keeps its size: letters must stay sharp. */
const STILL_JPEG_QUALITY = 90;
/**
 * A coworker's screenshot: at most this wide, as JPEG. A full-size PNG of a large page took
 * a long encode on the main thread and several MB for the model to read.
 */
const SCREENSHOT_MAX_WIDTH = 1280;
const SCREENSHOT_JPEG_QUALITY = 80;

/** A screenshot as the model gets it: resized to SCREENSHOT_MAX_WIDTH, JPEG. */
/**
 * `cssWidth` is the page's (or element's) width in CSS pixels. Captures come in screen pixels,
 * 1.25-2x larger on scaled Windows displays; scaling back to CSS size makes the picture lighter
 * for the model and its coordinates match the page's.
 */
export function screenshotDataUrl(image: Electron.NativeImage, cssWidth?: number): string {
  const width =
    cssWidth && Number.isFinite(cssWidth) && cssWidth >= 1
      ? Math.min(SCREENSHOT_MAX_WIDTH, Math.round(cssWidth))
      : SCREENSHOT_MAX_WIDTH;
  if (image.isEmpty?.()) throw new Error("The page could not be drawn, so there is no picture.");
  const small = image.getSize().width > width ? image.resize({ width, quality: "good" }) : image;
  return `data:image/jpeg;base64,${small.toJPEG(SCREENSHOT_JPEG_QUALITY).toString("base64")}`;
}
/** Pages change their title and loading state many times a second; the app hears at most this often. */
const CHANGE_EVENT_MIN_MS = 250;
/** "Recently closed" tabs, beside the state file. */
const CLOSED_TABS_FILE = "sahkarmi-browser-closed-v1.json";
const PREVIEW_PAINT_ATTEMPTS = 12;
/** A coworker waits at most this long for a page that just woke up or opened to load. */
const FIRST_LOAD_WAIT_MS = 15_000;

/** The page's picture, or null while it has not painted yet. */
async function captureIfPainted(view: WebContentsView, fullSize: boolean): Promise<string | null> {
  try {
    const image = await withTimeout(view.webContents.capturePage(), 5_000, "Preview timed out.");
    if (image.isEmpty()) return null;
    if (fullSize) {
      return `data:image/jpeg;base64,${image.toJPEG(STILL_JPEG_QUALITY).toString("base64")}`;
    }
    // A page card is small. A full-size PNG is encoded on the main thread and blocks the whole app.
    const small =
      image.getSize().width > PREVIEW_WIDTH ? image.resize({ width: PREVIEW_WIDTH }) : image;
    return `data:image/jpeg;base64,${small.toJPEG(PREVIEW_JPEG_QUALITY).toString("base64")}`;
  } catch {
    return null;
  }
}

const SHARED_PARTITION = "persist:sahkarmi-browser";
const SIGN_IN_SPLIT_MARKER = "browser-signins-split.json";
/** Session cookies are kept this long past their last change (a site's own expiry wins sooner). */
export const KEPT_SESSION_COOKIE_DAYS = 30;
const COOKIE_KEEP_DELAY_MS = 1_000;

/**
 * The same cookie stored with an expiry, so it survives a restart; null for a cookie that is
 * persistent already or has no usable host.
 */
export function keptSessionCookie(
  cookie: Pick<
    Electron.Cookie,
    | "name"
    | "value"
    | "domain"
    | "hostOnly"
    | "path"
    | "secure"
    | "httpOnly"
    | "session"
    | "sameSite"
  >,
  now: number,
): Electron.CookiesSetDetails | null {
  if (!cookie.session) return null;
  const host = (cookie.domain ?? "").replace(/^\./, "");
  if (!host) return null;
  return {
    url: `${cookie.secure ? "https" : "http"}://${host}${cookie.path ?? "/"}`,
    name: cookie.name,
    value: cookie.value,
    ...(cookie.hostOnly ? {} : { domain: cookie.domain }),
    path: cookie.path,
    secure: cookie.secure,
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite,
    expirationDate: Math.floor(now / 1000) + KEPT_SESSION_COOKIE_DAYS * 24 * 60 * 60,
  };
}

/**
 * Sites that share one sign-in: being signed in to one of them is kept in cookies of the others.
 * Only well-known families are listed, so ad and tracker cookies of unrelated sites are still
 * left to expire as before.
 */
const SIGN_IN_FAMILIES: ReadonlyArray<ReadonlySet<string>> = [
  new Set([
    "facebook.com",
    "fb.com",
    "instagram.com",
    "messenger.com",
    "meta.com",
    "threads.net",
    "threads.com",
    "whatsapp.com",
  ]),
  new Set(["google.com", "google.co.in", "youtube.com", "gmail.com"]),
  new Set(["microsoft.com", "live.com", "microsoftonline.com", "office.com", "outlook.com"]),
  new Set(["x.com", "twitter.com"]),
];

/** True when a cookie of `cookieSite` belongs to the sign-in of a page on `openSite`. */
export function sharesSignIn(cookieSite: string, openSite: string | null): boolean {
  if (!cookieSite || !openSite) return false;
  if (cookieSite === openSite) return true;
  return SIGN_IN_FAMILIES.some((family) => family.has(cookieSite) && family.has(openSite));
}

/** True when the noted session cookie is still the one in the browser, unchanged. */
export function stillCurrent(
  noted: Pick<Electron.Cookie, "name" | "value" | "domain" | "path">,
  now: ReadonlyArray<Pick<Electron.Cookie, "name" | "value" | "domain" | "path" | "session">>,
): boolean {
  return now.some(
    (cookie) =>
      cookie.session === true &&
      cookie.name === noted.name &&
      cookie.value === noted.value &&
      (cookie.domain ?? "") === (noted.domain ?? "") &&
      (cookie.path ?? "/") === (noted.path ?? "/"),
  );
}

/**
 * Which one coworker receives each site's sign-in when the old shared browser is split: the
 * one with the most open pages of that site, then the most recorded uses, then the first seen.
 */
export function signInKeepers(
  tabs: Array<{ botId: string; url: string }>,
  usedPages: Array<{ botId: string; url: string }>,
): Map<string, string> {
  const score = new Map<string, Map<string, number>>();
  const add = (botId: string, url: string, weight: number) => {
    const site = siteOfUrl(url);
    if (!site) return;
    const bots = score.get(site) ?? new Map<string, number>();
    bots.set(botId, (bots.get(botId) ?? 0) + weight);
    score.set(site, bots);
  };
  for (const tab of tabs) add(tab.botId, tab.url, 1_000);
  for (const used of usedPages) add(used.botId, used.url, 1);
  const keepers = new Map<string, string>();
  for (const [site, bots] of score) {
    let best: [string, number] | null = null;
    for (const entry of bots) if (!best || entry[1] > best[1]) best = entry;
    if (best) keepers.set(site, best[0]);
  }
  return keepers;
}

/** Each coworker's browser data lives in a partition of its own. */
export function browserPartition(botId: string): string {
  return `${SHARED_PARTITION}-${botId}`;
}

export interface BrowserRestoreOptions {
  /** The coworker a saved tab's chat belongs to. */
  botOfThread?: (threadId: string) => string | null;
  botIds?: string[];
  /** Pages coworkers are known to have used, besides their saved tabs. */
  usedPages?: Array<{ botId: string; url: string }>;
  /**
   * The same, read only when needed: just once, for the one-time sign-in split. Reading the
   * whole permission audit at every start delayed the window for nothing.
   */
  loadUsedPages?: () => Promise<Array<{ botId: string; url: string }>>;
}

export class BrowserHost implements CoworkerBrowser {
  /** A finished tool call keeps its control session, as "waiting", this long. */
  static readonly CONTROL_IDLE_GRACE_MS = 1_200;
  /** How long after a coworker's last change the owner's open page of that site reloads. */
  /** Quiet time after a coworker's last change before the shown tab is reloaded. */
  static STALE_REFRESH_MS = 5_000;
  /** A tab is reloaded by itself at most this often, however busy the coworker is. */
  static STALE_MIN_GAP_MS = 30_000;
  /** After the owner picks a tab, a coworker working elsewhere does not take the panel this long. */
  static OWNER_PICK_HOLD_MS = 30_000;
  /** Changes to the tab list closer together than this are saved in one write. */
  static PERSIST_DELAY_MS = 500;
  /** A hidden tab nobody used for this long sleeps: its page is freed, the tab stays listed. */
  static IDLE_SLEEP_MS = 15 * 60_000;
  /** More pages than this are put to sleep, least recently used first. Each one is a process. */
  static MAX_AWAKE_TABS = 6;
  /** A page used more recently than this stays awake whatever the count: a coworker may be on it. */
  static AWAKE_LIMIT_IDLE_MS = 60_000;
  /** How often the page the owner helps on is looked at (tests shorten it). */
  static HELP_LOOK_MS = 1_000;
  /** How often idle tabs are looked for. */
  static SLEEP_CHECK_MS = 60_000;
  /**
   * While the PC is short of memory: fewer pages stay awake, a page idle this long may sleep,
   * and the check runs this often. Each awake page is a renderer process of ~100-200 MB.
   */
  static PRESSURE_AWAKE_TABS = { low: 3, critical: 2 } as const;
  static PRESSURE_IDLE_MS = 20_000;
  static PRESSURE_CHECK_MS = 15_000;
  /** A browser's page cache above this size is emptied once after start (sign-ins stay). */
  static CACHE_TRIM_BYTES = 150 * 1024 * 1024;
  static CACHE_TRIM_DELAY_MS = 90_000;
  /** While the window is hidden, a page unused for this long is slowed down and muted. */
  static HIDDEN_QUIET_AFTER_MS = 2 * 60_000;
  readonly takeoverHoldsShownTabOnly = true;
  readonly #window: BrowserWindow;
  /** The owner's own browser session, also used by tabs without a coworker. */
  readonly #session: Session;
  /** Browser sessions by partition: each coworker's own, and each shared browser profile's. */
  readonly #botSessions = new Map<string, Session>();
  /** The browser profile a coworker is in (Settings > Browser profiles); null: its own browser. */
  #profileOf: ((botId: string) => string | null) | null = null;
  readonly #downloadsRoot: string;
  #downloadsFor: DownloadsFor | null = null;
  readonly #statePath: string;
  #windowHidden = false;
  /** The page on screen, hidden while the window is minimised; shown again with the window. */
  #viewHiddenWithWindow: WebContentsView | null = null;
  /** Every tab, in the order the owner sees them. */
  readonly #tabs = new Map<string, InternalTab>();
  readonly #listeners = new Set<(...args: BrowserHostEvents["changed"]) => void>();
  #changeTimer: ReturnType<typeof setTimeout> | null = null;
  #changePending = false;
  #persistTimer: ReturnType<typeof setTimeout> | null = null;
  readonly #control = new BrowserControlTracker();
  /** Settings > Features "remember clicked elements" (off by default); empty while off. */
  readonly #actionMemory = new ActionMemory();
  /** Save paths of downloads still running, so two files never get the same name. */
  readonly #reservedDownloadPaths = new Set<string>();
  #downloadAuthorizer: DownloadAuthorizer | null = null;
  #activeTabId: string | null = null;
  /** The owner has taken over: coworkers' new tabs open behind the tab the owner is using. */
  #ownerHolding = false;
  /** The tab the owner last picked, and when: their choice beats "show the working tab" briefly. */
  #ownerPick: { tabId: string; at: number } | null = null;
  /** Each coworker's tab that waits for the owner: a sign-in, a take-over or an approval. */
  #needs = new Map<string, string>();
  readonly #closed: ClosedTabs;
  /** The state file as last written: an unchanged list is not written again. */
  #savedState = "";
  #lastPersist = 0;
  /**
   * "Teach a task": while set, the owner's clicks and typing in their own pages are noted
   * as steps. Kept in memory only, never on disk; gone when the browser is handed back.
   */
  #teaching: { nonce: string; steps: TeachStep[]; onStep?: (step: TeachStep) => void } | null =
    null;
  /** Pages the owner used during this takeover (plain pages until it is handed back). */
  readonly #ownerViews = new Set<WebContentsView>();
  /** Whether the browser panel is open in the app. */
  #visible = false;
  /** The coworker whose chat the owner is looking at; the panel shows only that coworker's pages. */
  #viewer: { botId: string | null; threadId: string | null } | undefined = undefined;
  /** Where the panel sits in the window, in window pixels; null until the app says. */
  #bounds: BrowserBounds | null = null;
  /** The panel is open but has no box now (the window is minimised). */
  #boxless = false;
  /** The page shown on the panel (or last shown there). */
  #attachedView: WebContentsView | null = null;
  /** Pages added to the window. */
  readonly #mountedViews = new Set<WebContentsView>();
  readonly #getsSize = new WeakSet<WebContentsView>();
  /** State-file writes, one after another. */
  #persistQueue: Promise<void> = Promise.resolve();
  #staleRefreshTimer: ReturnType<typeof setTimeout> | null = null;
  readonly #sleepTimer: ReturnType<typeof setInterval>;
  #pressureTimer: ReturnType<typeof setTimeout> | null = null;
  #destroyed = false;
  /** Feature switches (Settings > Features); both off keep the old behaviour exactly. */
  #pageBudgetOn: () => boolean = () => false;
  #crashGuardOn: () => boolean = () => false;
  #permissionAsker: BrowserPermissionAsker | null = null;
  readonly #crashGuard = new SiteCrashGuard();

  constructor(window: BrowserWindow, downloadsRoot: string, statePath: string) {
    this.#window = window;
    this.#downloadsRoot = downloadsRoot;
    this.#statePath = statePath;
    this.#closed = new ClosedTabs(join(dirname(statePath), CLOSED_TABS_FILE));
    this.#session = session.fromPartition(SHARED_PARTITION, { cache: true });
    this.#configureSession(this.#session);
    this.#sleepTimer = setInterval(() => this.#sleepIdleTabs(), BrowserHost.SLEEP_CHECK_MS);
    this.#sleepTimer.unref?.();
  }

  /**
   * Brings back the saved tabs, all asleep: only the tab on the panel loads, and only once the
   * panel is open. A tab saved before coworkers were recorded gets the coworker of its chat.
   */
  async restore(options: BrowserRestoreOptions = {}): Promise<void> {
    const state = await readBrowserState(this.#statePath);
    const all: StoredBrowserTab[] = state.tabs.map((tab) => ({
      ...tab,
      ownerBotId:
        tab.ownerBotId ??
        (tab.ownerThreadId ? (options.botOfThread?.(tab.ownerThreadId) ?? null) : null),
    }));
    await this.#splitSharedSignIns(all, options);
    this.#scheduleCacheTrim(options.botIds ?? []);
    const now = Date.now();
    const tidy = tidySavedTabs(all, now);
    void this.#closed.load();
    const closed = tidy.closed
      .map((tab) => ({
        id: tab.id,
        url: tab.url,
        title: tab.title ?? "",
        ownerBotId: tab.ownerBotId,
        ownerThreadId: tab.ownerThreadId,
        closedAt: now,
      }))
      .reverse();
    // A list without dates is from before 0.43: the one clean-up the owner is told of.
    const undated = tidy.closed.some((tab) => tab.lastUsed === undefined);
    // A tab leaves the saved list only when "Recently closed" is proved to hold it.
    const moved = await this.#closed.add(closed, undated);
    if (!moved) this.#closed.takeBack(closed, undated);
    const saved = moved ? tidy.kept : all;
    if (saved.length === 0) return;
    for (const [index, entry] of saved.entries()) {
      const tab = this.#createTab(entry.id, entry.url, entry.ownerThreadId, entry.ownerBotId);
      // The newest tab of a coworker is the one shown first, also after a restart.
      tab.lastUsed = entry.lastUsed ?? now - (saved.length - index);
      tab.title = entry.title ?? "";
      tab.ownerOpened = entry.ownerOpened === true;
      this.#tabs.set(entry.id, tab);
    }
    if (moved && closed.length > 0) this.#schedulePersist();
    const wanted = state.activeTabId;
    this.#activeTabId = wanted && this.#tabs.has(wanted) ? wanted : (saved[0]?.id ?? null);
    this.#syncAttachedView();
    this.#emitChanged();
  }

  /**
   * Before coworkers had a browser each, every sign-in lived in one shared session. Once, each
   * coworker receives the sign-ins of the sites it was actually using, so nobody is logged out and
   * nobody inherits a colleague's other accounts. The shared session is left intact.
   */
  async #splitSharedSignIns(
    tabs: StoredBrowserTab[],
    options: BrowserRestoreOptions,
  ): Promise<void> {
    if (!options.botIds?.length) return;
    const markerPath = join(dirname(this.#statePath), SIGN_IN_SPLIT_MARKER);
    if (existsSync(markerPath)) return;
    const usedPages = options.usedPages ?? (await options.loadUsedPages?.()) ?? [];
    const shared = await this.#session.cookies.get({});
    const sites = new Map<string, Set<string>>();
    const addSite = (botId: string, url: string) => {
      const site = siteOfUrl(url);
      if (!site) return;
      if (!sites.has(botId)) sites.set(botId, new Set());
      sites.get(botId)?.add(site);
    };
    for (const tab of tabs) if (tab.ownerBotId) addSite(tab.ownerBotId, tab.url);
    for (const used of usedPages) addSite(used.botId, used.url);
    // A sign-in is one session on the website's side. Copied into several coworkers' browsers,
    // the first one that logs out, logs in again or switches account ends it for all of them
    // (Facebook then shows "Continue as ..." everywhere). Each site's sign-in goes to one coworker.
    const keeper = signInKeepers(
      tabs.flatMap((tab) => (tab.ownerBotId ? [{ botId: tab.ownerBotId, url: tab.url }] : [])),
      usedPages,
    );
    const onlyBot = options.botIds.length === 1 ? options.botIds[0] : null;
    for (const botId of options.botIds) {
      const wanted = new Set(
        [...(sites.get(botId) ?? [])].filter((site) => (keeper.get(site) ?? botId) === botId),
      );
      const cookies = shared.filter(
        (cookie) => botId === onlyBot || wanted.has(siteOfHost(cookie.domain ?? "")),
      );
      if (cookies.length === 0) continue;
      const target = this.#ownSession(botId);
      for (const cookie of cookies) {
        const host = (cookie.domain ?? "").replace(/^\./, "");
        await target.cookies
          .set({
            url: `${cookie.secure ? "https" : "http"}://${host}${cookie.path ?? "/"}`,
            name: cookie.name,
            value: cookie.value,
            ...(cookie.hostOnly ? {} : { domain: cookie.domain }),
            path: cookie.path,
            secure: cookie.secure,
            httpOnly: cookie.httpOnly,
            expirationDate: cookie.expirationDate,
            sameSite: cookie.sameSite,
          })
          .catch(() => undefined);
      }
      await target.cookies.flushStore().catch(() => undefined);
    }
    await writeFile(markerPath, `${JSON.stringify({ splitAt: new Date().toISOString() })}\n`, {
      encoding: "utf8",
    });
  }

  /** Where a coworker's sign-ins live: the browser profile it is in, or its own browser. */
  #partitionOf(botId: string): string {
    const profile = this.#profileOf?.(botId) ?? null;
    return profile ? profilePartition(profile) : browserPartition(botId);
  }

  /** A coworker's browser (its profile's, if it is in one); a tab with no coworker uses the owner's. */
  #sessionFor(botId: string | null): Session {
    if (!botId) return this.#session;
    return this.#sessionOfPartition(this.#partitionOf(botId));
  }

  /** The coworker's own browser, whatever profile it is in (the sign-in split, deleting it). */
  #ownSession(botId: string): Session {
    return this.#sessionOfPartition(browserPartition(botId));
  }

  #sessionOfPartition(partition: string): Session {
    let botSession = this.#botSessions.get(partition);
    if (!botSession) {
      botSession = session.fromPartition(partition, { cache: true });
      this.#configureSession(botSession);
      this.#keepSignInsAcrossRestarts(botSession, partition);
      this.#botSessions.set(partition, botSession);
    }
    return botSession;
  }

  /** Settings > Browser profiles: which profile each coworker's browser uses. */
  #windowAlive(): boolean {
    return typeof this.#window.isDestroyed === "function" && !this.#window.isDestroyed();
  }

  /** Who answers a page's request for the microphone, camera, screen or notifications. */
  setPermissionAsker(asker: BrowserPermissionAsker | null): void {
    this.#permissionAsker = asker;
  }

  /** The coworker whose tab this page is; null for the owner's tab or a pop-up. */
  #botOfContents(contents: WebContents | null | undefined): string | null {
    if (!contents) return null;
    for (const tab of this.#tabs.values()) {
      if (tab.view && livePage(tab.view) === contents) return tab.ownerBotId ?? null;
    }
    return null;
  }

  setBrowserProfiles(profileOf: ((botId: string) => string | null) | null): void {
    this.#profileOf = profileOf;
  }

  /**
   * A coworker moved to another profile (or back to its own browser). Its pages that are not in
   * use sleep now and wake in the new profile; one in use, on screen or with typing keeps its
   * page until it next sleeps, so no work is cut off.
   */
  browserProfileChanged(botId: string): void {
    let slept = false;
    for (const tab of this.#tabs.values()) {
      if (tab.ownerBotId !== botId || !tab.view) continue;
      if (this.#visible && this.#attachedView === tab.view) continue;
      if (tab.busy > 0 || tab.ownerTyped || tab.coworkerTyped) continue;
      this.#sleep(tab);
      slept = true;
    }
    if (slept) {
      this.#emitChanged();
      this.#schedulePersist();
    }
  }

  /** A deleted profile: its pages sleep, then its sign-ins and folder are removed. */
  async releaseProfile(profileId: string, botIds: readonly string[]): Promise<void> {
    const partition = profilePartition(profileId);
    for (const tab of this.#tabs.values()) {
      if (tab.view && livePage(tab.view)?.session === this.#botSessions.get(partition)) {
        this.#sleep(tab);
      }
    }
    for (const botId of botIds) this.browserProfileChanged(botId);
    const target = this.#botSessions.get(partition) ?? session.fromPartition(partition);
    await target.clearStorageData().catch(() => undefined);
    this.#botSessions.delete(partition);
    if (/^[a-z0-9]{8}$/.test(profileId)) {
      await rm(join(dirname(this.#statePath), "Partitions", profileFolderName(profileId)), {
        recursive: true,
        force: true,
        maxRetries: 2,
        retryDelay: 200,
      }).catch(() => undefined);
    }
    this.#emitChanged();
  }

  /**
   * Electron, unlike Chrome with "continue where you left off", drops cookies that have no
   * expiry date when the app closes. Sites such as Facebook can keep the sign-in itself
   * (c_user/xs) in such cookies, so a restart (the daily run) found the coworker signed out with
   * only the "Continue as ..." device cookies left. A coworker's own browser keeps them: a
   * session cookie of a site it has open is stored with an expiry, inside Chromium's own
   * (encrypted) cookie store. A site that signs out still deletes it as usual.
   */
  #keepSignInsAcrossRestarts(target: Session, partition: string): void {
    const pending = new Map<string, Electron.Cookie>();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flushLater = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        const cookies = [...pending.values()];
        pending.clear();
        void (async () => {
          for (const cookie of cookies) {
            const kept = keptSessionCookie(cookie, Date.now());
            if (!kept) continue;
            // The site may have changed or removed this cookie since it was noted (switching
            // account, signing out). Only the value that is still there is kept; writing the
            // noted one back would undo the site's change and sign the account out.
            const now = await target.cookies
              .get({ url: kept.url, name: cookie.name })
              .catch(() => [] as Electron.Cookie[]);
            if (!stillCurrent(cookie, now)) continue;
            await target.cookies.set(kept).catch(() => undefined);
          }
          // On disk now, not on Chromium's own schedule: a killed app keeps its sign-ins.
          await target.cookies.flushStore().catch(() => undefined);
        })();
      }, COOKIE_KEEP_DELAY_MS);
      timer.unref?.();
    };
    target.cookies.on("changed", (_event, cookie, cause, removed) => {
      const key = `${cookie.domain}|${cookie.path}|${cookie.name}`;
      // A site that signs out within the delay must not get its cookie written back.
      if (removed && cause !== "overwrite") pending.delete(key);
      if (removed || !cookie.session) {
        flushLater();
        return;
      }
      const site = siteOfHost(cookie.domain ?? "");
      // The site itself, or one that signs in through it: Instagram's sign-in lives partly in
      // Facebook's cookies, so with only instagram.com open those were dropped at every restart
      // and the accounts in Instagram's own switcher were signed out.
      const open = [...this.#tabs.values()].some(
        (tab) =>
          tab.ownerBotId !== null &&
          this.#partitionOf(tab.ownerBotId) === partition &&
          sharesSignIn(site, siteOfUrl(currentTabUrl(tab))),
      );
      if (!open) return;
      pending.set(key, cookie);
      flushLater();
    });
  }

  /**
   * Page caches grew to gigabytes (every coworker has its own). A big one is emptied once, a
   * while after start; cookies, local storage and IndexedDB are never touched, so nobody is
   * signed out.
   */
  #scheduleCacheTrim(botIds: string[]): void {
    const timer = setTimeout(() => {
      void (async () => {
        const sessions = new Set([
          this.#session,
          ...botIds.map((botId) => this.#sessionFor(botId)),
        ]);
        for (const target of sessions) {
          try {
            if ((await target.getCacheSize()) <= BrowserHost.CACHE_TRIM_BYTES) continue;
            await target.clearCache();
            await target.clearCodeCaches({});
          } catch {
            // A cache that cannot be read or cleared is left as it is.
          }
        }
      })();
    }, BrowserHost.CACHE_TRIM_DELAY_MS);
    timer.unref?.();
  }

  /** Which account is signed in to this tab's browser, read from that browser alone. */
  async signedInAccount(tabId: string, platform: SocialPlatform): Promise<string | null> {
    const tab = this.#requireTab(tabId);
    const tabSession = livePage(tab.view)?.session ?? this.#sessionFor(tab.ownerBotId);
    const cookie = ACCOUNT_COOKIES[platform];
    if (cookie) {
      const [found] = await tabSession.cookies.get({ url: cookie.url, name: cookie.name });
      return found?.value || null;
    }
    if (platform !== "linkedin") return null;
    const [member] = await tabSession.cookies.get({
      url: "https://www.linkedin.com",
      name: "li_at",
    });
    if (!member?.value) return null;
    // Asked from inside an open LinkedIn page, the way LinkedIn's own site asks: a bare request
    // from the app was challenged by LinkedIn's bot check, so a signed-in owner read as "could
    // not be verified" and every post was refused.
    const view = tab.view;
    if (view && isLinkedInUrl(currentTabUrl(tab))) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const fromPage = await Promise.race([
        view.webContents.executeJavaScript(LINKEDIN_MEMBER_SCRIPT, false).catch(() => null),
        new Promise<null>((resolve) => {
          timer = setTimeout(() => resolve(null), 10_000);
        }),
      ]);
      clearTimeout(timer);
      if (typeof fromPage === "string" && fromPage) return fromPage;
    }
    const response = await tabSession
      .fetch("https://www.linkedin.com/in/me/", {
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
      })
      .catch(() => null);
    return linkedinAccountFromRedirect(response?.headers.get("location") ?? null);
  }

  /** A deleted coworker's tabs close and its browser data goes with it. */
  async releaseBot(botId: string): Promise<void> {
    for (const tab of [...this.#tabs.values()]) {
      if (tab.ownerBotId === botId) await this.close(tab.id);
    }
    this.#needs.delete(botId);
    await this.#closed.forgetBot(botId);
    // Only its own browser: a profile it was in keeps the other coworkers' sign-ins.
    const partition = browserPartition(botId);
    const botSession = this.#botSessions.get(partition) ?? session.fromPartition(partition);
    await botSession.clearStorageData().catch(() => undefined);
    this.#botSessions.delete(partition);
    // Its folder too (cleared data still left ~10 MB each). Chromium may hold a file of the
    // released session until quit; whatever stays is removed at the next start.
    if (/^bot-[a-z0-9-]+$/i.test(botId)) {
      await rm(join(dirname(this.#statePath), "Partitions", `sahkarmi-browser-${botId}`), {
        recursive: true,
        force: true,
        maxRetries: 2,
        retryDelay: 200,
      }).catch(() => undefined);
    }
  }

  /** Pages on which a coworker asked the owner for help, and who hears about it. */
  #askedTabs: ReadonlySet<string> = new Set();
  #onOwnerHelp: ((tabId: string, step: HelpStep, signal?: HelpSignal | null) => void) | null = null;
  #help: {
    tab: InternalTab;
    watch: OwnerHelpWatch;
    timer: NodeJS.Timeout;
    seen: boolean;
  } | null = null;
  #helpHints: Readonly<Record<string, HelpHint>> = {};
  /** The pages as they stood when help was asked for: what is gone from them later is done. */
  readonly #askedLooks = new Map<string, HelpPage>();

  /** With help asked for on a page, the owner's own work there is enough: no button first. */
  onOwnerHelp(listener: (tabId: string, step: HelpStep, signal?: HelpSignal | null) => void): void {
    this.#onOwnerHelp = listener;
  }

  setAskedTabs(tabIds: readonly string[], hints: Readonly<Record<string, HelpHint>> = {}): void {
    const before = this.#askedTabs;
    this.#askedTabs = new Set(tabIds);
    this.#helpHints = hints;
    for (const id of this.#askedLooks.keys()) {
      if (!this.#askedTabs.has(id)) this.#askedLooks.delete(id);
    }
    for (const id of this.#askedTabs) {
      if (before.has(id)) continue;
      const look = this.lookForHelp(id).catch(() => null);
      void look.then((page) => {
        // Only as long as the owner has not begun: later it is no "before" any more.
        if (page && this.#askedTabs.has(id) && this.#help?.tab.id !== id) {
          this.#askedLooks.set(id, { ...page, shown: true });
        }
      });
    }
    if (this.#help && !this.#askedTabs.has(this.#help.tab.id)) this.#endHelp();
  }

  #endHelp(): void {
    if (this.#help) clearInterval(this.#help.timer);
    this.#help = null;
  }

  /** A click or key of the owner in a page that waits for them. */
  #ownerHelps(tab: InternalTab, key: boolean): void {
    if (!this.#onOwnerHelp || !this.#askedTabs.has(tab.id)) return;
    if (this.#help?.tab !== tab) {
      this.#endHelp();
      const watch = new OwnerHelpWatch(
        currentTabUrl(tab),
        Date.now(),
        this.#askedLooks.get(tab.id),
        this.#helpHints[tab.id]?.known,
        this.#helpHints[tab.id]?.kind,
      );
      const timer = setInterval(() => void this.#lookAtHelp(), BrowserHost.HELP_LOOK_MS);
      timer.unref?.();
      this.#help = { tab, watch, timer, seen: false };
      this.#onOwnerHelp(tab.id, "began");
    }
    this.#help.watch.input(key, Date.now());
  }

  async #lookAtHelp(): Promise<void> {
    const help = this.#help;
    const contents = help?.tab.view?.webContents;
    // While a lesson is recorded the owner ends it themselves.
    if (!help || !contents || contents.isDestroyed() || this.#teaching) return;
    const seen = await this.lookForHelp(help.tab.id);
    // No answer is no proof that the password field is gone.
    if (!seen || this.#help !== help) return;
    const shown = this.#visible && this.#attachedView === help.tab.view;
    const step = help.watch.done({ ...seen, shown }, Date.now());
    if (!step) {
      // Said at the signal, before the quiet wait: the owner knows at once that it was seen.
      if (help.watch.seen !== help.seen) {
        this.#onOwnerHelp?.(help.tab.id, help.watch.seen ? "seen" : "began");
      }
      help.seen = help.watch.seen;
      return;
    }
    this.#endHelp();
    this.#onOwnerHelp?.(help.tab.id, step, help.watch.signal);
  }

  /** What a page still asks of a person; null when it cannot be told. No value of a field. */
  async lookForHelp(tabId: string): Promise<Omit<HelpPage, "shown"> | null> {
    const contents = this.#tabs.get(tabId)?.view?.webContents;
    if (!contents || contents.isDestroyed()) return null;
    const seen = await withTimeout(
      contents.executeJavaScriptInIsolatedWorld(HELP_WORLD_ID, [
        { code: helpLookScript(this.#helpHints[tabId]?.waitFor) },
      ]),
      PAGE_CALL_LIMIT_MS,
      "The page did not answer.",
    ).catch(() => null);
    if (!isRecord(seen) || contents.isDestroyed()) return null;
    return {
      url: contents.getURL(),
      secret: seen.secret === true,
      waits: seen.waits === true,
      fileChosen: seen.fileChosen === true,
      loading: contents.isLoading(),
      captcha: seen.captcha === true,
      dialog: seen.dialog === true,
      met: typeof seen.met === "boolean" ? seen.met : null,
      busy: seen.busy === true || (this.#pageDownloads.get(tabId)?.running ?? 0) > 0,
    };
  }

  /** Downloads each page started: how many still run, and the files that are finished. */
  readonly #pageDownloads = new Map<string, PageDownloads>();
  readonly #waits = new Set<{ botId: string | null; stopped: boolean; wake: () => void }>();

  /** Waits until a result is on the page (3r). Stop ends it at once; no AI works meanwhile. */
  async waitOnPage(tabId: string, wait: PageWait, limitMs: number): Promise<PageWaitResult> {
    const tab = this.#requireTab(tabId);
    const live = () => {
      const contents = tab.view?.webContents;
      return this.#tabs.has(tabId) && contents && !contents.isDestroyed() ? contents : null;
    };
    await this.#wakeLoaded(tab);
    // A file that finished a moment before the wait was called is what it waits for as well; one
    // from an earlier job is not.
    const since = Date.now() - 60_000;
    const downloads = () => {
      const { running = 0, files = [] } = this.#pageDownloads.get(tabId) ?? {};
      return { running, files: files.filter((one) => one.at >= since).map((one) => one.path) };
    };
    const mine = { botId: tab.ownerBotId, stopped: false, wake: () => {} };
    this.#waits.add(mine);
    tab.busy += 1;
    live()?.setBackgroundThrottling(false);
    try {
      const answer = await waitOnPage(wait, limitMs, {
        look: async () =>
          readLook(
            await withTimeout(
              live()?.executeJavaScriptInIsolatedWorld(HELP_WORLD_ID, [
                { code: waitScript(wait) },
              ]) ?? Promise.resolve(null),
              PAGE_CALL_LIMIT_MS,
              "The page did not answer.",
            ).catch(() => null),
          ),
        loading: () => live()?.isLoading() ?? false,
        open: () => live() !== null,
        downloads,
        stopped: () => mine.stopped,
        now: () => Date.now(),
        pause: (ms) =>
          new Promise((resolve) => {
            const timer = setTimeout(resolve, ms);
            mine.wake = () => {
              clearTimeout(timer);
              resolve();
            };
            if (mine.stopped) mine.wake();
          }),
      });
      if (wait.download && answer.done) this.#pageDownloads.delete(tabId);
      return answer;
    } finally {
      this.#waits.delete(mine);
      tab.busy -= 1;
      tab.lastUsed = Date.now();
      if (tab.busy === 0) live()?.setBackgroundThrottling(true);
    }
  }

  stopWaits(botId: string): void {
    for (const one of this.#waits) {
      if (one.botId !== botId) continue;
      one.stopped = true;
      one.wake();
    }
  }

  /** During a takeover the panel keeps showing the owner's tab, whatever coworkers open. */
  async setHumanControl(humanInControl: boolean): Promise<void> {
    this.#ownerHolding = humanInControl;
    if (humanInControl) {
      if (this.#attachedView) this.#giveToOwner(this.#attachedView);
      return;
    }
    // A recording nobody saved goes with the takeover; "Learn this process" has its own Stop.
    if (!this.#teaching?.onStep) this.#teaching = null;
    // Handed back: coworkers get their "always focused" page again.
    for (const view of this.#ownerViews) {
      if (!view.webContents.isDestroyed()) keepPageFocused(view.webContents);
    }
    this.#ownerViews.clear();
  }

  /**
   * The owner works in this page with their own mouse and keyboard, so it must be a plain
   * page: no DevTools connection and no pretended focus (they made clicking and typing hard
   * and broke sign-in steps), and it holds the real keyboard focus.
   */
  #giveToOwner(view: WebContentsView): void {
    const contents = view.webContents;
    if (contents.isDestroyed()) return;
    this.#ownerViews.add(view);
    releasePageFocus(contents);
    contents.focus();
    this.#watchForTeaching(contents);
  }

  /** Starts noting the owner's steps. False when the owner has not taken over. */
  startTeaching(): boolean {
    if (!this.#ownerHolding) return false;
    this.#teaching = { nonce: `sahkarmi-teach-${randomUUID()}:`, steps: [] };
    const shown = this.#attachedView?.webContents;
    if (shown && !shown.isDestroyed()) {
      const address = plainAddress(shown.getURL());
      if (address) this.#teaching.steps.push({ kind: "open", url: address });
    }
    for (const view of this.#ownerViews) this.#watchForTeaching(view.webContents);
    return true;
  }

  /**
   * "Learn this process" (F8): the owner's own steps in the pane, one by one, over several
   * takeovers, until the answer is called. A coworker's steps are never among them.
   */
  watchOwnerSteps(onStep: (step: TeachStep) => void): () => void {
    const teaching = { nonce: `sahkarmi-teach-${randomUUID()}:`, steps: [], onStep };
    this.#teaching = teaching;
    for (const view of this.#ownerViews) this.#watchForTeaching(view.webContents);
    return () => {
      if (this.#teaching === teaching) this.#teaching = null;
    };
  }

  #noteStep(step: TeachStep): void {
    const teaching = this.#teaching;
    if (teaching?.onStep) teaching.onStep(step);
    else if (teaching) addTeachStep(teaching.steps, step);
  }

  /** Ends the recording and hands over what was noted. */
  stopTeaching(): TeachStep[] {
    const steps = this.#teaching?.steps ?? [];
    this.#teaching = null;
    return steps;
  }

  /** How many steps are noted so far; null when nothing is being taught. */
  teachingCount(): number | null {
    return this.#teaching ? this.#teaching.steps.length : null;
  }

  /** Puts the step watcher into one of the owner's pages (a no-op unless teaching). */
  #watchForTeaching(contents: WebContents): void {
    const teaching = this.#teaching;
    if (!teaching || contents.isDestroyed() || !this.#ownerUses(contents)) return;
    void contents
      .executeJavaScriptInIsolatedWorld(TEACH_WORLD_ID, [
        { code: teachRecorderScript(teaching.nonce) },
      ])
      .catch(() => undefined);
  }

  /** A console line from a page: kept as a step only while teaching, from the owner's page. */
  #noteTeachLine(contents: WebContents, message: unknown): void {
    const teaching = this.#teaching;
    if (!teaching || !this.#ownerUses(contents)) return;
    const step = readTeachLine(message, teaching.nonce);
    if (step) this.#noteStep(step);
  }

  /** True while the owner has taken over and this page is one they are using. */
  #ownerUses(contents: WebContents | null | undefined): boolean {
    if (!this.#ownerHolding || !contents) return false;
    for (const view of this.#ownerViews) if (view.webContents === contents) return true;
    return false;
  }

  /**
   * The app window was minimised or hidden (true) or shown again (false). Pages no coworker
   * used in the last two minutes are slowed down and muted, and the page on screen is hidden,
   * so an animated site stops costing CPU and battery while nobody can see it. A page a coworker
   * is working in keeps full speed.
   */
  setWindowHidden(hidden: boolean): void {
    this.#windowHidden = hidden;
    if (hidden) {
      this.#quietHiddenPages();
      return;
    }
    for (const tab of this.#tabs.values()) {
      const contents = tab.view?.webContents;
      if (!contents || contents.isDestroyed()) continue;
      if (tab.mutedWhileHidden) contents.setAudioMuted(false);
      tab.mutedWhileHidden = false;
    }
    const hiddenView = this.#viewHiddenWithWindow;
    this.#viewHiddenWithWindow = null;
    if (hiddenView && hiddenView === this.#attachedView && this.#visible) {
      hiddenView.setVisible(true);
    }
    // The panel's box from before the window was minimised is right again.
    this.#boxless = false;
    if (this.#attachedView) this.#syncAttachedView();
  }

  /** While the window is hidden: quiet every page that went unused for two minutes. */
  #quietHiddenPages(now = Date.now()): void {
    if (!this.#windowHidden) return;
    for (const tab of this.#tabs.values()) {
      const view = tab.view;
      const contents = view?.webContents;
      if (!view || !contents || contents.isDestroyed()) continue;
      if (tab.busy > 0 || now - tab.lastUsed < BrowserHost.HIDDEN_QUIET_AFTER_MS) continue;
      contents.setBackgroundThrottling(true);
      if (!contents.isAudioMuted()) {
        contents.setAudioMuted(true);
        tab.mutedWhileHidden = true;
      }
      // Off-screen pages can draw at a lower rate; on-screen ones stop drawing once hidden.
      if (contents.isOffscreen()) contents.setFrameRate(1);
      if (view === this.#attachedView && view.getVisible()) {
        view.setVisible(false);
        this.#viewHiddenWithWindow = view;
      }
    }
  }

  /** Number of tabs with a live page (for tests and diagnostics). */
  get liveTabCount(): number {
    return [...this.#tabs.values()].filter((tab) => tab.view).length;
  }

  /** Awake pages, all of them or one coworker's (the live meter and the Auto turn cap). */
  /**
   * "Free memory now" (A7 point 4): every idle page sleeps at once and comes back where it was.
   * Never a page of a coworker at work, nor one that must stay awake. The number put to sleep.
   */
  restIdlePages(working: ReadonlySet<string>): number {
    let rested = 0;
    for (const tab of this.#tabs.values()) {
      if (!livePage(tab.view) || this.#mustStayAwake(tab)) continue;
      if (tab.ownerBotId && working.has(tab.ownerBotId)) continue;
      this.#sleep(tab);
      rested += 1;
    }
    if (rested > 0) {
      this.#emitChanged();
      this.#schedulePersist();
    }
    return rested;
  }

  awakePageCount(botId?: string): number {
    let count = 0;
    for (const tab of this.#tabs.values()) {
      if (!livePage(tab.view)) continue;
      if (botId === undefined || tab.ownerBotId === botId) count += 1;
    }
    return count;
  }

  /** The per-coworker page budget and the crash guard, each behind its own feature switch. */
  configureGuards(options: { pageBudget?: () => boolean; crashGuard?: () => boolean }): void {
    if (options.pageBudget) this.#pageBudgetOn = options.pageBudget;
    if (options.crashGuard) this.#crashGuardOn = options.crashGuard;
  }

  #guardOn(check: () => boolean): boolean {
    try {
      return check();
    } catch {
      return false;
    }
  }

  /** Gives a sleeping tab its live page again; the page starts loading its saved address. */
  #wake(tab: InternalTab): WebContentsView {
    this.#dropDeadPage(tab);
    if (tab.view) {
      tab.lastUsed = Date.now();
      return tab.view;
    }
    const view = this.#attachLiveView(tab);
    void view.webContents.loadURL(tab.requestedUrl, browserLoadOptions()).catch(() => undefined);
    this.#emitChanged();
    return view;
  }

  /** The tab's live page, created (but not loaded) if the tab sleeps. */
  #attachLiveView(tab: InternalTab): WebContentsView {
    tab.lastUsed = Date.now();
    this.#dropDeadPage(tab);
    if (tab.view) return tab.view;
    this.#makeRoomForPage();
    const view = this.#createView(this.#sessionFor(tab.ownerBotId));
    tab.view = view;
    tab.liveSince = Date.now();
    this.#mountView(view);
    this.#bindTabEvents(tab);
    // Only once a page is loaded: switched on before the first load, the setting never applies.
    view.webContents.on("dom-ready", () => {
      if (!this.#ownerUses(view.webContents)) keepPageFocused(view.webContents);
      // A new page has no watcher yet: put it back while the owner is teaching.
      else this.#watchForTeaching(view.webContents);
    });
    view.webContents.on("console-message", (event: unknown, _level?: unknown, text?: unknown) => {
      const line =
        typeof (event as { message?: unknown } | null)?.message === "string"
          ? (event as { message: string }).message
          : text;
      this.#noteTeachLine(view.webContents, line);
    });
    return view;
  }

  /** A coworker chat's own tab already showing this address, unless the owner typed in it. */
  #reusableTab(
    url: string,
    ownerThreadId: string | null,
    ownerBotId: string | null,
  ): InternalTab | null {
    if (!ownerThreadId && !ownerBotId) return null;
    for (const tab of this.#tabs.values()) {
      const own = ownerBotId ? tab.ownerBotId === ownerBotId : tab.ownerThreadId === ownerThreadId;
      if (!own || tab.ownerTyped || tab.busy > 0) continue;
      if (sameAddress(currentTabUrl(tab), url)) return tab;
    }
    // A sleeping tab of the same site goes there, instead of one more tab (A13 point 31).
    const site = webOrigin(url);
    const waiting = new Set(this.#needs.values());
    let best: InternalTab | null = null;
    for (const tab of this.#tabs.values()) {
      const own = ownerBotId ? tab.ownerBotId === ownerBotId : tab.ownerThreadId === ownerThreadId;
      if (!own || tab.view || tab.busy > 0 || tab.ownerTyped || tab.ownerOpened) continue;
      if (waiting.has(tab.id) || !site || webOrigin(tab.requestedUrl) !== site) continue;
      if (!best || tab.lastUsed > best.lastUsed) best = tab;
    }
    if (best) best.requestedUrl = url;
    return best;
  }

  /** The owner opened this tab themselves. */
  keepForOwner(tabId: string): void {
    const tab = this.#tabs.get(tabId);
    if (!tab || tab.ownerOpened) return;
    tab.ownerOpened = true;
    this.#schedulePersist();
  }

  /**
   * The pages that wait for the owner now, one for each coworker (A13 point 32). A new one comes
   * to the panel at once, over the tab the owner last picked; another coworker's page never does.
   */
  setNeeds(needs: ReadonlyArray<{ botId: string; tabId: string }>): void {
    const next = new Map<string, string>();
    for (const need of needs) if (this.#tabs.has(need.tabId)) next.set(need.botId, need.tabId);
    const fresh = [...next].filter(([botId, tabId]) => this.#needs.get(botId) !== tabId);
    const same = fresh.length === 0 && next.size === this.#needs.size;
    this.#needs = next;
    if (same) return;
    for (const [botId] of fresh) this.#showNeeded(botId);
    this.#emitChanged();
  }

  /** Puts the page that waits for the owner on the panel of its coworker. */
  #showNeeded(botId: string): void {
    const tabId = this.#needs.get(botId);
    if (!tabId || this.#activeTabId === tabId || !this.#mayTakePanel(botId)) return;
    if (!this.#tabs.has(tabId)) return;
    this.#ownerPick = null;
    this.#activeTabId = tabId;
    this.#syncAttachedView();
    this.#emitChanged();
    this.#schedulePersist();
  }

  /** True when this tab is what the owner sees in the panel right now. */
  isShown(tabId: string): boolean {
    const tab = this.#tabs.get(tabId);
    return Boolean(
      tab?.view && this.#visible && this.#activeTabId === tabId && this.#attachedView === tab.view,
    );
  }

  /**
   * A coworker's task ended (A13 point 31): tabs the task never touched close, and at most five
   * stay. The owner's own tabs, a page that waits for them, one on screen, one in use or with
   * unsaved typing all stay. `since` is null while the plan still has open steps.
   */
  async tidyTabs(botId: string, since: number | null): Promise<void> {
    const waiting = new Set(this.#needs.values());
    const own = [...this.#tabs.values()].filter((tab) => tab.ownerBotId === botId);
    await this.#closeTabs(
      tabsToClose(
        own.map((tab) => ({
          id: tab.id,
          lastUsed: tab.lastUsed,
          protected:
            tab.ownerOpened ||
            tab.ownerTyped ||
            tab.busy > 0 ||
            waiting.has(tab.id) ||
            (this.#viewer?.botId === botId && this.#activeTabId === tab.id) ||
            this.#mustStayAwake(tab),
        })),
        since,
      ),
    );
  }

  async recentlyClosed(botId: string | null): Promise<ClosedBrowserTabs> {
    await this.#closed.load();
    return { tabs: this.#closed.list(botId), tidied: this.#closed.tidied };
  }

  async tidiedSeen(): Promise<void> {
    await this.#closed.seen();
  }

  /** Like #wake, and waits for a page that has only just started to finish its first load. */
  async #wakeLoaded(tab: InternalTab): Promise<WebContentsView> {
    // A site whose page keeps crashing is not woken for a coworker; it is told why instead.
    if (!livePage(tab.view) && this.#guardOn(this.#crashGuardOn)) {
      const site = siteOfPage(tab.requestedUrl);
      if (this.#crashGuard.isResting(site, Date.now())) throw new Error(restingSiteMessage(site));
    }
    const view = this.#wake(tab);
    const contents = view.webContents;
    // A hidden page's timers are slowed down; a coworker's call runs it at full speed until it ends.
    if (tab.busy > 0) contents.setBackgroundThrottling(false);
    if (contents.isLoading() && Date.now() - tab.liveSince < FIRST_LOAD_WAIT_MS) {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(done, FIRST_LOAD_WAIT_MS);
        function done(): void {
          clearTimeout(timer);
          contents.off("did-stop-loading", done);
          resolve();
        }
        contents.once("did-stop-loading", done);
      });
    }
    await this.#giveSize(view);
    return view;
  }

  /** While memory is short, idle pages are looked at every few seconds, not once a minute. */
  #schedulePressureCheck(): void {
    if (this.#pressureTimer || this.#destroyed) return;
    this.#pressureTimer = setTimeout(() => {
      this.#pressureTimer = null;
      if (!this.#destroyed) this.#sleepIdleTabs();
    }, BrowserHost.PRESSURE_CHECK_MS);
    this.#pressureTimer.unref?.();
  }

  /** Frees a tab's page; the tab stays in the list with its address and title. */
  #sleep(tab: InternalTab): void {
    const view = tab.view;
    if (!view) return;
    tab.requestedUrl = persistentBrowserUrl(currentTabUrl(tab));
    tab.title = livePage(view)?.getTitle() || tab.title;
    tab.view = null;
    // Element refs from the old page are gone: the coworker is told to take a fresh snapshot.
    tab.revision += 1;
    tab.stale = false;
    tab.ownerTouched = false;
    this.#unmountView(view);
    livePage(view)?.close();
  }

  /**
   * A tab whose page ended by itself turns into a sleeping tab: it keeps its address and wakes
   * with a fresh page on its next use, instead of breaking every browser call.
   */
  #dropDeadPage(tab: InternalTab): boolean {
    const view = tab.view;
    // A page that closed itself (window.close) or was closed from outside leaves its view with
    // no page at all, not a destroyed one: reading it threw, and the tab never opened again.
    if (!view || livePage(view)) return false;
    tab.view = null;
    tab.revision += 1;
    tab.stale = false;
    this.#unmountView(view);
    return true;
  }

  /**
   * Puts tabs to sleep that nobody used for a while. Never the tab on screen, a tab a coworker
   * is using, one with unsaved typing (owner's or coworker's), or one playing sound.
   */
  #sleepIdleTabs(): void {
    const now = Date.now();
    this.#quietHiddenPages(now);
    const { pressure, totalMb } = readMemory();
    const smallPc = isSmallPc(totalMb);
    const maxAwake =
      pressure === "ok" ? BrowserHost.MAX_AWAKE_TABS : BrowserHost.PRESSURE_AWAKE_TABS[pressure];
    const idleFloor =
      pressure === "ok" ? BrowserHost.AWAKE_LIMIT_IDLE_MS : BrowserHost.PRESSURE_IDLE_MS;
    if (pressure !== "ok") this.#schedulePressureCheck();
    let slept = this.#keepPageBudget(now);
    const candidates: InternalTab[] = [];
    let awake = 0;
    for (const tab of this.#tabs.values()) {
      if (this.#dropDeadPage(tab)) slept = true;
      const view = tab.view;
      if (!view) continue;
      awake += 1;
      if (this.#mustStayAwake(tab)) continue;
      const after = idleSleepAfter(currentTabUrl(tab), BrowserHost.IDLE_SLEEP_MS, smallPc);
      if (now - tab.lastUsed < after) {
        candidates.push(tab);
        continue;
      }
      this.#sleep(tab);
      awake -= 1;
      slept = true;
    }
    candidates.sort((a, b) => a.lastUsed - b.lastUsed);
    for (const tab of candidates) {
      if (awake <= maxAwake) break;
      if (now - tab.lastUsed < idleFloor) break;
      this.#sleep(tab);
      awake -= 1;
      slept = true;
    }
    if (slept) {
      this.#emitChanged();
      this.#schedulePersist();
    }
  }

  /**
   * The cap on awake pages is real (A16 point 6): before one more opens, the least recently used
   * idle page goes to sleep. A page touched in the last seconds stays: a coworker is between two
   * steps on it.
   */
  #makeRoomForPage(): void {
    try {
      const pressure = readMemory().pressure;
      const cap =
        pressure === "ok" ? BrowserHost.MAX_AWAKE_TABS : BrowserHost.PRESSURE_AWAKE_TABS[pressure];
      const awake = [...this.#tabs.values()].filter((tab) => livePage(tab.view));
      let over = awake.length + 1 - cap;
      const before = Date.now() - BrowserHost.PRESSURE_IDLE_MS;
      for (const tab of awake.sort((a, b) => a.lastUsed - b.lastUsed)) {
        if (over <= 0) break;
        if (tab.lastUsed > before || this.#mustStayAwake(tab)) continue;
        this.#sleep(tab);
        over -= 1;
      }
    } catch {
      // The page opens anyway; the timer looks again.
    }
  }

  /**
   * A page that must stay awake: on screen, in use, with unsaved typing, playing sound, or
   * waiting for the owner to do something on it.
   */
  #mustStayAwake(tab: InternalTab): boolean {
    const view = tab.view;
    if (!view) return false;
    if (this.#visible && this.#attachedView === view) return true;
    if ([...this.#needs.values()].includes(tab.id)) return true;
    if (this.#askedTabs.has(tab.id)) return true;
    if (tab.busy > 0 || tab.ownerTyped || tab.coworkerTyped) return true;
    return livePage(view)?.isCurrentlyAudible() ?? false;
  }

  /**
   * Page budget (feature switch): each coworker keeps at most two awake pages; its least recently
   * used extra page sleeps. Any failure leaves the pages as they are. True when one slept.
   */
  #keepPageBudget(now: number): boolean {
    if (!this.#guardOn(this.#pageBudgetOn)) return false;
    let slept = false;
    try {
      const awake = [...this.#tabs.values()].filter((tab) => livePage(tab.view));
      const over = pagesOverBudget(
        awake.map((tab) => ({
          id: tab.id,
          ownerBotId: tab.ownerBotId,
          lastUsed: tab.lastUsed,
          protected: this.#mustStayAwake(tab),
        })),
        now,
      );
      for (const id of over) {
        const tab = this.#tabs.get(id);
        if (!tab?.view || this.#mustStayAwake(tab)) continue;
        this.#sleep(tab);
        slept = true;
      }
    } catch {
      // The page budget is an extra; the normal sleep rules still run.
    }
    return slept;
  }

  /**
   * Tells the coworker about tabs its action opened (a target="_blank" link, like a job title on
   * Naukri), after they load, so it can read them instead of the page it clicked on.
   */
  async #openedTabsNotice(tab: InternalTab): Promise<string | undefined> {
    const opened = tab.openedTabs.splice(0);
    const tabs = opened.flatMap((id) => {
      const child = this.#tabs.get(id);
      return child ? [child] : [];
    });
    if (tabs.length === 0) return undefined;
    await Promise.all(tabs.map((child) => this.#wakeLoaded(child)));
    const list = tabs
      .map((child) => `tabId ${JSON.stringify(child.id)} (${currentTabUrl(child).slice(0, 200)})`)
      .join(", ");
    return `That action opened a new tab: ${list}. Call snapshot with that tabId to read it; this snapshot is still the tab you acted in.`;
  }

  onChanged(listener: (...args: BrowserHostEvents["changed"]) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  onControlChanged(listener: (...args: BrowserHostEvents["controlChanged"]) => void): () => void {
    return this.#control.onChanged(listener);
  }

  getControlState(): BrowserControlState {
    return this.#control.getState();
  }

  endControl(threadId: string, turnId: string): void {
    this.#control.end(threadId, turnId);
  }

  clearControls(): void {
    this.#control.clear();
  }

  listTabs(): BrowserTab[] {
    const needed = new Set(this.#needs.values());
    return [...this.#tabs.values()].map((tab) =>
      needed.has(tab.id) ? { ...toPublicTab(tab), needsYou: true } : toPublicTab(tab),
    );
  }

  get activeTabId(): string | null {
    return this.#activeTabId;
  }

  /**
   * The owner typed an address in the address bar: it loads in the tab on screen, like any
   * browser, so Back and Forward work. (It used to open a new tab every time, which left
   * Back greyed out for ever.)
   */
  async openInTab(tabId: string, url: string): Promise<BrowserTab | null> {
    const tab = this.#tabs.get(tabId);
    // A coworker is working in this tab right now: the address opens in a new tab instead.
    if (!tab || tab.busy > 0) return null;
    const normalizedUrl = normalizeBrowserUrl(url);
    tab.ownerTyped = true;
    const view = this.#attachLiveView(tab);
    this.#syncAttachedView();
    await view.webContents.loadURL(normalizedUrl, browserLoadOptions()).catch(() => undefined);
    this.#emitChanged();
    await this.#persistState();
    return toPublicTab(tab);
  }

  /**
   * Opens an address for a chat and its coworker. A coworker's own tab already on that address
   * is used again; `id` (a link's new tab) always makes a new one. A new tab whose first load
   * fails is removed again and the call says which address failed.
   */
  async open(
    url: string,
    ownerThreadId: string | null = null,
    ownerBotId: string | null = null,
    id?: string,
  ): Promise<BrowserTab> {
    const address = normalizeBrowserUrl(url);
    const reused = id === undefined ? this.#reusableTab(address, ownerThreadId, ownerBotId) : null;
    if (reused) {
      if (this.#mayTakePanel(ownerBotId)) this.#activeTabId = reused.id;
      const view = this.#attachLiveView(reused);
      this.#syncAttachedView();
      this.#emitChanged();
      await view.webContents.loadURL(address, browserLoadOptions()).catch(() => undefined);
      await this.#persistState();
      return toPublicTab(reused);
    }

    const tab = this.#createTab(id ?? randomUUID(), address, ownerThreadId, ownerBotId);
    this.#tabs.set(tab.id, tab);
    const view = this.#attachLiveView(tab);
    if (!this.#activeTabId || this.#mayTakePanel(ownerBotId)) this.#activeTabId = tab.id;
    this.#syncAttachedView();
    this.#emitChanged();
    await this.#persistState();
    try {
      await view.webContents.loadURL(address, browserLoadOptions());
    } catch (error) {
      if (this.#tabs.get(tab.id) === tab) {
        this.#unmountView(view);
        this.#tabs.delete(tab.id);
        tab.view = null;
        livePage(view)?.close();
        if (this.#activeTabId === tab.id) {
          this.#activeTabId = this.#tabs.keys().next().value ?? null;
        }
        this.#syncAttachedView();
      }
      this.#emitChanged();
      await this.#persistState();
      throw new Error(`Unable to open ${address}: ${String(error)}`);
    }
    return toPublicTab(tab);
  }

  /** A coworker's page never replaces another coworker's on the panel the owner is looking at. */
  #mayTakePanel(ownerBotId: string | null): boolean {
    if (this.#ownerHolding) return false;
    // The owner is looking at one coworker: only that coworker's pages may appear there.
    if (this.#visible && this.#viewer) return ownerBotId === this.#viewer.botId;
    const shown = this.#activeTabId ? this.#tabs.get(this.#activeTabId) : null;
    return !shown?.ownerBotId || !ownerBotId || shown.ownerBotId === ownerBotId;
  }

  /** The tab a coworker reads or acts in comes to the panel, so the owner watches the work live. */
  #showWorkingTab(tab: InternalTab): void {
    if (this.#activeTabId === tab.id || !this.#mayTakePanel(tab.ownerBotId)) return;
    // The page that waits for the owner stays in front while they look at this coworker.
    const needed = tab.ownerBotId ? this.#needs.get(tab.ownerBotId) : undefined;
    if (needed && needed === this.#activeTabId) return;
    const pick = this.#ownerPick;
    if (
      pick &&
      pick.tabId === this.#activeTabId &&
      Date.now() - pick.at < BrowserHost.OWNER_PICK_HOLD_MS
    ) {
      return;
    }
    this.#activeTabId = tab.id;
    this.#syncAttachedView();
    this.#emitChanged();
    void this.#persistState();
  }

  /** The owner's Back, Forward or Reload; a sleeping page has no history to move through. */
  async navigate(tabId: string, action: BrowserNavigation): Promise<void> {
    const contents = livePage(this.#requireTab(tabId).view);
    if (!contents) return;
    await performAction(contents, { type: action });
    this.#emitChanged();
  }

  /**
   * Puts a tab on the panel. The owner's own pick (the default) is kept for a while even when a
   * coworker works in another tab; Sahkarmi's own switches pass `byOwner: false`.
   */
  async activate(tabId: string, options: { byOwner?: boolean } = {}): Promise<void> {
    this.#requireTab(tabId);
    this.#ownerPick = options.byOwner === false ? null : { tabId, at: Date.now() };
    this.#activeTabId = tabId;
    this.#syncAttachedView();
    this.#refreshShownTabIfStale();
    this.#emitChanged();
    await this.#persistState();
  }

  /** Closes a tab; the panel moves to another tab of the same coworker when there is one. */
  async close(tabId: string): Promise<void> {
    this.#requireTab(tabId);
    await this.#closeTabs([tabId]);
  }

  /** Closes tabs in one go: one change on screen, one write, all in "Recently closed". */
  async #closeTabs(tabIds: readonly string[]): Promise<void> {
    if (tabIds.length === 0) return;
    const closed: ClosedBrowserTab[] = [];
    for (const tabId of tabIds) {
      const tab = this.#tabs.get(tabId);
      if (!tab) continue;
      const url = currentTabUrl(tab);
      if (isPersistableBrowserUrl(url)) {
        closed.push({
          id: tab.id,
          url: persistentBrowserUrl(url),
          title: livePage(tab.view)?.getTitle() || tab.title,
          ownerBotId: tab.ownerBotId,
          ownerThreadId: tab.ownerThreadId,
          closedAt: Date.now(),
        });
      }
      this.#tabs.delete(tabId);
      this.#pageDownloads.delete(tabId);
      this.#actionMemory.forget(tabId);
      for (const [botId, needed] of this.#needs) if (needed === tabId) this.#needs.delete(botId);
      const view = tab.view;
      if (view) {
        tab.view = null;
        this.#unmountView(view);
        livePage(view)?.close();
      }
      if (this.#activeTabId === tabId) {
        const rest = [...this.#tabs.values()];
        const sameOwner = rest
          .filter((other) => (other.ownerBotId ?? null) === (tab.ownerBotId ?? null))
          .sort((left, right) => right.lastUsed - left.lastUsed)[0];
        this.#activeTabId = (sameOwner ?? rest[0])?.id ?? null;
      }
    }
    this.#syncAttachedView();
    this.#emitChanged();
    // The page the owner was helping on is gone: the coworker hears so and does not wait for good.
    const helped = this.#help?.tab.id;
    if (helped && tabIds.includes(helped)) {
      this.#endHelp();
      this.#onOwnerHelp?.(helped, "left");
    }
    await Promise.all([this.#closed.add(closed), this.#persistState()]);
  }

  /** The app opened, moved or closed the browser panel, or switched which coworker it shows. */
  async setVisible(input: BrowserVisibilityInput): Promise<void> {
    const before = this.#visible ? this.#viewer?.botId : undefined;
    if (input.botId !== undefined || input.threadId !== undefined) {
      this.#viewer = { botId: input.botId ?? null, threadId: input.threadId ?? null };
    }
    this.#visible = input.visible;
    if (input.bounds) {
      const bounds = validateBounds(input.bounds, this.#window.webContents.getZoomFactor());
      // A minimised window has no box to give: the last real one is kept (fault 38).
      this.#boxless = !hasSize(bounds);
      if (!this.#boxless) this.#bounds = bounds;
    }
    // The panel opened, or shows another coworker: the page that waits for the owner comes first.
    const viewed = this.#viewer?.botId;
    if (this.#visible && viewed && viewed !== before) this.#showNeeded(viewed);
    this.#syncAttachedView();
    if (this.#visible) this.#refreshShownTabIfStale();
  }

  /** After a coworker changes a site in one tab, the other tabs of that site go out of date. */
  #markSameSiteStale(acted: InternalTab): void {
    acted.stale = false;
    acted.ownerTouched = false;
    const ids = sameSiteTabIds(
      [...this.#tabs.values()].map((tab) => ({
        id: tab.id,
        url: currentTabUrl(tab),
        ownerBotId: tab.ownerBotId,
      })),
      acted.id,
      currentTabUrl(acted),
      acted.ownerBotId,
    );
    if (ids.length === 0) return;
    for (const id of ids) {
      const tab = this.#tabs.get(id);
      if (!tab) continue;
      if (!tab.stale) tab.ownerTouched = false;
      tab.stale = true;
    }
    // Wait until the coworker stops, so the page is reloaded once with the finished work.
    this.#scheduleStaleRefresh(BrowserHost.STALE_REFRESH_MS);
  }

  #scheduleStaleRefresh(delayMs: number): void {
    if (this.#staleRefreshTimer) clearTimeout(this.#staleRefreshTimer);
    this.#staleRefreshTimer = setTimeout(() => {
      this.#staleRefreshTimer = null;
      this.#refreshShownTabIfStale();
    }, delayMs);
  }

  /**
   * Reloads the page the owner is looking at when a coworker changed its site in another tab.
   * Hidden pages wait until the owner opens them. A page the owner typed or clicked in since
   * is left alone, so their own unsaved work is never lost.
   */
  #refreshShownTabIfStale(): void {
    if (!this.#visible || !this.#activeTabId) return;
    const tab = this.#tabs.get(this.#activeTabId);
    if (!tab) return;
    const wait = staleReloadDelay(tab, Date.now(), BrowserHost.STALE_MIN_GAP_MS);
    if (wait === null) return;
    if (wait > 0) {
      // Reloaded a moment ago: once more after the gap, with whatever the coworker has done.
      this.#scheduleStaleRefresh(wait);
      return;
    }
    if (!tab.view) return;
    tab.stale = false;
    tab.lastAutoReload = Date.now();
    tab.view.webContents.reload();
  }

  /** Reads the page; its refs replace any earlier ones of this tab. */
  async snapshot(tabId: string): Promise<BrowserSnapshot> {
    return this.#enqueue(tabId, (tab) => {
      this.#showWorkingTab(tab);
      return this.#readSnapshot(tab, tab.revision + 1);
    });
  }

  act(tabId: string, revision: number, action: BrowserAction): Promise<BrowserSnapshot>;
  act(
    tabId: string,
    revision: number,
    action: BrowserAction,
    options: BrowserActOptions,
  ): Promise<BrowserSnapshot | BrowserActStatus>;
  /**
   * Does one action in a tab, then reads the page again (or, with `snapshot: false`, only a
   * short status). Refs from an older reading are refused unless "remember clicked elements"
   * finds the same element again.
   */
  async act(
    tabId: string,
    revision: number,
    action: BrowserAction,
    options?: BrowserActOptions,
  ): Promise<BrowserSnapshot | BrowserActStatus> {
    return this.#enqueue(tabId, async (tab) => {
      this.#showWorkingTab(tab);
      const askedRef = actionMemoryEnabled() ? rememberableRef(action) : null;
      const outdated = revision !== ANY_REVISION && revision !== tab.revision;
      if (outdated && !askedRef) throw new Error(STALE_REFS_MESSAGE);

      const view = await this.#wakeLoaded(tab);
      const contents = view.webContents;
      const beforeUrl = currentTabUrl(tab);

      let toPerform = action;
      let usedRef = askedRef;
      let found: ElementLocator | null = null;
      let recalled: string | undefined;
      if (askedRef) {
        const target = await this.#rememberedTarget(tab, contents, askedRef, beforeUrl);
        if (!target && outdated) throw new Error(STALE_REFS_MESSAGE);
        if (target) {
          found = target.locator;
          if (target.ref !== askedRef) {
            usedRef = target.ref;
            toPerform = { ...action, ref: target.ref } as BrowserAction;
            recalled = recalledNotice(target.locator);
          }
        }
      }

      const wasHidden = !this.#onScreen(view);
      const putBack = wasHidden ? this.#showOutOfSight(view) : null;
      let actionNotice: string | undefined;
      try {
        tab.openedTabs.splice(0);
        if (wasHidden) await delay(250);
        actionNotice = await withTimeout(
          performAction(contents, toPerform),
          PAGE_CALL_LIMIT_MS,
          "Browser action timed out.",
        );
        await delay(50);
      } finally {
        putBack?.();
      }

      if (askedRef && found) {
        this.#actionMemory.remember(tab.id, askedRef, beforeUrl, found);
        if (usedRef && usedRef !== askedRef) {
          this.#actionMemory.remember(tab.id, usedRef, beforeUrl, found);
        }
      }

      const notice =
        [recalled, actionNotice, await this.#openedTabsNotice(tab)]
          .filter((part): part is string => Boolean(part))
          .join(" ") || undefined;

      if (TYPING_ACTIONS.has(action.type) && tab.revision === revision) tab.coworkerTyped = true;
      if (CHANGING_ACTIONS.has(action.type)) this.#markSameSiteStale(tab);
      // A click already waited while it watched for a file picker.
      if (action.type !== "click") await delay(250);

      if (options?.snapshot === false) {
        const raw = await withTimeout(
          contents.executeJavaScript(statusScript(), true),
          PAGE_CALL_LIMIT_MS,
          "Browser status timed out.",
        );
        return actStatusFrom(tab, raw, beforeUrl, currentTabUrl(tab), notice);
      }
      const reading = await this.#readSnapshot(tab, tab.revision + 1);
      return notice ? { ...reading, notice } : reading;
    });
  }

  /**
   * The element an action's reference stands for, with its description. A reference still on
   * the page is used as it is (when its revision is current) or only if it still matches the
   * remembered description exactly (when the page was read again since). A reference that is
   * gone is replaced only when the remembered element is the single exact match on the same page.
   */
  #rememberedTarget(
    tab: InternalTab,
    contents: WebContents,
    ref: string,
    url: string,
  ): Promise<{ ref: string; locator: ElementLocator } | null> {
    return resolveRememberedTarget({
      memory: this.#actionMemory,
      tabId: tab.id,
      revision: tab.revision,
      ref,
      url,
      evaluate: (script) =>
        withTimeout(contents.executeJavaScript(script, true), 5_000, "Browser action timed out."),
    });
  }

  /** A picture of the page, or of one element of the last snapshot, for the coworker. */
  async screenshot(tabId: string, ref?: string): Promise<string> {
    return this.#enqueue(tabId, async (tab) => {
      this.#showWorkingTab(tab);
      const view = await this.#wakeLoaded(tab);
      const contents = view.webContents;
      const putBack = this.#onScreen(view) ? null : this.#showOutOfSight(view);
      try {
        if (putBack) await delay(PREVIEW_PAINT_MS);
        let clip: ReturnType<typeof elementClip> | undefined;
        if (ref) {
          const rect = await withTimeout(
            contents.executeJavaScript(elementRectScript(ref), true),
            PAGE_CALL_LIMIT_MS,
            "Browser screenshot timed out.",
          );
          clip = elementClip(rect);
          await delay(100);
        }
        const image = await withTimeout(
          clip ? contents.capturePage(clip) : contents.capturePage(),
          PAGE_CALL_LIMIT_MS,
          "Browser screenshot timed out.",
        );
        return screenshotDataUrl(image, clip ? clip.width : view.getBounds().width);
      } finally {
        putBack?.();
      }
    });
  }

  /**
   * A picture of a page for the page cards. Chromium paints only pages that are on screen, so a
   * hidden page is shown for a moment with all but its corner pixel outside the window (nothing
   * covers the app), captured, and hidden again.
   */
  async preview(tabId: string, fullSize = false): Promise<string | null> {
    return this.#enqueue(tabId, async (tab) => {
      const view = tab.view;
      // A sleeping tab has no picture, and a page card is no reason to wake it.
      if (!view) return null;
      if (view.getVisible()) return captureIfPainted(view, fullSize);
      const restore = this.#showOutOfSight(view);
      try {
        for (let attempt = 0; attempt < PREVIEW_PAINT_ATTEMPTS; attempt += 1) {
          await delay(PREVIEW_PAINT_MS);
          const image = await captureIfPainted(view, fullSize);
          if (image) return image;
        }
        return null;
      } finally {
        restore();
      }
    });
  }

  /**
   * Shows a hidden page so Chromium paints it, with all but its bottom-right corner pixel
   * outside the window, so it never covers the app. Returns a function that puts it back.
   */
  #showOutOfSight(view: WebContentsView): () => void {
    const [windowWidth, windowHeight] = this.#window.getContentSize();
    const { width, height } = workSize(view.getBounds());
    view.setBounds({ x: windowWidth - 1, y: windowHeight - 1, width, height });
    view.setVisible(true);
    view.webContents.invalidate();
    return () => this.#settleView(view, { width, height });
  }

  /** Puts a page back where it belongs after a preview or action: on the panel, or hidden. */
  #settleView(view: WebContentsView, size: { width: number; height: number }): void {
    if (this.#attachedView === view && this.#panelShown()) {
      this.#syncAttachedView();
      return;
    }
    view.setVisible(false);
    view.setBounds({ x: 0, y: 0, ...size });
  }

  /** The browser panel has a place on the screen; in a minimised window it has none. */
  #panelShown(): boolean {
    return this.#visible && this.#bounds !== null && !this.#boxless && !this.#windowless();
  }

  #windowless(): boolean {
    const [width, height] = this.#window.getContentSize();
    return !width || !height || this.#window.isMinimized?.() === true;
  }

  /**
   * A page opened while the window is minimised never gets a size, so no click would land on it. It
   * gets one within a moment in a window of its own that nobody sees, then goes back (fault 38).
   */
  async #giveSize(view: WebContentsView): Promise<void> {
    if (!this.#windowless() || !this.#mountedViews.has(view) || this.#getsSize.has(view)) return;
    const width: unknown = await withTimeout(
      view.webContents.executeJavaScript("innerWidth", true),
      PAGE_CALL_LIMIT_MS,
      "The page did not answer.",
    ).catch(() => null);
    if (typeof width !== "number" || width > 1) return;
    if (!this.#mountedViews.has(view) || this.#getsSize.has(view)) return;
    this.#getsSize.add(view);
    const size = workSize(view.getBounds());
    const unseen = new BrowserWindow({
      ...size,
      x: -20_000,
      y: -20_000,
      type: "toolbar",
      show: false,
      frame: false,
      focusable: false,
      skipTaskbar: true,
    });
    try {
      unseen.showInactive();
      this.#window.contentView.removeChildView(view);
      unseen.contentView.addChildView(view);
      view.setBounds({ x: 0, y: 0, ...size });
      view.setVisible(true);
      await delay(300);
    } finally {
      unseen.contentView.removeChildView(view);
      // Closed meanwhile (its tab, the app): then it does not come back.
      if (this.#mountedViews.has(view) && !this.#window.isDestroyed()) {
        this.#window.contentView.addChildView(view);
        this.#settleView(view, size);
      }
      unseen.destroy();
      this.#getsSize.delete(view);
    }
  }

  /** Really drawn. In a minimised window a "visible" page is worked on like a hidden one. */
  #onScreen(view: WebContentsView): boolean {
    return view.getVisible() && !this.#windowless();
  }

  handleDynamicTool(params: DynamicToolCallParams): Promise<DynamicToolResult> {
    return runBrowserTool(this, this.#control, params);
  }

  /** Saves the tabs and sign-ins, then closes every page. */
  async destroy(): Promise<void> {
    if (this.#changeTimer) clearTimeout(this.#changeTimer);
    this.#changeTimer = null;
    if (this.#persistTimer) clearTimeout(this.#persistTimer);
    this.#persistTimer = null;
    try {
      await this.#writeState();
      const sessions = new Set([this.#session, ...this.#botSessions.values()]);
      await Promise.all(
        [...sessions].map((target) => target.cookies.flushStore().catch(() => undefined)),
      );
    } finally {
      if (this.#staleRefreshTimer) clearTimeout(this.#staleRefreshTimer);
      this.#staleRefreshTimer = null;
      clearInterval(this.#sleepTimer);
      this.#destroyed = true;
      if (this.#pressureTimer) clearTimeout(this.#pressureTimer);
      this.#pressureTimer = null;
      for (const tab of this.#tabs.values()) {
        const view = tab.view;
        if (!view) continue;
        tab.view = null;
        this.#unmountView(view);
        livePage(view)?.close();
      }
      this.#tabs.clear();
      this.#listeners.clear();
      this.#control.dispose();
    }
  }

  /** A tab record, asleep: making it never makes a page. */
  #createTab(
    id: string,
    url: string,
    ownerThreadId: string | null,
    ownerBotId: string | null,
  ): InternalTab {
    return {
      id,
      view: null,
      requestedUrl: url,
      title: "",
      lastUsed: Date.now(),
      liveSince: 0,
      ownerTyped: false,
      ownerOpened: false,
      openedTabs: [],
      busy: 0,
      ownerThreadId,
      ownerBotId,
      revision: 0,
      labels: new Map(),
      queue: Promise.resolve(),
      stale: false,
      ownerTouched: false,
      coworkerTyped: false,
      loadFailed: false,
      noPage: false,
      refusedAt: 0,
      lastAutoReload: 0,
    };
  }

  /** A sandboxed page in the given browser session, with the right-click menu. */
  #createView(target: Session): WebContentsView {
    const view = new WebContentsView({ webPreferences: hardenedPreferences(target) });
    // White, as in every browser: a page without a colour of its own has black text.
    view.setBackgroundColor("#ffffff");
    attachContextMenu(view.webContents, { navigation: true });
    return view;
  }

  /**
   * Makes a browser session look like plain Chrome in the owner's languages, keeps device
   * permissions for the owner's own hands, and routes downloads into the downloads folder.
   */
  #configureSession(target: Session): void {
    const agent = browserUserAgent(target.getUserAgent());
    target.setUserAgent(agent, preferredBrowserLanguageCodes());
    target.webRequest.onBeforeSendHeaders((details, answer) => {
      answer({ requestHeaders: browserRequestHeaders(details.requestHeaders, agent, details.url) });
    });
    const ownerMayUse = (contents: WebContents | null, permission: string) =>
      this.#ownerUses(contents) && OWNER_PERMISSIONS.has(permission);
    // Microphone, camera, screen and notifications: the owner's own page may use them as before;
    // any other page (a coworker's tab, a pop-up) now asks the owner instead of being refused
    // without a word, and a site the owner said "always" to may use them from then on.
    target.setPermissionRequestHandler((contents, permission, answer, details) => {
      if (ownerMayUse(contents, permission)) {
        answer(true);
        return;
      }
      const mediaTypes = details && "mediaTypes" in details ? details.mediaTypes : undefined;
      const kinds = permissionKinds(permission, mediaTypes);
      const asker = this.#permissionAsker;
      if (!asker || kinds.length === 0) {
        answer(false);
        return;
      }
      const site = siteOf(details?.requestingUrl ?? contents?.getURL());
      asker
        .ask({ site, kinds, botId: this.#botOfContents(contents) })
        .then(answer, () => answer(false));
    });
    target.setPermissionCheckHandler((contents, permission, origin, details) => {
      if (ownerMayUse(contents, permission)) return true;
      const kinds = permissionKinds(
        permission,
        details?.mediaType ? [details.mediaType] : undefined,
      );
      const asker = this.#permissionAsker;
      if (!asker) return false;
      // Microphone and camera: the real gate is the request handler, which asks the owner every
      // time. Saying "no" here makes a page (Google Meet, Zoom) treat the device as blocked for
      // good after one unanswered question, and point at browser settings this app does not have.
      if (permission === "media" && kinds.length > 0) return true;
      return asker.allowedAlways(siteOf(origin), kinds);
    });
    target.setDisplayMediaRequestHandler((request, answer) => {
      const contents = request.frame ? webContentsOfFrame(request.frame) : null;
      if (!this.#ownerUses(contents)) {
        const asker = this.#permissionAsker;
        if (!asker) {
          answer({});
          return;
        }
        asker
          .ask({
            site: siteOf(request.securityOrigin ?? contents?.getURL()),
            kinds: ["screen"],
            botId: this.#botOfContents(contents),
          })
          .then((allowed) => {
            if (!allowed) return answer({});
            return desktopCapturer
              .getSources({ types: ["screen"] })
              .then((sources) => answer(sources[0] ? { video: sources[0] } : {}));
          })
          .catch(() => answer({}));
        return;
      }
      desktopCapturer
        .getSources({ types: ["screen"] })
        .then((sources) => answer(sources[0] ? { video: sources[0] } : {}))
        .catch(() => answer({}));
    });
    target.on("will-download", (_event, item, contents) => this.#handleDownload(item, contents));
  }

  /** Pages being saved as a file: told of each download there, true when it is their own. */
  readonly #pageSaves = new Map<
    WebContents,
    (item: Electron.DownloadItem, path: string) => boolean
  >();

  /** Saves a download under a safe, unused name; asks the download policy when there is one. */
  #handleDownload(item: Electron.DownloadItem, contents: WebContents | null | undefined): void {
    const cleaned = basename(item.getFilename()).replace(/[^A-Za-z0-9._ -]/g, "_");
    // A name of only dots would point at the folder itself or its parent.
    const name = cleaned && !/^\.+$/.test(cleaned) ? cleaned : `download-${Date.now()}`;
    const tab = contents
      ? [...this.#tabs.values()].find((candidate) => candidate.view?.webContents === contents)
      : undefined;
    const folder = this.#downloadsFor?.(tab?.ownerBotId ?? null) ?? this.#downloadsRoot;
    const savePath = uniqueDownloadPath(folder, name, this.#reservedDownloadPaths);
    this.#reservedDownloadPaths.add(savePath);
    item.setSavePath(savePath);
    if (contents && this.#pageSaves.get(contents)?.(item, savePath)) {
      this.#pageSaves.delete(contents);
    }
    const counted: PageDownloads | null = tab
      ? (this.#pageDownloads.get(tab.id) ?? { running: 0, files: [] })
      : null;
    if (tab && counted) {
      counted.running += 1;
      this.#pageDownloads.set(tab.id, counted);
    }
    item.once("done", (_event, state) => {
      this.#reservedDownloadPaths.delete(savePath);
      if (counted) {
        counted.running -= 1;
        if (state === "completed") counted.files.push({ path: savePath, at: Date.now() });
      }
      if (state === "completed" && this.#ownerUses(contents)) {
        this.#noteStep({ kind: "file", did: "saved", name: basename(savePath) });
      }
    });
    const authorize = this.#downloadAuthorizer;
    if (!authorize) return;
    item.pause();
    void authorize({
      botId: tab?.ownerBotId ?? null,
      threadId: tab?.ownerThreadId ?? null,
      url: item.getURL(),
      fileName: basename(savePath),
      path: savePath,
    })
      .catch(() => false)
      .then((allowed) => {
        const state = item.getState();
        if (!allowed) {
          if (state === "progressing" || state === "interrupted") item.cancel();
          return;
        }
        if (state === "progressing" || (state === "interrupted" && item.canResume())) {
          item.resume();
        }
      });
  }

  /** Follows a tab's live page. Events of a page that was since put to sleep are ignored. */
  #bindTabEvents(tab: InternalTab): void {
    const view = tab.view;
    if (!view) return;
    const contents = view.webContents;
    const mine = () => tab.view === view;
    const crashGuardOn = () => this.#guardOn(this.#crashGuardOn);
    const followAddress = (url: string) => {
      if (isPersistableBrowserUrl(url)) tab.requestedUrl = persistentBrowserUrl(url);
      tab.revision += 1;
      this.#emitChanged();
      this.#schedulePersist();
    };

    contents.once("destroyed", () => {
      if (this.#destroyed || !mine()) return;
      this.#dropDeadPage(tab);
      this.#syncAttachedView();
      this.#emitChanged();
    });
    contents.once("render-process-gone", () => {
      if (this.#destroyed || !mine()) return;
      if (crashGuardOn()) this.#crashGuard.noteCrash(siteOfPage(currentTabUrl(tab)), Date.now());
      this.#sleep(tab);
      this.#syncAttachedView();
      this.#emitChanged();
    });
    contents.on("did-start-loading", () => {
      if (mine()) this.#emitChanged();
    });
    contents.on("did-stop-loading", () => {
      if (mine()) this.#emitChanged();
    });
    contents.on("did-finish-load", () => {
      if (mine() && crashGuardOn()) {
        this.#crashGuard.noteLoaded(siteOfPage(currentTabUrl(tab)), Date.now());
      }
    });
    contents.on("page-title-updated", (_event, title) => {
      if (!mine()) return;
      tab.title = title;
      this.#emitChanged();
    });
    contents.on("input-event", (_event, input) => {
      if (!mine() || !OWNER_INPUT.has(input.type)) return;
      tab.lastUsed = Date.now();
      if (tab.busy === 0) this.#ownerHelps(tab, input.type !== "mouseDown");
      if (tab.stale) tab.ownerTouched = true;
      if (input.type !== "mouseDown" && tab.busy === 0) tab.ownerTyped = true;
    });
    contents.on("did-navigate", (_event, url, httpResponseCode) => {
      if (!mine()) return;
      if (this.#teaching && this.#ownerUses(contents)) {
        const address = plainAddress(url);
        if (address) this.#noteStep({ kind: "open", url: address });
      }
      tab.stale = false;
      tab.ownerTyped = false;
      tab.ownerTouched = false;
      tab.coworkerTyped = false;
      tab.loadFailed = httpResponseCode >= 400;
      tab.noPage = false;
      tab.refusedAt = 0;
      followAddress(url);
    });
    contents.on("did-fail-load", (_event, errorCode, _description, _url, isMainFrame) => {
      if (!mine() || !isMainFrame || errorCode === -3) return;
      tab.loadFailed = true;
      // Nothing came at all: the page area is empty, so the window must say why.
      tab.noPage = true;
      this.#emitChanged();
    });
    contents.on("did-navigate-in-page", (_event, url) => {
      if (mine()) followAddress(url);
    });
    contents.on("will-navigate", (event, url) => {
      if (isAllowedMainUrl(url)) return;
      event.preventDefault();
      this.#sayRefused(tab);
    });
    contents.setWindowOpenHandler(({ url, disposition, features }) => {
      if (!isAllowedMainUrl(url)) {
        this.#sayRefused(tab);
        return { action: "deny" };
      }
      const popup = disposition === "new-window" || /popup|width=|height=/i.test(features);
      if (!popup) {
        const childId = randomUUID();
        if (tab.busy > 0) tab.openedTabs.push(childId);
        void this.open(url, tab.ownerThreadId, tab.ownerBotId, childId).catch(() => undefined);
        return { action: "deny" };
      }
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          width: 540,
          height: 720,
          autoHideMenuBar: true,
          title: "Sign in",
          // Kept in front of the app: a pop-up opened behind the window looked as if it never opened.
          ...(this.#windowAlive() ? { parent: this.#window } : {}),
          webPreferences: hardenedPreferences(contents.session),
        },
      };
    });
    contents.on("did-create-window", (child) => this.#placePopup(child));
  }

  /**
   * A pop-up window: shown in front, centred on the app, and its own pop-ups (a payment or a
   * second sign-in step) open the same way instead of in a bare window.
   */
  #placePopup(child: BrowserWindow): void {
    if (child.isDestroyed()) return;
    child.center();
    child.show();
    child.focus();
    attachContextMenu(child.webContents, { navigation: true });
    child.webContents.on("will-navigate", (event, url) => {
      if (!isAllowedMainUrl(url)) event.preventDefault();
    });
    child.webContents.setWindowOpenHandler(({ url }) => {
      if (!isAllowedMainUrl(url)) return { action: "deny" };
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          width: 540,
          height: 720,
          autoHideMenuBar: true,
          parent: child,
          webPreferences: hardenedPreferences(child.webContents.session),
        },
      };
    });
    child.webContents.on("did-create-window", (grandchild) => this.#placePopup(grandchild));
  }

  /** Reads the page with refs of at least `requested` (always newer than the tab's last). */
  async #readSnapshot(tab: InternalTab, requested: number): Promise<BrowserSnapshot> {
    const view = await this.#wakeLoaded(tab);
    const revision = Math.max(requested, tab.revision + 1);
    const raw = await withTimeout(
      view.webContents.executeJavaScript(snapshotScript(revision), true),
      PAGE_CALL_LIMIT_MS,
      "Browser snapshot timed out.",
    );
    if (!isRecord(raw)) throw new Error("Browser returned an invalid snapshot.");
    tab.revision = revision;
    const elements = Array.isArray(raw.elements)
      ? raw.elements.filter(isSnapshotElement).slice(0, SNAPSHOT_ELEMENT_LIMIT)
      : [];
    tab.labels = new Map(
      elements.map((element) => [
        element.ref,
        `${element.name} ${element.role ?? ""} ${element.tag}`.trim(),
      ]),
    );
    return {
      tabId: tab.id,
      revision,
      title: typeof raw.title === "string" ? raw.title.slice(0, 500) : "",
      url: typeof raw.url === "string" ? raw.url : currentTabUrl(tab),
      text: typeof raw.text === "string" ? raw.text.slice(0, SNAPSHOT_TEXT_LIMIT) : "",
      elements,
    };
  }

  /**
   * Types the owner's password or code into the sign-in field. Sites like Facebook redraw the
   * form and change the address (index.php?next=...) without loading a new page, which made the
   * coworker's ref stale; on the same origin the field is found again (the one the coworker
   * pointed at, else the focused or the only visible password / code field). Another origin is
   * refused, and the value is never logged, stored or returned.
   */
  /**
   * Saves the file a tab shows (a PDF, a picture) as a download: the browser's own viewer has no
   * button a coworker can press. The usual download rules, folder and safe name apply.
   */
  async savePage(tabId: string): Promise<SavedPage> {
    return this.#enqueue(tabId, async (tab) => {
      const contents = (await this.#wakeLoaded(tab)).webContents;
      const url = contents.getURL();
      if (!/^https?:/i.test(url)) throw new Error("Only a file from a web address can be saved.");
      if (this.#pageSaves.has(contents)) throw new Error("This page is being saved already.");
      try {
        return await withTimeout(
          new Promise<SavedPage>((resolve, reject) => {
            this.#pageSaves.set(contents, (item, path) => {
              // Another download of the same tab is not the page.
              if (!item.getURLChain().includes(url)) return false;
              item.once("done", (_event, state) => {
                if (state === "completed") resolve({ path, bytes: item.getReceivedBytes() });
                else reject(new Error("The file was not saved: the download did not finish."));
              });
              return true;
            });
            contents.downloadURL(url);
          }),
          PAGE_SAVE_LIMIT_MS,
          "The file is not saved yet. Look in your Downloads folder in a minute.",
        );
      } finally {
        this.#pageSaves.delete(contents);
      }
    });
  }

  /** Meeting notes: collects a web meeting's live captions in the tab (see meeting-notes.ts). */
  async meetingNotes(tabId: string, action: MeetingNotesAction): Promise<MeetingNotesReading> {
    return this.#enqueue(tabId, async (tab) => {
      const view = await this.#wakeLoaded(tab);
      const raw = await withTimeout(
        view.webContents.executeJavaScriptInIsolatedWorld(CAPTION_WORLD_ID, [
          { code: meetingNotesScript(action) },
        ]),
        PAGE_CALL_LIMIT_MS,
        "The page did not answer.",
      );
      return asMeetingNotesReading(raw);
    });
  }

  async fillSecureField(tabId: string, input: SecureFillInput): Promise<void> {
    await this.#enqueue(tabId, async (tab) => {
      const view = await this.#wakeLoaded(tab);
      const marker = `secure-${randomUUID()}`;
      const found = await withTimeout(
        view.webContents.executeJavaScript(
          secureFieldScript(input.ref, input.kind, input.origin, marker),
          true,
        ),
        10_000,
        "The page did not answer.",
      );
      if (!isRecord(found) || typeof found.ref !== "string") {
        throw new Error(
          isRecord(found) && typeof found.error === "string"
            ? found.error
            : "The field was not found.",
        );
      }
      const ref = found.ref;
      const restore = this.#onScreen(view) ? null : this.#showOutOfSight(view);
      try {
        if (restore) await delay(250);
        await withTimeout(
          performAction(view.webContents, {
            type: "type",
            ref,
            text: input.text,
            submit: input.submit,
          }),
          10_000,
          "Typing timed out.",
        );
      } finally {
        restore?.();
        if (ref === marker) {
          void view.webContents
            .executeJavaScript(
              `document.querySelector('[data-sahkarmi-ref=${JSON.stringify(marker)}]')?.removeAttribute('data-sahkarmi-ref')`,
              true,
            )
            .catch(() => undefined);
        }
      }
      // Element refs from before are not trusted after a sign-in step.
      tab.revision += 1;
    });
  }

  /** Where a coworker's downloads go: its own workspace's folder. */
  setDownloadsFor(folder: DownloadsFor): void {
    this.#downloadsFor = folder;
  }

  /** Every download waits for this answer; without one, downloads go ahead as before. */
  setDownloadAuthorizer(authorizer: DownloadAuthorizer | null): void {
    this.#downloadAuthorizer = authorizer;
  }

  /** What a browser action would touch: the element's label and the page address. */
  describeTarget(tabId: string, ref: string | null): { label: string; url: string } {
    const tab = this.#tabs.get(tabId);
    if (!tab) return { label: "", url: "" };
    const url = currentTabUrl(tab);
    let label = ref ? (tab.labels.get(ref) ?? "") : "";
    // An older reference that "remember clicked elements" may use again is checked under the
    // name of the element it would act on, so approvals see the real target.
    if (ref && !tab.labels.has(ref) && actionMemoryEnabled()) {
      const remembered = this.#actionMemory.recall(tab.id, ref, url);
      if (remembered) label = locatorLabel(remembered);
    }
    return { label, url };
  }

  /** Shows the active tab's page on the panel (waking it), or hides the panel's page. */
  #syncAttachedView(): void {
    if (this.#visible && this.#viewer) {
      const chosen = tabForViewer(
        [...this.#tabs.values()].map((tab) => ({
          id: tab.id,
          ownerBotId: tab.ownerBotId,
          ownerThreadId: tab.ownerThreadId,
          lastUsed: tab.lastUsed,
        })),
        this.#activeTabId,
        this.#viewer,
      );
      if (!chosen) {
        this.#attachedView?.setVisible(false);
        return;
      }
      if (chosen !== this.#activeTabId) {
        this.#activeTabId = chosen;
        this.#emitChanged();
      }
    }
    const tab = this.#activeTabId ? this.#tabs.get(this.#activeTabId) : undefined;
    const bounds = this.#bounds;
    if (!bounds || !tab || !this.#panelShown()) {
      this.#attachedView?.setVisible(false);
      return;
    }
    if (!livePage(tab.view) && this.#guardOn(this.#crashGuardOn)) {
      this.#crashGuard.noteSuccess(siteOfPage(tab.requestedUrl));
    }
    const view = this.#wake(tab);
    if (view !== this.#attachedView) {
      this.#attachedView?.setVisible(false);
      this.#mountView(view);
      this.#attachedView = view;
    }
    view.setBounds(fitInWindow(bounds, this.#window.getContentSize()));
    view.setVisible(true);
    view.webContents.invalidate();
    if (this.#ownerHolding && !this.#ownerViews.has(view)) this.#giveToOwner(view);
  }

  /** Adds a page to the window, hidden, the first time. */
  #mountView(view: WebContentsView): void {
    if (this.#mountedViews.has(view)) return;
    view.setVisible(false);
    view.setBounds({ x: 0, y: 0, ...WORK_SIZE });
    this.#window.contentView.addChildView(view);
    this.#mountedViews.add(view);
  }

  #unmountView(view: WebContentsView): void {
    view.setVisible(false);
    if (this.#mountedViews.delete(view)) this.#window.contentView.removeChildView(view);
    if (this.#attachedView === view) this.#attachedView = null;
  }

  #requireTab(tabId: string): InternalTab {
    const tab = this.#tabs.get(tabId);
    if (!tab) throw new Error(`Unknown browser tab: ${tabId}`);
    return tab;
  }

  /**
   * Runs a coworker operation after the tab's earlier ones. While any run, the tab counts as
   * busy; once none is left, its page may be slowed down in the background again.
   */
  #enqueue<T>(tabId: string, operation: (tab: InternalTab) => Promise<T>): Promise<T> {
    const tab = this.#requireTab(tabId);
    tab.busy += 1;
    const result = tab.queue
      .then(() => operation(tab))
      .finally(() => {
        tab.busy -= 1;
        tab.lastUsed = Date.now();
        if (tab.busy === 0) livePage(tab.view)?.setBackgroundThrottling(true);
      });
    tab.queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  /** A link to another program (mail, phone) is not followed; the window says so for a while. */
  #sayRefused(tab: InternalTab): void {
    const at = Date.now();
    tab.refusedAt = at;
    this.#emitChanged();
    setTimeout(() => {
      if (tab.refusedAt !== at) return;
      tab.refusedAt = 0;
      this.#emitChanged();
    }, REFUSED_SHOWN_MS).unref?.();
  }

  /** Tells listeners at once, then at most once per window with the latest tabs. */
  #emitChanged(): void {
    if (this.#changeTimer) {
      this.#changePending = true;
      return;
    }
    this.#sendChanged();
    this.#openChangeWindow();
  }

  #openChangeWindow(): void {
    const timer = setTimeout(() => {
      this.#changeTimer = null;
      if (!this.#changePending) return;
      this.#changePending = false;
      this.#sendChanged();
      this.#openChangeWindow();
    }, CHANGE_EVENT_MIN_MS);
    timer.unref?.();
    this.#changeTimer = timer;
  }

  #sendChanged(): void {
    if (this.#listeners.size === 0) return;
    const tabs = this.listTabs();
    for (const listener of [...this.#listeners]) listener(tabs, this.#activeTabId);
  }

  /** Saves the tab list a moment from now, once for many changes. */
  #schedulePersist(): void {
    if (this.#persistTimer || this.#destroyed) return;
    const timer = setTimeout(() => {
      this.#persistTimer = null;
      this.#writeState().catch((error: unknown) => {
        console.error("Unable to persist browser tabs:", error);
      });
    }, BrowserHost.PERSIST_DELAY_MS);
    timer.unref?.();
    this.#persistTimer = timer;
  }

  /**
   * Saves the tab list: at once after a quiet moment, else once for many changes (the whole list
   * was written on every single change before, A13 point 31).
   */
  #persistState(): Promise<void> {
    if (Date.now() - this.#lastPersist < BrowserHost.PERSIST_DELAY_MS) {
      this.#schedulePersist();
      return Promise.resolve();
    }
    return this.#writeState();
  }

  /** Writes the tab list now (after any write still running). */
  #writeState(): Promise<void> {
    const state: StoredBrowserState = {
      version: 1,
      activeTabId: this.#activeTabId,
      tabs: [...this.#tabs.values()].map((tab) => ({
        id: tab.id,
        url: persistentBrowserUrl(currentTabUrl(tab)),
        ownerThreadId: tab.ownerThreadId,
        ownerBotId: tab.ownerBotId,
        lastUsed: tab.lastUsed,
        ...(tab.title ? { title: tab.title } : {}),
        ...(tab.ownerOpened ? { ownerOpened: true } : {}),
      })),
    };
    const text = `${JSON.stringify(state)}\n`;
    if (text === this.#savedState) return this.#persistQueue;
    this.#savedState = text;
    this.#lastPersist = Date.now();
    const write = this.#persistQueue.then(() =>
      writeFile(this.#statePath, text, { encoding: "utf8", mode: 0o600 }),
    );
    this.#persistQueue = write.catch(() => {
      // Not on the disk: the same list is written again next time (F19).
      if (this.#savedState === text) this.#savedState = "";
    });
    return write;
  }
}

export type SecureFieldKind = "password" | "otp" | "pin" | "other";

export interface SecureFillInput {
  /** The field the coworker pointed at; may be gone after the site redrew its form. */
  ref: string;
  kind: SecureFieldKind;
  /** The origin the owner was told; nothing is typed anywhere else. */
  origin: string;
  text: string;
  submit: boolean;
}

/**
 * Runs in the page: finds the field for the owner's secret and returns its ref, or an error.
 * Order: the coworker's ref if it is still a fitting field, the focused fitting field, then
 * the only fitting field visible on the page. "other" fields are only ever the coworker's ref.
 */
export function secureFieldScript(
  ref: string,
  kind: SecureFieldKind,
  origin: string,
  marker: string,
): string {
  return `(() => {
    const origin = ${JSON.stringify(origin)};
    const kind = ${JSON.stringify(kind)};
    if (location.origin !== origin) {
      return { error: 'The page is no longer on ' + origin + ', so nothing was typed.' };
    }
    const usable = (el) => {
      if (!(el instanceof HTMLInputElement) || el.disabled || el.readOnly || el.type === 'hidden') return false;
      if (el.closest('[hidden],[aria-hidden="true"],[inert]')) return false;
      const style = getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden';
    };
    const codeLike = (el) =>
      el.autocomplete === 'one-time-code' || el.inputMode === 'numeric' ||
      el.type === 'tel' || el.type === 'number' ||
      (el.maxLength > 0 && el.maxLength <= 10) ||
      /otp|code|pin|verif|token/i.test([el.name, el.id, el.placeholder, el.getAttribute('aria-label') || ''].join(' '));
    const fits = (el) =>
      usable(el) && (kind === 'password' ? el.type === 'password' : kind === 'other' ? true :
        ['text', 'tel', 'number', 'password', ''].includes(el.type) && codeLike(el));
    const shown = (el) => { const rect = el.getBoundingClientRect(); return rect.width > 0 && rect.height > 0; };
    const ref = ${JSON.stringify(ref)};
    const own = ref ? document.querySelector('[data-sahkarmi-ref=' + JSON.stringify(ref) + ']') : null;
    if (own && kind === 'other' && own instanceof HTMLElement) return { ref };
    if (own && fits(own)) return { ref };
    if (kind === 'other') return { error: 'The field is no longer on the page. Use Take over to type it yourself.' };
    let pick = null;
    const active = document.activeElement;
    if (active && fits(active)) pick = active;
    if (!pick) {
      let found = [...document.querySelectorAll('input')].filter(fits);
      if (kind !== 'password') {
        const hinted = found.filter((el) => el.autocomplete === 'one-time-code');
        if (hinted.length > 0) found = hinted;
      }
      const onScreen = found.filter(shown);
      if (onScreen.length > 0) found = onScreen;
      if (found.length > 1) {
        return { error: 'More than one field on the page could take it, so nothing was typed. Use Take over to type it yourself.' };
      }
      pick = found[0] || null;
    }
    if (!pick) return { error: 'The field is no longer on the page. Use Take over to type it yourself.' };
    const existing = pick.getAttribute('data-sahkarmi-ref');
    if (existing) return { ref: existing };
    pick.setAttribute('data-sahkarmi-ref', ${JSON.stringify(marker)});
    return { ref: ${JSON.stringify(marker)} };
  })()`;
}

/** What every browser engine needs for the tools: open, read, act, capture and close tabs. */
/** Answers a page's request for the microphone, camera, screen or notifications. */
export interface BrowserPermissionAsker {
  ask(input: {
    site: string | null;
    kinds: BrowserPermissionKind[];
    botId: string | null;
  }): Promise<boolean>;
  allowedAlways(site: string | null, kinds: readonly BrowserPermissionKind[]): boolean;
}

export interface BrowserToolTarget {
  readonly activeTabId: string | null;
  listTabs(): BrowserTab[];
  open(url: string, ownerThreadId?: string | null, ownerBotId?: string | null): Promise<BrowserTab>;
  snapshot(tabId: string): Promise<BrowserSnapshot>;
  act(tabId: string, revision: number, action: BrowserAction): Promise<BrowserSnapshot>;
  act(
    tabId: string,
    revision: number,
    action: BrowserAction,
    options: BrowserActOptions,
  ): Promise<BrowserSnapshot | BrowserActStatus>;
  screenshot(tabId: string, ref?: string): Promise<string>;
  close(tabId: string): Promise<void>;
  /** Meeting notes from a web meeting's live captions (the built-in browser). */
  meetingNotes?(tabId: string, action: MeetingNotesAction): Promise<MeetingNotesReading>;
  /** Saves the file a tab shows into its coworker's downloads folder (the built-in browser). */
  savePage?(tabId: string): Promise<SavedPage>;
  /** Waits for a result on a page (the built-in browser). */
  waitOnPage?(tabId: string, wait: PageWait, limitMs: number): Promise<PageWaitResult>;
}

/** What a page downloads: how many still run, and what came, with the time it was finished. */
interface PageDownloads {
  running: number;
  files: Array<{ path: string; at: number }>;
}

/** The coworker browser as the rest of the app sees it, whichever engine runs it. */
export interface SavedPage {
  path: string;
  bytes: number;
}

/** A file a page started downloading, and the tab's coworker (null on the owner's own tab). */
export interface DownloadRequest {
  botId: string | null;
  threadId: string | null;
  url: string;
  fileName: string;
  path: string;
}

export type DownloadAuthorizer = (request: DownloadRequest) => Promise<boolean>;

/** The Downloads folder for a coworker's page, or for the owner's own (null). */
export type DownloadsFor = (botId: string | null) => string;

export interface CoworkerBrowser extends BrowserToolTarget {
  setDownloadsFor?(folder: DownloadsFor): void;
  restore(options?: BrowserRestoreOptions): Promise<void>;
  /** Routes downloads through the permission policy (the built-in browser). */
  setDownloadAuthorizer?(authorizer: DownloadAuthorizer | null): void;
  /** Which account is signed in for this tab; absent where it cannot be read, so publishing stops. */
  signedInAccount?(tabId: string, platform: SocialPlatform): Promise<string | null>;
  releaseBot?(botId: string): Promise<void>;
  /** Pages that wait for the owner, closing tabs after a task, "Recently closed" (built-in). */
  setNeeds?(needs: ReadonlyArray<{ botId: string; tabId: string }>): void;
  keepForOwner?(tabId: string): void;
  isShown?(tabId: string): boolean;
  tidyTabs?(botId: string, since: number | null): Promise<void>;
  recentlyClosed?(botId: string | null): Promise<ClosedBrowserTabs>;
  tidiedSeen?(): Promise<void>;
  /** Settings > Browser profiles (the built-in browser). */
  setBrowserProfiles?(profileOf: ((botId: string) => string | null) | null): void;
  /** Pages that want the microphone, camera, screen or notifications ask the owner (built-in browser). */
  setPermissionAsker?(asker: BrowserPermissionAsker | null): void;
  browserProfileChanged?(botId: string): void;
  releaseProfile?(profileId: string, botIds: readonly string[]): Promise<void>;
  /** The app window was minimised/hidden (true) or shown (false); hidden pages are quietened. */
  setWindowHidden?(hidden: boolean): void;
  /** Awake pages, all or one coworker's (the built-in browser). */
  awakePageCount?(botId?: string): number;
  restIdlePages?(working: ReadonlySet<string>): number;
  /** Page budget and crash guard switches (the built-in browser). */
  configureGuards?(options: { pageBudget?: () => boolean; crashGuard?: () => boolean }): void;
  /** Types the owner's secret into the sign-in field, found again if the page redrew it. */
  fillSecureField?(tabId: string, input: SecureFillInput): Promise<void>;
  onChanged(listener: (...args: BrowserHostEvents["changed"]) => void): () => void;
  onControlChanged(listener: (...args: BrowserHostEvents["controlChanged"]) => void): () => void;
  getControlState(): BrowserControlState;
  endControl(threadId: string, turnId: string): void;
  clearControls(): void;
  activate(tabId: string, options?: { byOwner?: boolean }): Promise<void>;
  /** The owner's Back, Forward and Reload buttons. */
  navigate?(tabId: string, action: BrowserNavigation): Promise<void>;
  /** "Teach a task": note the owner's steps during a takeover (built-in browser only). */
  startTeaching?(): boolean;
  stopTeaching?(): TeachStep[];
  watchOwnerSteps?(onStep: (step: TeachStep) => void): () => void;
  teachingCount?(): number | null;
  /** The owner typed an address: load it in this tab, keeping its Back history. Null: no such tab. */
  openInTab?(tabId: string, url: string): Promise<BrowserTab | null>;
  setVisible(input: BrowserVisibilityInput): Promise<void>;
  handleDynamicTool(params: DynamicToolCallParams): Promise<DynamicToolResult>;
  describeTarget(tabId: string, ref: string | null): { label: string; url: string };
  /** A picture of a page for the owner's page cards; null when it cannot be taken. */
  preview(tabId: string, fullSize?: boolean): Promise<string | null>;
  destroy(): Promise<void>;
  /** The owner takes over (true) or hands back (false); engines that need it switch modes. */
  setHumanControl?(humanInControl: boolean): Promise<void>;
  /** The built-in browser notices the owner's own work on a page a coworker asked about. */
  setAskedTabs?(tabIds: readonly string[], hints?: Readonly<Record<string, HelpHint>>): void;
  /** Ends every wait of this coworker at once (Stop). */
  stopWaits?(botId: string): void;
  lookForHelp?(tabId: string): Promise<Omit<HelpPage, "shown"> | null>;
  onOwnerHelp?(listener: (tabId: string, step: HelpStep, signal?: HelpSignal | null) => void): void;
  /**
   * True when a takeover holds only the tab the owner is working in, so other coworkers keep
   * using their own tabs. False or missing: the whole browser is the owner's during a takeover.
   */
  readonly takeoverHoldsShownTabOnly?: boolean;
  /** A site refused to sign in inside the controlled browser; the owner should take over. */
  onSignInBlocked?(listener: (url: string) => void): () => void;
  /** The owner closed the browser window they were using during a takeover. */
  onHumanBrowserClosed?(listener: () => void): () => void;
}

/** Which coworker turn is driving the browser right now, shown on the tabs and in the chat. */
export class BrowserControlTracker {
  readonly #sessions = new Map<string, BrowserControlSession>();
  /** Grace timers of finished calls, by session id. */
  readonly #graceTimers = new Map<string, ReturnType<typeof setTimeout>>();
  readonly #listeners = new Set<(state: BrowserControlState) => void>();

  onChanged(listener: (state: BrowserControlState) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** Every session, oldest first, as copies. */
  getState(): BrowserControlState {
    const sessions = [...this.#sessions.values()].map((entry) => ({ ...entry }));
    sessions.sort((a, b) => (a.startedAt < b.startedAt ? -1 : a.startedAt > b.startedAt ? 1 : 0));
    return { sessions };
  }

  end(threadId: string, turnId: string): void {
    const id = controlSessionId(threadId, turnId);
    this.#stopGrace(id);
    if (this.#sessions.delete(id)) this.#notify();
  }

  clear(): void {
    for (const timer of this.#graceTimers.values()) clearTimeout(timer);
    this.#graceTimers.clear();
    if (this.#sessions.size === 0) return;
    this.#sessions.clear();
    this.#notify();
  }

  dispose(): void {
    this.clear();
    this.#listeners.clear();
  }

  /** A tool call started: its turn is acting in the browser. */
  begin(params: DynamicToolCallParams, args: Record<string, unknown>): void {
    const id = controlSessionId(params.threadId, params.turnId);
    this.#stopGrace(id);
    const earlier = this.#sessions.get(id);
    this.#sessions.set(id, {
      id,
      threadId: params.threadId,
      turnId: params.turnId,
      callId: params.callId,
      tabId: typeof args.tabId === "string" ? args.tabId : null,
      action: browserControlAction(params.tool, args),
      phase: "acting",
      startedAt: earlier?.startedAt ?? new Date().toISOString(),
    });
    this.#notify();
  }

  /** The call ended: the turn waits a moment for its next call, then lets go. */
  finish(params: DynamicToolCallParams): void {
    const id = controlSessionId(params.threadId, params.turnId);
    const current = this.#sessions.get(id);
    if (!current || current.callId !== params.callId) return;
    current.phase = "waiting";
    this.#notify();
    this.#stopGrace(id);
    const timer = setTimeout(() => {
      this.#graceTimers.delete(id);
      const still = this.#sessions.get(id);
      if (!still || still.callId !== params.callId || still.phase !== "waiting") return;
      this.#sessions.delete(id);
      this.#notify();
    }, BrowserHost.CONTROL_IDLE_GRACE_MS);
    timer.unref?.();
    this.#graceTimers.set(id, timer);
  }

  /** The call now works in this tab (it opened one). */
  updateTab(params: DynamicToolCallParams, tabId: string): void {
    const current = this.#sessions.get(controlSessionId(params.threadId, params.turnId));
    if (!current || current.callId !== params.callId) return;
    current.tabId = tabId;
    this.#notify();
  }

  #stopGrace(id: string): void {
    const timer = this.#graceTimers.get(id);
    if (timer) clearTimeout(timer);
    this.#graceTimers.delete(id);
  }

  #notify(): void {
    const state = this.getState();
    for (const listener of [...this.#listeners]) listener(state);
  }
}

/** An act without a revision and without a ref: no element refs to go stale. */
export const ANY_REVISION = -1;

function revisionFromRef(action: BrowserAction): number {
  const ref = "ref" in action ? action.ref : undefined;
  if (!ref) return ANY_REVISION;
  const revision = Number(ref.split(":")[0]);
  if (!Number.isInteger(revision)) throw new Error("revision must be a number.");
  return revision;
}

/** Characters of a snapshot sent to a coworker: well inside every runtime's tool-result limit. */
export const SNAPSHOT_BUDGET = 60_000;
const MIN_SNAPSHOT_TEXT = 8_000;
const ELEMENT_NAME_CHARS = 120;
const MIN_ELEMENT_NAME_CHARS = 24;

function textOffset(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : 0;
}

/** A snapshot as the coworker reads it: one short line per element instead of an object. */
export type FittedSnapshot = Omit<BrowserSnapshot, "elements"> & {
  elements: string[];
  textOffset?: number;
  textLength?: number;
  nextOffset?: number;
};

/** "4:17 button[tab] (disabled) Inbox": what a coworker needs to pick a ref, nothing more. */
export function elementLine(element: BrowserSnapshot["elements"][number], name: string): string {
  const role = element.role && element.role !== element.tag ? `[${element.role}]` : "";
  const disabled = element.disabled ? " (disabled)" : "";
  return `${element.ref} ${element.tag}${role}${disabled}${name ? ` ${name}` : ""}`;
}

/**
 * Shortens a snapshot for a coworker. Every element stays (they are what it acts on), as one
 * line each with a shorter name; the page text gets what is left and can be read on with offset.
 */
export function fitSnapshot(snapshot: BrowserSnapshot, offset: number): FittedSnapshot {
  // Names get shorter only on a crowded page (hundreds of buttons), never below a readable label.
  const unnamed = JSON.stringify(snapshot.elements.map((element) => elementLine(element, "")));
  const perName = Math.floor(
    (SNAPSHOT_BUDGET - MIN_SNAPSHOT_TEXT - unnamed.length) / Math.max(1, snapshot.elements.length),
  );
  const nameChars = Math.min(ELEMENT_NAME_CHARS, Math.max(MIN_ELEMENT_NAME_CHARS, perName));
  const elements = snapshot.elements.map((element) =>
    elementLine(
      element,
      element.name.length > nameChars ? `${element.name.slice(0, nameChars)}…` : element.name,
    ),
  );
  const room = Math.max(MIN_SNAPSHOT_TEXT, SNAPSHOT_BUDGET - JSON.stringify(elements).length);
  const start = Math.min(offset, snapshot.text.length);
  const text = snapshot.text.slice(start, start + room);
  const end = start + text.length;
  if (start === 0 && end === snapshot.text.length) return { ...snapshot, elements };
  return {
    ...snapshot,
    text,
    elements,
    textOffset: start,
    textLength: snapshot.text.length,
    ...(end < snapshot.text.length ? { nextOffset: end } : {}),
  };
}

/** The reference of an action "remember clicked elements" covers: a click or typing into a field. */
export function rememberableRef(action: BrowserAction): string | null {
  if (action.type === "click") return action.ref;
  if (action.type === "type" && typeof action.ref === "string") return action.ref;
  return null;
}

/**
 * The element an action's reference stands for, with its description. A reference still on
 * the page is used as it is (when its revision is current) or only if it still matches the
 * remembered description exactly (when the page was read again since). A reference that is
 * gone is replaced only when the remembered element is the single exact match on the same
 * page. Null: act as before (a stale reference is refused).
 */
export async function resolveRememberedTarget(input: {
  memory: ActionMemory;
  tabId: string;
  revision: number;
  ref: string;
  url: string;
  evaluate: (script: string) => Promise<unknown>;
}): Promise<{ ref: string; locator: ElementLocator } | null> {
  const { memory, tabId, ref, url, evaluate } = input;
  const current = ref.startsWith(`${input.revision}:`);
  const remembered = memory.recall(tabId, ref, url);
  try {
    const described = await evaluate(describeElementScript(ref));
    if (isElementLocator(described)) {
      if (current || (remembered && sameLocator(described, remembered))) {
        return { ref, locator: described };
      }
      return null;
    }
    // Still on the page but hidden or nameless: never swapped for another element.
    if (!isMissingElement(described) || !remembered) return null;
    const found = uniqueMatch(await evaluate(findElementScript(remembered, ref)));
    return found ? { ref: found, locator: remembered } : null;
  } catch {
    return null;
  }
}

/** Settings > Features "hide secrets": what the coworker's AI reads has its secrets hidden. */
function guardReading<T extends BrowserSnapshot | BrowserActStatus>(reading: T): T {
  return hideSecretsEnabled() ? hideSecretsInReading(reading) : reading;
}

const pageReadings = new WeakMap<object, PageReadings>();

function readingsOf(browser: BrowserToolTarget): PageReadings {
  const known = pageReadings.get(browser);
  if (known) return known;
  const readings = new PageReadings();
  pageReadings.set(browser, readings);
  return readings;
}

/**
 * Does one action; when the page changed since the coworker read it, reads it again and tries
 * once more on the same control. In doubt nothing is done and the new page is the answer.
 */
async function actOnLivePage(
  browser: BrowserToolTarget,
  tabId: string,
  revision: number,
  action: BrowserAction,
  snapshot: boolean,
): Promise<BrowserSnapshot | BrowserActStatus> {
  try {
    return await browser.act(tabId, revision, action, { snapshot });
  } catch (error) {
    if (!isStaleError(error)) throw error;
  }
  const readings = readingsOf(browser);
  const fresh = await browser.snapshot(tabId);
  const again = retryAction(action, (ref) => readings.sameControl(tabId, ref, fresh));
  readings.remember(tabId, fresh);
  if (!again) return { ...fresh, notice: NOT_DONE_NOTICE };
  try {
    const done = await browser.act(tabId, fresh.revision, again, { snapshot });
    const notice = [DONE_AGAIN_NOTICE, done.notice].filter(Boolean).join(" ");
    return { ...done, notice };
  } catch (error) {
    if (!isStaleError(error)) throw error;
    // It changed again in that moment: the coworker decides on the page as it is now.
    return { ...(await browser.snapshot(tabId)), notice: NOT_DONE_NOTICE };
  }
}

/** The tab a call names; some runtimes call it pageId. */
function browserTabId(args: Record<string, unknown>): string {
  const pageId = args.pageId;
  if (typeof args.tabId !== "string" && typeof pageId === "string" && pageId.trim()) return pageId;
  return requiredString(args, "tabId");
}

/** Tabs from before a coworker was recorded on them still belong to the chat that opened them. */
export function isOwnTab(
  tab: Pick<BrowserTab, "ownerBotId" | "ownerThreadId">,
  caller: { botId?: string; threadId: string },
): boolean {
  return tab.ownerBotId ? tab.ownerBotId === caller.botId : tab.ownerThreadId === caller.threadId;
}

/** Answers that hold the fresh page because the step itself was not done. */
const notDone = new WeakSet<DynamicToolResult>();
export const wasNotDone = (result: DynamicToolResult): boolean => notDone.has(result);

function textResult(value: unknown): DynamicToolResult {
  return { success: true, contentItems: [{ type: "inputText", text: JSON.stringify(value) }] };
}

/**
 * Runs one browser tool call against either browser engine. A coworker never touches another
 * coworker's page; any failure is answered as the call's text, never thrown.
 */
export async function runBrowserTool(
  browser: BrowserToolTarget,
  control: BrowserControlTracker,
  params: DynamicToolCallParams,
): Promise<DynamicToolResult> {
  const args = isRecord(params.arguments) ? params.arguments : {};
  control.begin(params, args);
  try {
    const caller = { botId: params.botId, threadId: params.threadId };
    if (params.botId && params.tool !== "open" && params.tool !== "list_tabs") {
      const tabId = browserTabId(args);
      const named = browser.listTabs().find((tab) => tab.id === tabId);
      if (named && !isOwnTab(named, caller)) {
        throw new Error(
          `Page ${tabId} belongs to another coworker's browser, so it was not touched. Open your own page with open.`,
        );
      }
    }
    switch (params.tool) {
      case "open": {
        const url = requiredString(args, "url");
        const tab = await browser.open(url, params.threadId, params.botId ?? null);
        control.updateTab(params, tab.id);
        return textResult({ tab });
      }
      case "list_tabs": {
        const tabs = browser.listTabs();
        if (!params.botId) return textResult({ tabs, activeTabId: browser.activeTabId });
        const own = tabs.filter((tab) => isOwnTab(tab, caller));
        const active = own.some((tab) => tab.id === browser.activeTabId)
          ? browser.activeTabId
          : null;
        return textResult({ tabs: own, activeTabId: active });
      }
      case "snapshot": {
        const page = await browser.snapshot(browserTabId(args));
        readingsOf(browser).remember(page.tabId, page);
        const reading = guardReading(page);
        return textResult(fitSnapshot(reading, textOffset(args.offset)));
      }
      case "act": {
        const tabId = browserTabId(args);
        const action = parseAction(args.action);
        const revision =
          typeof args.revision === "number" ? args.revision : revisionFromRef(action);
        const done = await actOnLivePage(browser, tabId, revision, action, args.snapshot === true);
        if ("elements" in done) readingsOf(browser).remember(tabId, done);
        const outcome = guardReading(done);
        const answer = textResult("elements" in outcome ? fitSnapshot(outcome, 0) : outcome);
        if (done.notice === NOT_DONE_NOTICE) notDone.add(answer);
        return answer;
      }
      case "screenshot": {
        const tabId = browserTabId(args);
        const ref = typeof args.ref === "string" && args.ref.trim() ? args.ref.trim() : undefined;
        const imageUrl = await browser.screenshot(tabId, ref);
        return { success: true, contentItems: [{ type: "inputImage", imageUrl }] };
      }
      case "wait": {
        if (!browser.waitOnPage) {
          throw new Error("Waiting works only in Sahkarmi's own browser. Take a snapshot instead.");
        }
        const minutes = waitMinutes(args.minutes);
        return textResult(
          await browser.waitOnPage(browserTabId(args), parseWait(args), minutes * 60_000),
        );
      }
      case "close_tab":
        await browser.close(browserTabId(args));
        readingsOf(browser).forget(browserTabId(args));
        return textResult({ closed: true });
      case "meeting_notes": {
        if (!browser.meetingNotes) {
          throw new Error("Meeting notes work only in Sahkarmi's own browser.");
        }
        const action = args.action ?? "read";
        if (!isMeetingNotesAction(action)) throw new Error("action must be start, read or stop.");
        return textResult(await browser.meetingNotes(browserTabId(args), action));
      }
      default:
        throw new Error(`Unknown browser tool: ${params.tool}`);
    }
  } catch (error) {
    return { success: false, contentItems: [{ type: "inputText", text: String(error) }] };
  } finally {
    control.finish(params);
  }
}

/** Headers for every page request: plain Chrome's User-Agent and the owner's languages. */
function browserRequestHeaders(
  headers: Record<string, string>,
  sessionUserAgent: string,
  url?: string,
): Record<string, string> {
  const next = { ...headers };
  setRequestHeader(next, "User-Agent", browserUserAgent(sessionUserAgent, url));
  setRequestHeader(next, "Accept-Language", preferredBrowserLanguages());
  return next;
}

/**
 * Electron's User-Agent without the Electron and app product tokens, so sites see plain Chrome.
 * Google's sign-in page alone gets the Electron token back: it accepts an embedded browser that
 * says so, and refuses one that looks like Chrome but is not.
 */
export function browserUserAgent(sessionUserAgent: string, url?: string): string {
  const cleaned = removeUserAgentProducts(sessionUserAgent, [
    "Electron",
    app.getName(),
    "Sahkarmi",
    "sahkarmi",
  ]);
  if (!url || !isGoogleSignInHost(url)) return cleaned;
  return cleaned.replace(
    /Chrome\/\S+/,
    (chrome) => `${chrome} Electron/${process.versions.electron}`,
  );
}

function isGoogleSignInHost(url: string): boolean {
  try {
    return new URL(url).hostname.replace(/\.+$/u, "") === "accounts.google.com";
  } catch {
    return false;
  }
}

function removeUserAgentProducts(agent: string, products: readonly string[]): string {
  let result = agent;
  for (const product of products) {
    if (!product) continue;
    const token = new RegExp(` ${product.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/\\S+`, "gi");
    result = result.replace(token, "");
  }
  return result;
}

function systemLanguages(): string[] {
  const listed = app.getPreferredSystemLanguages();
  return listed.length > 0 ? listed : [app.getLocale()];
}

/** The owner's languages as a comma list, for the session's own setting. */
function preferredBrowserLanguageCodes(): string {
  return systemLanguages().join(",");
}

/** The owner's languages for Accept-Language: "en-IN,hi;q=0.9". */
function preferredBrowserLanguages(): string {
  return systemLanguages()
    .map((code, index) =>
      index === 0 ? code : `${code};q=${Math.max(1 - 0.1 * index, 0.1).toFixed(1)}`,
    )
    .join(",");
}

/** Sets a header under its exact name, dropping any copy spelled in another case. */
function setRequestHeader(headers: Record<string, string>, name: string, value: string): void {
  const lower = name.toLowerCase();
  for (const key of Object.keys(headers)) {
    if (key !== name && key.toLowerCase() === lower) delete headers[key];
  }
  headers[name] = value;
}

/** A page's sandboxed settings, for tab pages and sign-in pop-ups alike. */
function hardenedPreferences(target: Session) {
  return {
    session: target,
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    webSecurity: true,
    allowRunningInsecureContent: false,
  };
}

/** The size of a page that is worked on out of sight and never had a place on the panel. */
const WORK_SIZE = { width: 1200, height: 800 };

/** Smaller than this is no page but a panel or a window without a box. */
const hasSize = ({ width, height }: { width: number; height: number }) => width > 8 && height > 8;

/** A page keeps its last real size; one that has none gets the fixed one. */
export function workSize(size: { width: number; height: number }) {
  return hasSize(size) ? { width: size.width, height: size.height } : WORK_SIZE;
}

/** Keeps the page inside the window, so no part of it is ever drawn past the edge. */
export function fitInWindow(bounds: BrowserBounds, [width, height]: number[]): BrowserBounds {
  if (!width || !height) return bounds;
  const x = Math.min(bounds.x, width - 1);
  const y = Math.min(bounds.y, height - 1);
  return {
    x,
    y,
    width: Math.max(1, Math.min(bounds.width, width - x)),
    height: Math.max(1, Math.min(bounds.height, height - y)),
  };
}

/**
 * The page of a view, or null once it is gone. A page can end by itself (a site calling
 * window.close(), its process killed while memory is short); reading it then throws
 * "Object has been destroyed", which broke the tab list for every coworker until a restart.
 */
export function livePage<T extends { isDestroyed(): boolean }>(
  view: { webContents: T } | null | undefined,
): T | null {
  const contents = view?.webContents;
  return contents && !contents.isDestroyed() ? contents : null;
}

/** A tab as the app and the coworkers see it; a sleeping tab shows its saved address. */
function toPublicTab(tab: InternalTab): BrowserTab {
  const page = livePage(tab.view);
  return {
    id: tab.id,
    title: page?.getTitle() || tab.title || "New tab",
    url: currentTabUrl(tab),
    loading: page?.isLoading() ?? false,
    ownerThreadId: tab.ownerThreadId,
    ownerBotId: tab.ownerBotId,
    canGoBack: page?.navigationHistory.canGoBack() ?? false,
    canGoForward: page?.navigationHistory.canGoForward() ?? false,
    ...(tab.view ? {} : { asleep: true }),
    ...(tab.view && tab.noPage ? { failed: true } : {}),
    ...(tab.view && tab.refusedAt ? { refused: true } : {}),
  };
}

/** The signed-in member's public id, read by the page itself (LinkedIn's own "me" request). */
const LINKEDIN_MEMBER_SCRIPT = `(async () => {
  try {
    const token = /JSESSIONID="?([^";]+)/.exec(document.cookie)?.[1];
    if (!token) return null;
    const response = await fetch("/voyager/api/me", {
      credentials: "include",
      headers: { "csrf-token": token, "x-restli-protocol-version": "2.0.0", accept: "application/json" },
    });
    if (!response.ok) return null;
    const me = await response.json();
    return me?.miniProfile?.publicIdentifier ?? me?.publicIdentifier ?? null;
  } catch {
    return null;
  }
})()`;

export function isLinkedInUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === "linkedin.com" || host.endsWith(".linkedin.com");
  } catch {
    return false;
  }
}

/** The page's own address when it is on the web; otherwise the address the tab keeps. */
function currentTabUrl(tab: InternalTab): string {
  const live = livePage(tab.view)?.getURL();
  return live && isPersistableBrowserUrl(live) ? live : tab.requestedUrl;
}

/** The same page, ignoring a trailing slash and the #part. */
export function sameAddress(left: string, right: string): boolean {
  const clean = (url: string) => url.replace(/#.*$/, "").replace(/\/+$/, "");
  return clean(left) === clean(right);
}

/** The little a coworker needs after an action: where the page is and whether its refs hold. */
export function statusScript(): string {
  return `(() => {
    const active = document.activeElement;
    const describe = (node) => {
      if (!node || node === document.body || node === document.documentElement) return null;
      const ref = node.getAttribute('data-sahkarmi-ref');
      const name = (node.getAttribute('aria-label') || node.getAttribute('placeholder') || node.getAttribute('title') || node.innerText || '').trim().slice(0, 80);
      return (ref ? ref + ' ' : '') + node.tagName.toLowerCase() + (name ? ' ' + name : '');
    };
    return {
      title: document.title,
      url: location.href,
      loading: document.readyState !== 'complete',
      refs: document.querySelectorAll('[data-sahkarmi-ref]').length,
      focus: describe(active),
    };
  })()`;
}

const REF_PATTERN = /^\d+:\d+$/;

/** Where one element of the last snapshot sits on screen, after scrolling it into view. */
export function elementRectScript(ref: string): string {
  if (!REF_PATTERN.test(ref)) throw new Error("ref must look like 4:17.");
  return `(() => {
    const node = document.querySelector('[data-sahkarmi-ref="${ref}"]');
    if (!node) return null;
    node.scrollIntoView({ block: 'center', inline: 'center' });
    const rect = node.getBoundingClientRect();
    return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
  })()`;
}

/** The capture area for an element, inside the viewport and never empty. */
export function elementClip(raw: unknown): { x: number; y: number; width: number; height: number } {
  if (!isRecord(raw)) {
    throw new Error(
      "That element is no longer on the page (it changed). Take a fresh snapshot and use the new ref.",
    );
  }
  const number = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value) ? value : 0;
  const x = Math.max(0, Math.floor(number(raw.x)));
  const y = Math.max(0, Math.floor(number(raw.y)));
  const width = Math.max(1, Math.min(4_000, Math.ceil(number(raw.width) + number(raw.x) - x)));
  const height = Math.max(1, Math.min(4_000, Math.ceil(number(raw.height) + number(raw.y) - y)));
  return { x, y, width, height };
}

/** Builds the status an action returns; a page that lost its ref stamps makes old refs stale. */
export function actStatusFrom(
  tab: RefTab,
  raw: unknown,
  beforeUrl: string,
  fallbackUrl: string,
  notice: string | undefined,
): BrowserActStatus {
  const page = isRecord(raw) ? raw : {};
  const url = typeof page.url === "string" ? page.url : fallbackUrl;
  const stamped = typeof page.refs === "number" ? page.refs : 0;
  // A reload or a new document drops the stamps: old refs must be refused, never misapplied.
  const stale = stamped === 0;
  if (stale && tab.labels.size > 0) {
    tab.revision += 1;
    tab.labels = new Map();
  }
  return {
    tabId: tab.id,
    revision: tab.revision,
    title: typeof page.title === "string" ? page.title.slice(0, 500) : "",
    url,
    navigated: !sameAddress(beforeUrl, url),
    loading: page.loading === true,
    refs: stale ? "stale" : "valid",
    focus: typeof page.focus === "string" ? page.focus.slice(0, 120) : null,
    ...(notice ? { notice } : {}),
  };
}

/** DevTools access to a built-in browser page, while its debugger is attached. */
function electronCdp(contents: WebContents): UploadCdp {
  return {
    send: (method, params = {}) =>
      contents.debugger.sendCommand(method, params) as Promise<Record<string, unknown>>,
    subscribe: (listener) => {
      const handler = (_event: unknown, method: string, params: Record<string, unknown>) =>
        listener(method, params);
      contents.debugger.on("message", handler);
      return () => {
        contents.debugger.off("message", handler);
      };
    },
  };
}

const GONE_ELEMENT =
  "That element is no longer on the page (it changed). Take a fresh snapshot and use the new ref.";

const NO_SIZE =
  "Not clicked: the page has no size now, so a click would hit nothing. Take a fresh snapshot and try again; if it stays so, open the page in a new tab.";

/** A page-script expression that finds the element stamped with this ref. */
function stampedElement(ref: string): string {
  return `document.querySelector(${JSON.stringify(`[data-sahkarmi-ref=${JSON.stringify(ref)}]`)})`;
}

/** Clicks an element in the middle, as a mouse would; a picker it opens stays closed. */
async function clickElement(contents: WebContents, ref: string): Promise<string | undefined> {
  const point = await contents.executeJavaScript(
    `(() => {
      const node = ${stampedElement(ref)};
      if (!(node instanceof Element)) return { error: ${JSON.stringify(GONE_ELEMENT)} };
      if (innerWidth < 2 || innerHeight < 2) return { error: ${JSON.stringify(NO_SIZE)} };
      node.scrollIntoView({ block: 'center', inline: 'center' });
      if (typeof node.focus === 'function') node.focus({ preventScroll: true });
      const box = node.getBoundingClientRect();
      return {
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
        direct: node instanceof HTMLAnchorElement && node.hasAttribute('download'),
      };
    })()`,
    true,
  );
  if (isRecord(point) && typeof point.error === "string") throw new Error(point.error);
  if (!isInputPoint(point)) throw new Error("Element does not have a clickable position.");
  if (point.direct === true) {
    // A download link: clicked by the page itself, so the download starts as the site meant.
    await contents.executeJavaScript(`${stampedElement(ref)}?.click()`, true);
    await delay(CLICK_FILE_CHOOSER_MS);
    return undefined;
  }
  const opened = await withDevToolsDebugger(contents, () =>
    clickCatchingFilePicker(electronCdp(contents), async () => {
      const at = { x: point.x, y: point.y };
      await contents.debugger.sendCommand("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        ...at,
      });
      for (const type of ["mousePressed", "mouseReleased"]) {
        await contents.debugger.sendCommand("Input.dispatchMouseEvent", {
          type,
          ...at,
          button: "left",
          clickCount: 1,
        });
      }
    }),
  );
  return opened ? filePickerNotice(ref) : undefined;
}

/** Puts the caret in a field (its content selected, so typing replaces it). */
function focusFieldScript(ref: string): string {
  return `(() => {
    const node = ${stampedElement(ref)};
    if (!(node instanceof HTMLElement)) return { error: 'Element reference is no longer available.' };
    node.focus();
    if (typeof node.value === 'string') {
      if (typeof node.select === 'function') node.select();
      return { ok: true };
    }
    if (node.isContentEditable) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      if (selection) {
        selection.removeAllRanges();
        selection.addRange(range);
      }
      return { ok: true };
    }
    return { error: 'Element does not accept text. To type into a spreadsheet cell or another focused part of the page, click it, then send type without ref.' };
  })()`;
}

/** Does one coworker action in the page. Returns a note for the coworker, if any. */
async function performAction(
  contents: WebContents,
  action: BrowserAction,
): Promise<string | undefined> {
  switch (action.type) {
    case "click":
      return clickElement(contents, action.ref);
    case "type": {
      const text = action.text.slice(0, 50_000);
      const ref = action.ref;
      await withFocusedPage(contents, async (send) => {
        if (ref) {
          const ready = await contents.executeJavaScript(focusFieldScript(ref), true);
          if (isRecord(ready) && typeof ready.error === "string") throw new Error(ready.error);
          await send("Input.insertText", { text });
        } else {
          await typeIntoFocus(send, text);
        }
        if (action.submit) await pressCdpKey(send, "Enter");
      });
      return undefined;
    }
    case "key":
      await withFocusedPage(contents, (send) => pressCdpKey(send, action.key));
      return undefined;
    case "paste":
      await pasteIntoFocus(contents, action.text);
      return undefined;
    case "scroll": {
      const top = Math.max(-10_000, Math.min(10_000, action.deltaY));
      await contents.executeJavaScript(
        `window.scrollBy({ top: ${top}, behavior: 'instant' })`,
        true,
      );
      return undefined;
    }
    case "upload": {
      const files = checkUploadFiles(action.paths);
      await withDevToolsDebugger(contents, () =>
        uploadThroughCdp(electronCdp(contents), action.ref, files),
      );
      return undefined;
    }
    case "back":
      if (contents.navigationHistory.canGoBack()) contents.navigationHistory.goBack();
      return undefined;
    case "forward":
      if (contents.navigationHistory.canGoForward()) contents.navigationHistory.goForward();
      return undefined;
    case "reload":
      contents.reload();
      return undefined;
  }
}

/** DevTools access an upload needs; both the built-in and the Chrome browser provide it. */
export interface UploadCdp {
  send(method: string, params?: Record<string, unknown>): Promise<Record<string, unknown>>;
  subscribe(listener: (method: string, params: Record<string, unknown>) => void): () => void;
}

/**
 * How long after a click its file picker can still open. A slow page on a busy computer can
 * take a few hundred ms; the wait doubles as the page's settle time after a click.
 */
export const CLICK_FILE_CHOOSER_MS = 400;

/**
 * Clicks with the page's file picker intercepted, so a coworker's click never opens a Windows
 * file dialog over the owner's screen. Returns whether a picker opened.
 */
export async function clickCatchingFilePicker(
  cdp: UploadCdp,
  click: () => Promise<void>,
): Promise<boolean> {
  let opened = false;
  let wake = () => {};
  let intercepting = false;
  const unsubscribe = cdp.subscribe((method) => {
    if (method !== "Page.fileChooserOpened") return;
    opened = true;
    wake();
  });
  try {
    try {
      await cdp.send("Page.enable");
      await cdp.send("Page.setInterceptFileChooserDialog", { enabled: true });
      intercepting = true;
    } catch {
      // A page that cannot intercept still gets the plain click.
    }
    await click();
    if (intercepting && !opened) {
      await new Promise<void>((done) => {
        wake = done;
        setTimeout(done, CLICK_FILE_CHOOSER_MS);
      });
    }
    return opened;
  } finally {
    unsubscribe();
    if (intercepting) {
      await cdp
        .send("Page.setInterceptFileChooserDialog", { enabled: false })
        .catch(() => undefined);
    }
  }
}

/** Shown to the coworker, whatever tool list its runtime saved, so it knows upload exists. */
export function filePickerNotice(ref: string): string {
  return `That click opened the page's file picker. Sahkarmi kept the Windows file dialog closed, so no file is chosen yet. To attach files, call act with action {"type":"upload","ref":${JSON.stringify(ref)},"paths":["<full path of each file>"]} (upload works even if your tool list does not show it). Do not ask the owner to take over for this.`;
}

export const MAX_UPLOAD_FILES = 10;
/** How long a click may take to open the page's file picker. */
const FILE_CHOOSER_WAIT_MS = 4_000;

/**
 * Full paths of existing files, at most 10. No size limit: the browser reads the file from the
 * disk itself, so what is too big is for the page to say.
 */
export function checkUploadFiles(paths: readonly string[]): string[] {
  if (paths.length === 0) throw new Error("paths needs at least one file.");
  if (paths.length > MAX_UPLOAD_FILES) {
    throw new Error(`Upload at most ${MAX_UPLOAD_FILES} files at a time.`);
  }
  return paths.map((raw) => {
    const path = raw.trim();
    if (!isAbsolute(path)) throw new Error(`Use the full path of the file: ${path}`);
    let info: ReturnType<typeof statSync>;
    try {
      info = statSync(path);
    } catch {
      throw new Error(`File not found: ${path}`);
    }
    if (!info.isFile()) throw new Error(`Not a file: ${path}`);
    return resolve(path);
  });
}

/**
 * Attaches local files to a page. When the reference is (or wraps) a file input, the files are
 * set on it directly. Otherwise the element is clicked with the page's file picker intercepted,
 * so no system dialog opens, and the files go into the input that picker belongs to. Setting
 * the files fires the input's change event, as a person choosing them would.
 */
export async function uploadThroughCdp(
  cdp: UploadCdp,
  ref: string,
  files: readonly string[],
): Promise<number> {
  const selector = JSON.stringify(`[data-sahkarmi-ref=${JSON.stringify(ref)}]`);
  const found = await cdp.send("Runtime.evaluate", {
    expression: `(() => {
      const node = document.querySelector(${selector});
      if (!(node instanceof HTMLElement)) throw new Error('Element reference is no longer available.');
      const isFile = (el) => el instanceof HTMLInputElement && el.type === 'file';
      if (isFile(node)) return node;
      const label = node.closest('label');
      const candidates = [node.querySelector('input[type=file]'), label && label.control, label && label.querySelector('input[type=file]')];
      return candidates.find(isFile) || null;
    })()`,
    returnByValue: false,
  });
  throwIfException(found);
  const objectId = isRecord(found.result) ? found.result.objectId : undefined;
  if (typeof objectId === "string") {
    const multiple = await cdp.send("Runtime.callFunctionOn", {
      objectId,
      functionDeclaration: "function () { return this.multiple; }",
      returnByValue: true,
    });
    const chosen =
      isRecord(multiple.result) && multiple.result.value === true ? files : files.slice(0, 1);
    await cdp.send("DOM.setFileInputFiles", { files: [...chosen], objectId });
    await cdp.send("Runtime.releaseObject", { objectId }).catch(() => undefined);
    return chosen.length;
  }

  await cdp.send("Page.enable");
  await cdp.send("Page.setInterceptFileChooserDialog", { enabled: true });
  let unsubscribe = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const opened = new Promise<Record<string, unknown>>((done, fail) => {
      timer = setTimeout(
        () =>
          fail(
            new Error(
              "Clicking that element did not open a file picker. Take a fresh snapshot and use the page's Upload, Add photo or Attach button (or its file input) as ref.",
            ),
          ),
        FILE_CHOOSER_WAIT_MS,
      );
      unsubscribe = cdp.subscribe((method, params) => {
        if (method === "Page.fileChooserOpened") done(params);
      });
    });
    opened.catch(() => undefined);
    const pointResult = await cdp.send("Runtime.evaluate", {
      expression: `(() => {
        const node = document.querySelector(${selector});
        if (!(node instanceof HTMLElement)) throw new Error('Element reference is no longer available.');
        node.scrollIntoView({ block: 'center', inline: 'center' });
        const rect = node.getBoundingClientRect();
        return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
      })()`,
      returnByValue: true,
    });
    throwIfException(pointResult);
    const point = isRecord(pointResult.result) ? pointResult.result.value : null;
    if (!isInputPoint(point)) throw new Error("Element does not have a clickable position.");
    for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) {
      await cdp.send(
        "Input.dispatchMouseEvent",
        type === "mouseMoved"
          ? { type, x: point.x, y: point.y }
          : { type, x: point.x, y: point.y, button: "left", clickCount: 1 },
      );
    }
    const chooser = await opened;
    const backendNodeId = chooser.backendNodeId;
    if (typeof backendNodeId !== "number") {
      throw new Error(
        "The page opened a file picker Sahkarmi cannot fill. Ask the owner to take over.",
      );
    }
    const chosen = chooser.mode === "selectMultiple" ? files : files.slice(0, 1);
    await cdp.send("DOM.setFileInputFiles", { files: [...chosen], backendNodeId });
    return chosen.length;
  } finally {
    if (timer) clearTimeout(timer);
    unsubscribe();
    await cdp.send("Page.setInterceptFileChooserDialog", { enabled: false }).catch(() => undefined);
  }
}

function throwIfException(response: Record<string, unknown>): void {
  const details = response.exceptionDetails;
  if (!isRecord(details)) return;
  const exception = isRecord(details.exception) ? details.exception.description : undefined;
  throw new Error(
    String(exception ?? details.text ?? "Page script failed.").replace(/^Error: /, ""),
  );
}

/** What a page may use while the owner has taken over and is using it themself. */
const OWNER_PERMISSIONS: ReadonlySet<string> = new Set([
  "media",
  "mediaKeySystem",
  "notifications",
  "fullscreen",
  "pointerLock",
  "keyboardLock",
  "clipboard-read",
  "clipboard-sanitized-write",
  "display-capture",
  "speaker-selection",
  "geolocation",
  "idle-detection",
  "window-management",
]);

function webContentsOfFrame(frame: Electron.WebFrameMain): WebContents | null {
  try {
    return webContents.fromFrame(frame) ?? null;
  } catch {
    return null;
  }
}

/** The opposite of keepPageFocused: a plain page again, for the owner's own hands. */
function releasePageFocus(contents: WebContents): void {
  try {
    if (!contents.debugger.isAttached()) return;
    void contents.debugger
      .sendCommand("Emulation.setFocusEmulationEnabled", { enabled: false })
      .catch(() => undefined)
      .finally(() => {
        try {
          if (contents.debugger.isAttached()) contents.debugger.detach();
        } catch {
          // Already gone with the page.
        }
      });
  } catch {
    // DevTools is open on this page: nothing of ours to remove.
  }
}

/** The page world the teaching watcher runs in; page scripts cannot reach it. */
const TEACH_WORLD_ID = 4711;

/**
 * Runs an operation with the page's DevTools connection. A connection made here is closed
 * again afterwards; one that was already there (focus emulation) is left as it was.
 */
async function withDevToolsDebugger<T>(
  contents: WebContents,
  operation: () => Promise<T>,
): Promise<T> {
  const attachedHere = !contents.debugger.isAttached();
  if (attachedHere) contents.debugger.attach("1.3");
  try {
    return await operation();
  } finally {
    if (attachedHere && contents.debugger.isAttached()) contents.debugger.detach();
  }
}

/**
 * Lets a coworker's page behave as if it had keyboard focus for its whole life, without taking
 * the keyboard from the owner. Switching it on only for each action made the page lose and
 * regain focus between a click and the typing after it, which can end a spreadsheet cell edit.
 * The DevTools connection stays attached; the actions below reuse it.
 */
function keepPageFocused(contents: WebContents): void {
  try {
    if (!contents.debugger.isAttached()) contents.debugger.attach("1.3");
    void contents.debugger
      .sendCommand("Emulation.setFocusEmulationEnabled", { enabled: true })
      .catch(() => undefined);
  } catch {
    // DevTools is open on this page; actions turn focus emulation on themselves.
  }
}

/**
 * Runs keyboard input with the page treated as focused. The owner is usually typing in the chat,
 * not the page, and sites like Google Sheets ignore keys while their page has no focus.
 */
async function withFocusedPage(
  contents: WebContents,
  operation: (send: CdpSend) => Promise<void>,
): Promise<void> {
  await withDevToolsDebugger(contents, async () => {
    const send: CdpSend = (method, params) => contents.debugger.sendCommand(method, params);
    await send("Emulation.setFocusEmulationEnabled", { enabled: true });
    await operation(send);
  });
}

/**
 * Pastes into whatever has focus. Spreadsheets turn tab-separated lines into rows and columns.
 * The text goes to the page directly, never through the system clipboard: the owner's clipboard
 * is left alone, and the page needs no keyboard focus (the owner may be typing in the chat).
 * Without text, what the owner copied is pasted.
 */
async function pasteIntoFocus(contents: WebContents, text: string | undefined): Promise<void> {
  const pasted = (text ?? clipboard.readText()).slice(0, 500_000);
  if (!pasted) throw new Error("Nothing to paste: give the text to paste.");
  await withFocusedPage(contents, async (send) => {
    const outcome = await contents.executeJavaScript(pasteEventScript(pasted), true);
    // A plain field ignores a paste event it did not get from the keyboard: type the text in.
    if (outcome !== "handled") await send("Input.insertText", { text: pasted });
  });
}
