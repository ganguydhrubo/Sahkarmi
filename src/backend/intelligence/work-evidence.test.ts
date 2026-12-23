// @vitest-environment node

import { describe, expect, it } from "vitest";
import type { ToolCallSummary } from "../../shared/ipc";
import { categoryFromTools, evidenceFromTools, factsIn, openErrors } from "./work-evidence";

const tool = (
  kind: ToolCallSummary["kind"],
  status: ToolCallSummary["status"] = "completed",
  more: Partial<ToolCallSummary> = {},
): ToolCallSummary => ({ name: kind, kind, status, input: null, output: null, ...more });
const proof = (tools: ToolCallSummary[], reply = "Done.", request = "") =>
  evidenceFromTools(tools, reply, request, "2026-01-01T00:00:00Z").map((item) => item.passed);

describe("evidence from the tools of a turn (C0c point 6)", () => {
  it("counts a saved file, an app's confirmation and the last test run", () => {
    expect(proof([tool("file", "completed", { name: "Edit file", input: "a.md" })])).toEqual([
      true,
    ]);
    expect(proof([tool("tool", "completed", { name: "sheets · append_rows" })])).toEqual([true]);
    expect(proof([tool("tool", "completed", { name: "calendar · createEvent" })])).toEqual([true]);
    const run = (output: string) => tool("command", "completed", { output });
    expect(proof([run("Tests  2 failed | 3 passed (5)"), run("Tests  5 passed (5)")])).toEqual([
      true,
    ]);
    expect(proof([run("Tests  2 failed | 3 passed (5)")])).toEqual([false]);
  });

  it("proves nothing by reading a file, a failed step or the coworker's own words", () => {
    expect(proof([tool("file", "completed", { name: "files · read" })])).toEqual([]);
    expect(proof([tool("tool", "failed", { name: "sheets · append_rows" })])).toEqual([]);
    expect(proof([tool("tool", "completed", { name: "team · address_book" })])).toEqual([]);
    expect(proof([tool("tool", "completed", { name: "blog · get_post" })])).toEqual([]);
    expect(proof([], "I sent 4,500 letters.")).toEqual([]);
  });

  it("finds the answer's figures on the page that was read", () => {
    const page = tool("browser", "completed", { output: "Total sales: 12,450. Orders: 318" });
    expect(proof([page], "Sales were 12450 from 318 orders.")).toEqual([true]);
    expect(proof([page], "Sales were 99999.")).toEqual([]);
    // A figure from the request itself proves nothing.
    expect(proof([page], "Order 318 is there.", "Look for order 318")).toEqual([]);
  });

  it("reads figures and quoted names, not small numbers", () => {
    expect(factsIn('It is "Asha Traders", 2 of 45, ₹1,20,000')).toEqual(["120000", "asha traders"]);
  });

  it("forgets an error the coworker got past", () => {
    expect(openErrors([tool("browser", "failed"), tool("browser")])).toBe(0);
    expect(openErrors([tool("browser"), tool("browser", "failed")])).toBe(1);
    expect(openErrors([tool("command", "failed"), tool("browser")])).toBe(1);
  });

  it("takes the kind of work from the tools when they are clear", () => {
    const browser = [tool("browser"), tool("browser"), tool("command")];
    expect(categoryFromTools(browser, "code")).toBe("browser");
    expect(categoryFromTools([tool("web"), tool("web")], "general")).toBe("research");
    const code = [
      tool("file", "completed", { input: "a.ts" }),
      tool("command", "completed", { input: "tsc b.ts" }),
    ];
    expect(categoryFromTools(code, "general")).toBe("code");
    expect(categoryFromTools(code, "testing")).toBeNull();
    expect(categoryFromTools([tool("browser")], "general")).toBeNull();
    expect(
      categoryFromTools([tool("browser"), tool("browser"), tool("web"), tool("web")], "general"),
    ).toBeNull();
  });
});
