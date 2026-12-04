// The built-in browser of the website preview. In the desktop app a real web page is drawn over
// the browser panel; here a sample page is drawn in the same place, so the panel opens and its
// tabs, address bar and buttons can be tried. No real web page is loaded.
import type { AgentEvent, BrowserTab, BrowserTakeoverState } from "../../../shared/ipc";

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

const SAMPLE_URL = "https://www.sharma-traders.example/price-list";

function pageHtml(tab: BrowserTab): string {
  let host = tab.url;
  try {
    host = new URL(tab.url).host;
  } catch {
    /* keep what was typed */
  }
  const sample = tab.url === SAMPLE_URL;
  const rows = [
    ["Basmati rice, 25 kg", "₹2,150", "₹2,240", "+4%"],
    ["Toor dal, 30 kg", "₹3,480", "₹3,480", "same"],
    ["Sunflower oil, 15 L", "₹1,920", "₹2,050", "+7%"],
    ["Sugar, 50 kg", "₹2,060", "₹2,010", "-2%"],
    ["Wheat flour, 50 kg", "₹1,640", "₹1,690", "+3%"],
  ]
    .map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`)
    .join("");
  return sample
    ? `<header><b>Sharma Traders</b><span>Wholesale price list · November</span></header>
       <main><h1>Price list</h1>
       <p class="mark">Your coworker is reading this page</p>
       <table><thead><tr><th>Item</th><th>October</th><th>November</th><th>Change</th></tr></thead><tbody>${rows}</tbody></table>
       <p class="note">Sample page for the website preview. In the real app this is the live website, and your coworker can read, click and fill it while you watch.</p></main>`
    : `<header><b>${host.replace(/[<>&]/g, "")}</b><span>Preview page</span></header>
       <main><h1>The page would open here</h1>
       <p class="note">This is the website preview, so real websites are not loaded. In the Sahkarmi app this panel is a full browser: your coworker opens the page, reads it, clicks and types, and you can take over at any time.</p></main>`;
}

const STYLE = `
:host{all:initial}
.page{position:fixed;z-index:40;overflow:auto;background:#fff;color:#1c2030;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
header{display:flex;align-items:baseline;gap:12px;padding:14px 22px;background:#1e2a5a;color:#fff}
header b{font-size:18px}header span{opacity:.8;font-size:13px}
main{padding:20px 22px;max-width:760px}
h1{font-size:24px;margin:0 0 12px}
table{border-collapse:collapse;width:100%;margin:14px 0}
th,td{text-align:left;padding:9px 10px;border-bottom:1px solid #e3e5ee;font-size:14px}
th{background:#f4f5fa}
.mark{display:inline-block;margin:0;padding:5px 12px;border-radius:999px;background:#fff1e4;color:#a84e14;font-weight:600;font-size:13px}
.note{color:#5a6078;font-size:14px}
`;

export function createFakeBrowser(emit: (event: AgentEvent) => void): Record<string, unknown> {
  let tabs: BrowserTab[] = [
    {
      id: "tab-sample",
      title: "Price list · Sharma Traders",
      url: SAMPLE_URL,
      loading: false,
      ownerThreadId: null,
      ownerBotId: null,
      canGoBack: false,
      canGoForward: false,
    },
  ];
  let activeTabId: string | null = "tab-sample";
  let takeover: BrowserTakeoverState = { humanInControl: false, requests: [] };
  let host: HTMLElement | null = null;
  let page: HTMLElement | null = null;
  let counter = 0;

  const changed = () => emit({ type: "browser-changed", tabs: structuredClone(tabs), activeTabId });

  const draw = (visible: boolean, bounds?: Bounds) => {
    if (!host) {
      host = document.createElement("div");
      const root = host.attachShadow({ mode: "open" });
      const style = document.createElement("style");
      style.textContent = STYLE;
      page = document.createElement("div");
      page.className = "page";
      root.append(style, page);
      document.body.append(host);
    }
    if (!page) return;
    const tab = tabs.find((item) => item.id === activeTabId);
    if (!visible || !tab || !bounds || bounds.width < 40 || bounds.height < 40) {
      page.style.display = "none";
      return;
    }
    page.style.display = "block";
    page.style.left = `${bounds.x}px`;
    page.style.top = `${bounds.y}px`;
    page.style.width = `${bounds.width}px`;
    page.style.height = `${bounds.height}px`;
    if (page.dataset.tab !== `${tab.id}:${tab.url}`) {
      page.dataset.tab = `${tab.id}:${tab.url}`;
      page.innerHTML = pageHtml(tab);
    }
  };

  let lastBounds: Bounds | undefined;
  let lastVisible = false;
  const redraw = () => draw(lastVisible, lastBounds);

  return {
    open: async (input: { url: string; tabId?: string | null; ownerBotId?: string | null }) => {
      const typed = (input?.url ?? "").trim() || SAMPLE_URL;
      const url = /^https?:\/\//.test(typed) ? typed : `https://${typed}`;
      let title = url;
      try {
        title = new URL(url).host;
      } catch {
        /* keep the address */
      }
      const existing = tabs.find((item) => item.id === input?.tabId);
      const tab: BrowserTab = existing
        ? { ...existing, url, title }
        : {
            id: `tab-${++counter}`,
            title,
            url,
            loading: false,
            ownerThreadId: null,
            ownerBotId: null,
            canGoBack: false,
            canGoForward: false,
          };
      tabs = existing ? tabs.map((item) => (item.id === tab.id ? tab : item)) : [...tabs, tab];
      activeTabId = tab.id;
      changed();
      redraw();
      return structuredClone(tab);
    },
    activate: async (tabId: string) => {
      activeTabId = tabId;
      changed();
      redraw();
    },
    navigate: async () => undefined,
    close: async (tabId: string) => {
      tabs = tabs.filter((item) => item.id !== tabId);
      if (activeTabId === tabId) activeTabId = tabs.at(-1)?.id ?? null;
      changed();
      redraw();
    },
    listTabs: async () => structuredClone(tabs),
    getControlState: async () => ({ sessions: [] }),
    setVisible: async (input: { visible: boolean; bounds?: Bounds }) => {
      lastVisible = Boolean(input?.visible);
      if (input?.bounds) lastBounds = input.bounds;
      redraw();
    },
    getTakeover: async () => structuredClone(takeover),
    takeOver: async () => {
      takeover = { humanInControl: true, requests: [] };
      emit({ type: "browser-takeover-changed", state: structuredClone(takeover) });
      return structuredClone(takeover);
    },
    handBack: async () => {
      takeover = { humanInControl: false, requests: [] };
      emit({ type: "browser-takeover-changed", state: structuredClone(takeover) });
      return structuredClone(takeover);
    },
    declineTakeover: async () => structuredClone(takeover),
    teachStart: async () => false,
    teachStop: async () => [],
    teachCount: async () => null,
    preview: async () => null,
    listSecureInputs: async () => [],
    submitSecureInput: async () => [],
    dismissSecureInput: async () => [],
    takeOverSecureInput: async () => [],
  };
}
