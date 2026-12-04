// Sahkarmi "My Chrome" relay: the part that turns the app's DevTools commands into Chrome
// extension calls. Coworkers only ever see and touch the tabs of the Sahkarmi window this relay
// opened (and pop-ups those tabs open); the owner's other windows and tabs are never listed,
// attached or changed. Kept free of globals so it can be tested with a fake `chrome`.

export const PROTOCOL_VERSION = "1.3";

export function targetIdOf(tabId) {
  return `tab-${tabId}`;
}

export function sessionIdOf(tabId) {
  return `session-${tabId}`;
}

export function tabIdOf(id) {
  const match = /^(?:tab|session)-(\d+)$/.exec(String(id ?? ""));
  return match ? Number(match[1]) : null;
}

/** Only ordinary web addresses may be opened by a coworker. */
export function safeUrl(url) {
  const text = typeof url === "string" ? url.trim() : "";
  if (!text || text === "about:blank") return "about:blank";
  return /^https?:\/\//i.test(text) ? text : "about:blank";
}

export function createRelay(chrome, send, storage) {
  /** Tabs this relay owns: tab id → { attached }. */
  const tabs = new Map();
  let windowId = null;
  let loaded = false;

  async function load() {
    if (loaded) return;
    loaded = true;
    const saved = (await storage.get(["windowId", "tabIds"])) ?? {};
    if (typeof saved.windowId === "number") {
      try {
        await chrome.windows.get(saved.windowId);
        windowId = saved.windowId;
      } catch {
        windowId = null;
      }
    }
    for (const id of Array.isArray(saved.tabIds) ? saved.tabIds : []) {
      try {
        await chrome.tabs.get(id);
        tabs.set(id, { attached: false });
      } catch {
        // closed since
      }
    }
  }

  function save() {
    return storage.set({ windowId, tabIds: [...tabs.keys()] });
  }

  function info(tab) {
    return {
      targetId: targetIdOf(tab.id),
      type: "page",
      title: tab.title ?? "",
      url: tab.url ?? tab.pendingUrl ?? "",
      attached: Boolean(tabs.get(tab.id)?.attached),
      ...(typeof tab.openerTabId === "number" && tabs.has(tab.openerTabId)
        ? { openerId: targetIdOf(tab.openerTabId) }
        : {}),
    };
  }

  function owned(tabId) {
    if (tabId === null || !tabs.has(tabId)) {
      throw new Error("This tab is not one of Sahkarmi's tabs.");
    }
    return tabId;
  }

  async function attach(tabId) {
    const entry = tabs.get(tabId);
    if (entry?.attached) return;
    try {
      await chrome.debugger.attach({ tabId }, PROTOCOL_VERSION);
    } catch (error) {
      if (!/already attached/i.test(String(error?.message ?? error))) throw error;
    }
    tabs.set(tabId, { attached: true });
  }

  async function detachAll() {
    for (const [tabId, entry] of tabs) {
      if (!entry.attached) continue;
      entry.attached = false;
      await chrome.debugger.detach({ tabId }).catch(() => undefined);
    }
  }

  async function openTab(url) {
    const target = safeUrl(url);
    if (windowId !== null) {
      try {
        const tab = await chrome.tabs.create({ windowId, url: target, active: false });
        return tab;
      } catch {
        windowId = null;
      }
    }
    const created = await chrome.windows.create({ url: target, focused: false, state: "normal" });
    windowId = created.id;
    return created.tabs?.[0] ?? (await chrome.tabs.query({ windowId }))[0];
  }

  async function browserCommand(method, params) {
    switch (method) {
      case "Browser.getVersion":
        return { product: "Chrome", protocolVersion: PROTOCOL_VERSION, userAgent: "" };
      case "Target.setDiscoverTargets":
      case "Browser.setDownloadBehavior":
        return {};
      case "Target.getTargets": {
        const list = [];
        for (const tabId of tabs.keys()) {
          try {
            list.push(info(await chrome.tabs.get(tabId)));
          } catch {
            tabs.delete(tabId);
          }
        }
        await save();
        return { targetInfos: list };
      }
      case "Target.getTargetInfo": {
        const tab = await chrome.tabs.get(owned(tabIdOf(params.targetId)));
        return { targetInfo: info(tab) };
      }
      case "Target.createTarget": {
        const tab = await openTab(params.url);
        tabs.set(tab.id, { attached: false });
        await save();
        return { targetId: targetIdOf(tab.id) };
      }
      case "Target.attachToTarget": {
        const tabId = owned(tabIdOf(params.targetId));
        await attach(tabId);
        return { sessionId: sessionIdOf(tabId) };
      }
      case "Target.closeTarget": {
        const tabId = owned(tabIdOf(params.targetId));
        await chrome.tabs.remove(tabId).catch(() => undefined);
        return { success: true };
      }
      case "Target.activateTarget": {
        const tabId = owned(tabIdOf(params.targetId));
        await chrome.tabs.update(tabId, { active: true });
        return {};
      }
      case "Browser.getWindowForTarget": {
        const tab = await chrome.tabs.get(owned(tabIdOf(params.targetId)));
        const win = await chrome.windows.get(tab.windowId);
        return {
          windowId: win.id,
          bounds: {
            left: win.left,
            top: win.top,
            width: win.width,
            height: win.height,
            windowState: win.state,
          },
        };
      }
      case "Browser.setWindowBounds": {
        // Only the Sahkarmi window is ever moved or resized, never one of the owner's.
        if (params.windowId !== windowId) throw new Error("Not the Sahkarmi window.");
        const bounds = params.bounds ?? {};
        const update = {};
        if (typeof bounds.windowState === "string") update.state = bounds.windowState;
        for (const key of ["left", "top", "width", "height"]) {
          if (typeof bounds[key] === "number") update[key] = bounds[key];
        }
        await chrome.windows.update(windowId, update);
        return {};
      }
      case "Browser.close":
        await detachAll();
        return {};
      default:
        throw new Error(`${method} is not available in My Chrome.`);
    }
  }

  async function handleCommand(message) {
    await load();
    const { id, method, params = {}, sessionId } = message;
    try {
      let result;
      if (sessionId) {
        const tabId = owned(tabIdOf(sessionId));
        // The owner may have pressed Cancel on Chrome's "debugging" bar: attach again.
        await attach(tabId);
        result = (await chrome.debugger.sendCommand({ tabId }, method, params)) ?? {};
      } else {
        result = await browserCommand(method, params);
      }
      send({ type: "result", id, result });
    } catch (error) {
      send({ type: "result", id, error: String(error?.message ?? error) });
    }
  }

  function onDebuggerEvent(source, method, params) {
    if (typeof source.tabId !== "number" || !tabs.has(source.tabId) || source.sessionId) return;
    send({ type: "event", method, params: params ?? {}, sessionId: sessionIdOf(source.tabId) });
  }

  function onDebuggerDetach(source) {
    const entry = typeof source.tabId === "number" ? tabs.get(source.tabId) : null;
    if (entry) entry.attached = false;
  }

  async function onTabCreated(tab) {
    await load();
    const fromOurs = typeof tab.openerTabId === "number" && tabs.has(tab.openerTabId);
    if (!fromOurs && tab.windowId !== windowId) return;
    if (tabs.has(tab.id)) return;
    tabs.set(tab.id, { attached: false });
    await save();
    send({ type: "event", method: "Target.targetCreated", params: { targetInfo: info(tab) } });
  }

  function onTabUpdated(tabId, _change, tab) {
    if (!tabs.has(tabId)) return;
    send({ type: "event", method: "Target.targetInfoChanged", params: { targetInfo: info(tab) } });
  }

  async function onTabRemoved(tabId) {
    if (!tabs.has(tabId)) return;
    tabs.delete(tabId);
    await save();
    send({
      type: "event",
      method: "Target.targetDestroyed",
      params: { targetId: targetIdOf(tabId) },
    });
  }

  async function onWindowRemoved(id) {
    if (id !== windowId) return;
    windowId = null;
    await save();
  }

  return {
    handleCommand,
    detachAll,
    onDebuggerEvent,
    onDebuggerDetach,
    onTabCreated,
    onTabUpdated,
    onTabRemoved,
    onWindowRemoved,
    /** For tests. */
    ownedTabIds: () => [...tabs.keys()],
  };
}
