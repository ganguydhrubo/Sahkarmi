import type { DeskGroup } from "./desk";

/** "Save the PDF I have open": one desk action, so no tool list changes. */
export function browserPageDesk(parts: {
  /** This coworker's own open tabs; the newest last. */
  tabsOf: (botId: string) => Array<{ id: string }>;
  save: (tabId: string) => Promise<{ path: string; bytes: number }>;
}): DeskGroup {
  return {
    help: [
      'save_page {"tabId": "..."}: saves the PDF, picture or other file that is open in your browser tab into your Downloads folder, and tells the path. It asks the address of the page once more, so look at the saved file when the page came from a form or a one-time link. Use it when the page shows the file itself and has no download button.',
    ],
    actions: {
      save_page: async (call, input) => {
        const own = parts.tabsOf(call.botId);
        const wanted = typeof input.tabId === "string" ? input.tabId.trim() : "";
        const tabId = wanted || (own.length === 1 ? own[0]?.id : "");
        if (!tabId) throw new Error('Name the tab in "tabId"; list_tabs shows your tabs.');
        if (!own.some((tab) => tab.id === tabId)) throw new Error("That is not a tab of yours.");
        const saved = await parts.save(tabId);
        return `Saved: ${saved.path} (${saved.bytes} bytes).`;
      },
    },
    about: (task) => /\bpdf\b|\bdownload/i.test(task),
  };
}
