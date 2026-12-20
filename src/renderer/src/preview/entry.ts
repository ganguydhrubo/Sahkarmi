// Website preview of the real app screen. It runs in a browser with sample data: no AI, no files,
// nothing saved. The desktop app never loads this file.
import { installPreviewApi } from "./fake-api";

// The preview shares its address with the website, so it keeps its own storage in memory:
// each visit starts clean and the website's own saved settings are never touched.
const memory = new Map<string, string>();
const storage: Storage = {
  get length() {
    return memory.size;
  },
  clear: () => memory.clear(),
  getItem: (key) => memory.get(key) ?? null,
  key: (index) => [...memory.keys()][index] ?? null,
  removeItem: (key) => {
    memory.delete(key);
  },
  setItem: (key, value) => {
    memory.set(key, String(value));
  },
};
Object.defineProperty(window, "localStorage", { configurable: true, value: storage });

// ?seen=0.41: someone updating from 0.41, so Home shows What's new (owner's point 10 picture).
const seen = new URLSearchParams(location.search).get("seen");
if (seen) memory.set("sahkarmi_seen_release", seen);

// ?milestone=hundred-jobs: Home shows that milestone line (owner's point 2 picture).
const milestone = new URLSearchParams(location.search).get("milestone");
if (milestone) {
  memory.set(
    "sahkarmi.milestones",
    JSON.stringify({
      jobs: 100,
      since: "2026-12-11T09:00:00Z",
      shown: [milestone],
      pending: milestone,
    }),
  );
}

// Start timing for the pictures (?time=1): when the main area first paints Home's title, and
// the first frame with the frame drawn but the main area still empty (a blank flash).
if (new URLSearchParams(location.search).get("time") === "1") {
  const stamp = window as unknown as Record<string, number>;
  const look = () => {
    const now = performance.now();
    if (!stamp.frameAt && document.querySelector(".app-frame")) stamp.frameAt = now;
    if (!stamp.homeAt && document.querySelector("#home-title")) {
      stamp.homeAt = now;
      return;
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

const params = new URLSearchParams(location.search);
if (params.get("first") !== "1" || params.has("lang"))
  storage.setItem("sahkarmi:language", params.get("lang") ?? "en");
const theme = params.get("theme");
if (theme === "light" || theme === "dark") {
  storage.setItem("sahkarmi:theme", theme);
  document.documentElement.dataset.theme = theme;
}

installPreviewApi();
void import("../index");
