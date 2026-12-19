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
