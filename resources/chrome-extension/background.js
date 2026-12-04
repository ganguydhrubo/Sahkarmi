// Sahkarmi "My Chrome" extension: keeps one connection to the Sahkarmi app on this computer
// (127.0.0.1 only) and relays its commands for the Sahkarmi window's tabs. See relay.js.
import { createRelay } from "./relay.js";

const PORTS = [47615, 47616, 47617, 47618, 47619];
const VERSION = chrome.runtime.getManifest().version;

let socket = null;
let linked = false;
let connecting = false;
let lastProblem = "";

const relay = createRelay(chrome, (message) => sendToApp(message), chrome.storage.session);

function sendToApp(message) {
  if (socket?.readyState === WebSocket.OPEN && linked) socket.send(JSON.stringify(message));
}

async function setState(state) {
  await chrome.storage.session.set({ state, problem: lastProblem });
  await chrome.action.setBadgeText({ text: state === "linked" ? "" : "!" });
  await chrome.action.setBadgeBackgroundColor({
    color: state === "linked" ? "#16A34A" : "#E8772E",
  });
}

function tryPort(port, code) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    let ws;
    try {
      ws = new WebSocket(`ws://127.0.0.1:${port}/`);
    } catch {
      finish(null);
      return;
    }
    const timer = setTimeout(() => {
      ws.close();
      finish(null);
    }, 3000);
    ws.onopen = () => ws.send(JSON.stringify({ type: "hello", code, version: VERSION }));
    ws.onmessage = (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!settled) {
        clearTimeout(timer);
        if (message.type === "welcome") finish(ws);
        else {
          lastProblem = "code";
          ws.close();
          finish(null);
        }
        return;
      }
      if (message.type === "cdp") void relay.handleCommand(message);
      else if (message.type === "detachAll") void relay.detachAll();
    };
    ws.onerror = () => {
      clearTimeout(timer);
      finish(null);
    };
    ws.onclose = () => {
      clearTimeout(timer);
      finish(null);
      if (ws === socket) {
        socket = null;
        linked = false;
        void relay.detachAll();
        void setState("waiting");
      }
    };
  });
}

async function connect() {
  if (connecting || (socket && socket.readyState === WebSocket.OPEN)) return;
  const { code } = await chrome.storage.local.get("code");
  if (!code) {
    lastProblem = "no-code";
    await setState("waiting");
    return;
  }
  connecting = true;
  lastProblem = "app";
  try {
    for (const port of PORTS) {
      const ws = await tryPort(port, code);
      if (ws) {
        socket = ws;
        linked = true;
        lastProblem = "";
        await setState("linked");
        return;
      }
    }
    await setState("waiting");
  } finally {
    connecting = false;
  }
}

chrome.debugger.onEvent.addListener((source, method, params) =>
  relay.onDebuggerEvent(source, method, params),
);
chrome.debugger.onDetach.addListener((source) => relay.onDebuggerDetach(source));
chrome.tabs.onCreated.addListener((tab) => void relay.onTabCreated(tab));
chrome.tabs.onUpdated.addListener((tabId, change, tab) => relay.onTabUpdated(tabId, change, tab));
chrome.tabs.onRemoved.addListener((tabId) => void relay.onTabRemoved(tabId));
chrome.windows.onRemoved.addListener((windowId) => void relay.onWindowRemoved(windowId));

// Try again every half minute while the app is closed; this also wakes the extension.
chrome.alarms.create("sahkarmi-connect", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "sahkarmi-connect") void connect();
});
chrome.runtime.onStartup.addListener(() => void connect());
chrome.runtime.onInstalled.addListener(() => void connect());
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.code) {
    socket?.close();
    void connect();
  }
});
chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (message?.type === "connect-now") {
    void connect().then(() => reply({ ok: true }));
    return true;
  }
  return false;
});

void connect();
