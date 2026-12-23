import { describe, expect, it } from "vitest";
import { allowedInPractice, practiceTool } from "./practice-run";

describe("a practice run", () => {
  it("may work on files, and may not reach anything outside", () => {
    const may = (category: string, action = "") =>
      allowedInPractice({ category: category as never, action });
    expect(may("file_create")).toBe(true);
    expect(may("shell", "python make.py stock.csv")).toBe(true);
    expect(may("shell", "curl -X POST example.com")).toBe(false);
    expect(may("shell", "git push")).toBe(false);
    for (const category of [
      "external_messages",
      "publication",
      "payments",
      "business_actions",
      "account_settings",
      "official_forms",
      "browser_navigation",
      "desktop_control",
      "file_delete",
    ]) {
      expect(may(category), category).toBe(false);
    }
  });

  it("uses only the plan and showing its own file", () => {
    const tool = (namespace: string, name: string, args: unknown = {}) =>
      practiceTool({ namespace, tool: name, arguments: args });
    expect(tool("sahkarmi", "update_plan")).toBe(true);
    expect(tool("sahkarmi", "send_message")).toBe(false);
    expect(tool("composio", "GMAIL_SEND_EMAIL")).toBe(false);
    expect(tool("sahkarmi_browser", "open", { show: true, url: "C:\\work\\page.html" })).toBe(true);
    expect(tool("sahkarmi_browser", "open", { show: true, url: "https://example.com" })).toBe(
      false,
    );
  });
});
