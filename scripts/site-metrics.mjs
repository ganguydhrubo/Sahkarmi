// Shared Chrome measurement for a first view. Network totals include unfinished transfers.
import { pause } from "./site-browser.mjs";
export async function meter(open) {
  const network = new Map();
  const tab = await open(({ method, params: p }) => {
    const id = p.requestId;
    if (method === "Network.requestWillBeSent" && /^https?:/.test(p.request.url)) {
      if (p.redirectResponse)
        network.set(id + "-redirect-" + network.size, {
          size: p.redirectResponse.encodedDataLength,
        });
      network.set(id, { url: p.request.url, type: p.type, size: 0 });
    }
    const entry = network.get(id);
    if (!entry) return;
    if (method === "Network.responseReceived") {
      entry.size = p.response.encodedDataLength;
      entry.status = p.response.status;
      entry.type = p.type;
    }
    if (method === "Network.dataReceived") entry.size += p.encodedDataLength;
    if (method === "Network.loadingFinished") entry.size = p.encodedDataLength;
  });
  await tab.slow();
  const { send, visit, js } = tab;
  await send("Page.addScriptToEvaluateOnNewDocument", {
    source:
      "(" +
      (() => {
        // biome-ignore lint/suspicious/noAssignInExpressions: one shared record, named and stored in one step
        const m = (window.viewMetrics = { cls: 0, shifts: [], events: [] });
        for (const type of ["largest-contentful-paint", "layout-shift", "event"]) {
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
              if (type === "largest-contentful-paint") {
                m.lcp = Math.round(e.startTime);
                m.largest = e.element?.localName + "." + e.element?.className;
              } else if (type === "layout-shift" && !e.hadRecentInput) {
                m.cls += e.value;
                m.shifts.push([
                  e.startTime,
                  e.value,
                  e.sources.map((x) => x.node?.localName + "." + x.node?.className),
                ]);
              } else if (e.interactionId) m.events.push(e.duration);
            }
          }).observe({ type, buffered: true, durationThreshold: 16 });
        }
      }) +
      ")()",
  });
  async function start(url) {
    await visit("about:blank", false);
    await pause(180);
    network.clear();
    await visit(url, false);
  }
  async function read() {
    const v = await js(
      '({...window.viewMetrics,elapsed:Math.round(performance.now()),fcp:performance.getEntriesByName("first-contentful-paint")[0]?.startTime,html:performance.getEntriesByType("navigation")[0]?.encodedBodySize})',
    );
    const entries = [...network.values()];
    return {
      ...v,
      status: entries.find((e) => e.type === "Document")?.status,
      requests: entries.length,
      bytes: entries.reduce((n, e) => n + e.size, 0),
      scripts: entries.filter((e) => e.type === "Script").reduce((n, e) => n + e.size, 0),
    };
  }
  return { ...tab, start, read, network };
}
