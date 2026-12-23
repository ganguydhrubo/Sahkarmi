// @vitest-environment node
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dashboardGuide, parseDashboard, wantsDashboard } from "../shared/dashboard";
import { DASHBOARD_LANGUAGES, dashboardPage, scaleSteps } from "./dashboard-page";
import { brokenFiles } from "./result-check";

const file = (more: object = {}) =>
  JSON.stringify({
    title: "Sales <week>",
    sources: ["orders.xlsx"],
    numbers: [{ label: "Orders", value: "128", note: "12 more" }],
    parts: [
      {
        kind: "bars",
        title: "By product",
        unit: " kg",
        labels: ["A", "B"],
        series: [{ name: "Sold", values: [10, -5] }],
      },
      {
        kind: "line",
        title: "By day",
        labels: ["Mon", "Tue", "Wed", "Thu"],
        series: [{ name: "Orders", values: [4, null, 9, 12] }],
      },
      { kind: "table", title: "Late", columns: ["Order", "Days"], rows: [["A-1", 3], ["A-2"]] },
      { kind: "text", title: "Note", text: "<script>alert(1)</script><img src=https://x.example>" },
    ],
    ...more,
  });
const updatedAt = new Date(2026, 11, 23, 14, 5);

describe("a dashboard page (C4)", () => {
  it("shows the numbers, when it was updated and from which file", () => {
    const page = dashboardPage(parseDashboard(file()), { updatedAt });
    expect(page).toContain("Sales &lt;week&gt;");
    expect(page).toContain("orders.xlsx");
    expect(page).toContain("Dec 23, 2026");
    expect(page).toContain("10 kg");
    expect(page).toContain("-5 kg");
    expect(page).toContain("<td><bdi>A-1</bdi></td><td><bdi>3</bdi></td>");
  });

  it("holds no script and no address, whatever the file says", () => {
    const page = dashboardPage(parseDashboard(file()), { updatedAt });
    expect(page).not.toMatch(
      /<(?:script|img|iframe|link|object|a)\b|<[^>]*(?:\son\w+=|src=|href=)|url\(/i,
    );
  });

  it("leaves a gap where a value is missing", () => {
    const page = dashboardPage(parseDashboard(file()), { updatedAt });
    const path = /<path d="([^"]+)"/.exec(page)?.[1] ?? "";
    expect(path.match(/M/g)).toHaveLength(2);
    expect(page).toContain("<td><bdi>Tue</bdi></td><td><bdi>–</bdi></td>");
  });

  it("refuses a file with a wrong number instead of guessing one", () => {
    const chart = (series: unknown) =>
      file({ parts: [{ kind: "bars", labels: ["A", "B"], series }] });
    expect(() => parseDashboard(chart([{ values: ["12", 3] }]))).toThrow("not a number");
    expect(() => parseDashboard(chart([{ values: [12] }]))).toThrow("2 labels but 1 values");
    expect(() => parseDashboard(chart([]))).toThrow("without values");
    expect(() => parseDashboard("{")).toThrow("not valid JSON");
    expect(() => parseDashboard(file({ parts: [], numbers: [] }))).toThrow("empty");
    expect(() => parseDashboard(file({ title: "" }))).toThrow("no title");
  });

  it("has its own words in 17 languages, right to left where needed", () => {
    expect(DASHBOARD_LANGUAGES).toHaveLength(17);
    for (const language of DASHBOARD_LANGUAGES) {
      const page = dashboardPage(parseDashboard(file()), { updatedAt, language });
      expect(page).toContain(`lang="${language}"`);
      expect(page.includes('dir="rtl"')).toBe(language === "ar" || language === "he");
    }
  });

  it("uses clean steps and always starts at zero", () => {
    expect(scaleSteps(3, 12)).toEqual([0, 5, 10, 15]);
    expect(scaleSteps(-4, 9)).toEqual([-5, 0, 5, 10]);
    expect(scaleSteps(0, 0)).toEqual([0, 0.5, 1]);
  });

  it("knows when a task is about a dashboard, and its guide shows a file that works", () => {
    for (const text of [
      "Make a dashboard of my sales",
      "বিক্রির ড্যাশবোর্ড বানাও",
      "बिक्री का डैशबोर्ड बनाओ",
      "haz un tablero de ventas",
      "売上のダッシュボードを作って",
      "Update Sales.dashboard",
    ]) {
      expect(wantsDashboard(text), text).toBe(true);
    }
    expect(wantsDashboard("Write a mail to the supplier")).toBe(false);
    const example = /The file is JSON: (\{.*\})/.exec(dashboardGuide())?.[1] ?? "";
    expect(parseDashboard(example).parts).toHaveLength(4);
  });

  it("a dashboard file that cannot be drawn counts as broken, so its coworker repairs it", async () => {
    const folder = await mkdtemp(join(tmpdir(), "dash-"));
    const good = join(folder, "Good.dashboard");
    const bad = join(folder, "Bad.dashboard");
    await writeFile(good, file());
    await writeFile(bad, "<html>");
    expect(await brokenFiles([good, bad])).toEqual(["Bad.dashboard"]);
    await rm(folder, { recursive: true, force: true });
  });
});
