import { describe, expect, it, vi } from "vitest";
import { browserPageDesk } from "./browser-page-desk";
import { Desk } from "./desk";

describe("saving the file a tab shows", () => {
  const call = { botId: "maya", workspaceId: "w", turnId: null };
  const make = (tabs: string[]) => {
    const save = vi.fn(async (tabId: string) => ({ path: `C:/files/${tabId}.pdf`, bytes: 12 }));
    const desk = new Desk();
    desk.add(browserPageDesk({ tabsOf: () => tabs.map((id) => ({ id })), save }));
    return { desk, save };
  };

  it("saves the only tab, or the one named", async () => {
    const one = make(["tab-1"]);
    expect((await one.desk.call(call, "save_page", "{}")).text).toContain("C:/files/tab-1.pdf");
    const two = make(["tab-1", "tab-2"]);
    await expect(two.desk.call(call, "save_page", "{}")).rejects.toThrow("Name the tab");
    await two.desk.call(call, "save_page", { tabId: "tab-2" });
    expect(two.save).toHaveBeenCalledWith("tab-2");
  });

  it("never touches a tab that is not the coworker's own", async () => {
    const { desk, save } = make(["tab-1"]);
    await expect(desk.call(call, "save_page", { tabId: "tab-9" })).rejects.toThrow("not a tab");
    expect(save).not.toHaveBeenCalled();
  });
});
