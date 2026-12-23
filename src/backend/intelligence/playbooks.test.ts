// @vitest-environment node

import { describe, expect, it } from "vitest";
import type { ToolCallSummary } from "../../shared/ipc";
import { findPlaybook, PLAYBOOK_CHARS, type Playbook, playbookLines, stepsOf } from "./playbooks";
import { likeness, pictureOf, SAME_KIND } from "./task-likeness";

const TASK = "Make the daily sales report and update the sheet";
const NOW = Date.UTC(2026, 11, 1);

const book = (over: Partial<Playbook> = {}): Playbook => ({
  id: "p1",
  title: TASK,
  picture: pictureOf(TASK),
  steps: ["Open page: shop.example.com/sales", "Edit file: sales.xlsx"],
  traps: [],
  took: 9,
  minutes: 10,
  uses: 0,
  fails: 0,
  updatedAt: NOW,
  lastUsedAt: null,
  ...over,
});

describe("likeness of tasks", () => {
  it.each([
    ["other words", "Please sync the spreadsheet with today's report of what we sold, daily"],
    ["Hindi", "रोज की बिक्री की रिपोर्ट बनाओ और शीट अपडेट करो"],
    ["Bengali", "প্রতিদিনের বিক্রির রিপোর্ট বানাও আর শিট আপডেট করো"],
    ["Arabic", "أعد تقرير مبيعات يومي وتحديث جدول"],
    [
      "German",
      "Erstelle den täglichen Verkaufsbericht: Bericht zum Verkauf, Tabelle aktualisieren",
    ],
    ["Spanish", "Haz el informe diario de ventas y actualiza la hoja"],
    ["French", "Fais le rapport quotidien des ventes et actualise la feuille, mets à jour"],
    ["Hebrew", "הכן דוח מכירות יומי ועדכן גיליון"],
    ["Italian", "Fai la relazione giornaliera delle vendite e aggiorna il foglio"],
    ["Japanese", "毎日の売上レポートを作ってシートを更新して"],
    ["Korean", "매일 매출 보고서를 만들고 시트를 업데이트해"],
    ["Dutch", "Maak dagelijks het verslag van de verkoop en werk bij in de spreadsheet"],
    ["Polish", "Przygotuj codzienny raport: sprzedaż, i zaktualizuj arkusz"],
    ["Portuguese", "Faça o relatório diário de vendas e atualize a planilha"],
    ["Russian", "Сделай ежедневный отчёт о продажах и обнови таблицу"],
    ["Turkish", "Günlük satış raporunu hazırla ve tabloyu güncelle"],
    ["Chinese", "制作每日销售报告并更新表格"],
  ])("finds the same playbook in %s", (_name, text) => {
    expect(findPlaybook([book()], text, NOW)?.id).toBe("p1");
  });

  it("does not take another task for the same", () => {
    for (const text of [
      "Make the monthly purchase report",
      "Send the sales team an email",
      "ok",
      "Translate this letter to French",
    ]) {
      expect(findPlaybook([book()], text, NOW)).toBeNull();
    }
    const alpha = pictureOf("Send the price list to Alphaco by email");
    expect(likeness(alpha, pictureOf("Send the price list to Alphaco by mail"))).toBe(1);
    expect(likeness(alpha, pictureOf("Email the customer price list to Betaco"))).toBeLessThan(
      SAME_KIND,
    );
  });
});

describe("playbooks", () => {
  const tool = (over: Partial<ToolCallSummary>): ToolCallSummary => ({
    name: "Open page",
    kind: "browser",
    status: "completed",
    input: null,
    output: null,
    ...over,
  });

  it("keeps the way, never what was typed, a key or a code", () => {
    const steps = stepsOf([
      tool({ input: '{"url":"https://shop.example.com/login?session=abc#x"}' }),
      tool({ name: "Use page", input: '{"text":"made-up-password"}' }),
      tool({ name: "Run command", kind: "command", input: "tool --otp 482913 password=hunter22" }),
      tool({ name: "Open page", status: "failed", input: '{"url":"https://bad.example.com"}' }),
    ]);
    expect(steps[0]).toBe("Open page: shop.example.com/login");
    expect(steps[1]).toBe("Use page");
    expect(steps).toHaveLength(3);
    expect(steps.join(" ")).not.toMatch(/session|made-up|482913|hunter22|bad\.example/);
  });

  it("adds at most 600 characters to a task", () => {
    const long = book({ steps: Array.from({ length: 12 }, (_, i) => `${i} ${"x".repeat(100)}`) });
    expect(playbookLines(long).join("\n").length).toBeLessThanOrEqual(PLAYBOOK_CHARS);
  });
});
