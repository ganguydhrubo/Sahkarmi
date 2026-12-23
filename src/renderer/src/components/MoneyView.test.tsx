import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FileProposal } from "../../../shared/business";
import type { Finding, LeakReport } from "../../../shared/leaks";
import MoneyView from "./MoneyView";
import { amountText } from "./money-format";
import { MONEY_KEYS, MONEY_WORDS } from "./money-words";

describe("the money page's words", () => {
  it("has every word with its places in 17 languages", () => {
    const parts = (lists: readonly string[]) => lists.flatMap((list) => list.split("|"));
    const places = (word: string) => (word.match(/\{\w+\}/g) ?? []).sort().join();
    const english = parts(MONEY_WORDS.en);
    expect(english).toHaveLength(MONEY_KEYS.length);
    expect(Object.keys(MONEY_WORDS)).toHaveLength(17);
    for (const [code, lists] of Object.entries(MONEY_WORDS)) {
      expect([code, lists.map((list) => list.split("|").length)]).toEqual([
        code,
        MONEY_WORDS.en.map((list) => list.split("|").length),
      ]);
      expect([code, parts(lists).map(places)]).toEqual([code, english.map(places)]);
    }
  });
});

const before = window.sahkarmi;
afterEach(() => {
  window.sahkarmi = before;
});

const finding: Finding = {
  id: "f1",
  check: "price-above",
  also: ["contract"],
  side: "purchase",
  partyId: "p",
  party: "Adler Stahl",
  item: "Profil",
  documents: ["R-1", "B-1"],
  figure: "money",
  expected: "18",
  found: "20",
  currency: "EUR",
  difference: "200",
  credited: "50",
  recovered: "0",
  open: "150",
  sum: [
    { document: null, text: "100 × (20 − 18) = 200" },
    { document: "CN-1", text: "200 − 50 = 150" },
  ],
  sure: "sure",
  places: [{ file: "C:\\made-up\\bills.xlsx", sheet: "May", row: 14, column: "D", page: null }],
  date: "2026-10-05",
  sample: false,
  state: "possible",
};
const report = (extra: Partial<Finding> = {}): LeakReport => ({
  findings: [{ ...finding, ...extra }],
  missing: [{ check: "rebate", needs: [{ kind: "agreement", side: "purchase" }] }],
  totals: [{ currency: "EUR", open: "150", recovered: "50" }],
});
const source = {
  id: "s",
  file: "C:\\made-up\\bills.xlsx",
  hash: "h",
  addedAt: "",
  sample: false,
  skipped: 0,
  tables: [{ name: "May", kind: "invoice", side: "purchase", rows: 1 }],
};
const show = (extra: object, onAsk = vi.fn(async () => true)) => {
  const records = {
    sources: vi.fn(async () => [source]),
    same: vi.fn(async () => []),
    leaks: vi.fn(async () => report()),
    leakSettings: vi.fn(async () => ({ pricePercent: "0.5", coins: "1" })),
    settleFinding: vi.fn(async (input: { state: Finding["state"] }) =>
      report({ state: input.state }),
    ),
    open: vi.fn(async () => undefined),
    ...extra,
  };
  window.sahkarmi = { ...before, business: { records } } as unknown as typeof window.sahkarmi;
  render(() => <MoneyView workspaceId="w1" onAsk={onAsk} />);
  return { records, onAsk };
};

describe("the money page", () => {
  it("writes amounts whole, also above what a JavaScript number holds", () => {
    expect(amountText("12345678901234567.89", "EUR")).toBe("€12,345,678,901,234,567.89");
    expect(amountText("200", "EUR")).toBe("€200");
    expect(amountText("0.5", "USD")).toBe("$0.50");
  });

  it("shows a finding with its sum and place, opens the file, and keeps the owner's word", async () => {
    const { records, onAsk } = show({});
    expect((await screen.findAllByText("€150")).length).toBe(2);
    expect(screen.getByText("100 × (20 − 18) = 200")).toBeInTheDocument();
    expect(screen.getByText("Credit note CN-1:")).toBeInTheDocument();
    expect(screen.getByText("Ask Adler Stahl for a credit note.")).toBeInTheDocument();
    await fireEvent.click(screen.getByText("bills.xlsx · May · D14"));
    expect(records.open).toHaveBeenCalledWith({ workspaceId: "w1", file: source.file });
    await fireEvent.click(screen.getByRole("button", { name: "Prepare a letter", hidden: true }));
    await vi.waitFor(() =>
      expect(records.settleFinding).toHaveBeenCalledWith({
        workspaceId: "w1",
        id: "f1",
        state: "claim-prepared",
      }),
    );
    expect(onAsk).toHaveBeenCalledWith(expect.stringContaining("send nothing"));
  });

  it("says what a check needs", async () => {
    show({});
    expect(await screen.findByText("Rebate not claimed: Agreements (You buy)")).toBeInTheDocument();
  });

  it("takes a clear file at once, and asks about the columns of an unclear one", async () => {
    const table = (sure: boolean): FileProposal => ({
      file: sure ? "C:\\a\\clear.csv" : "C:\\a\\odd.csv",
      hash: "h",
      problem: null,
      tables: [
        {
          name: "One",
          sheet: null,
          kind: "invoice",
          side: "sale",
          sure,
          headings: ["A", "B"],
          map: { party: 0 },
          sample: [["Mara", "12"]],
          rows: 1,
          remembered: false,
        },
      ],
    });
    const scan: FileProposal = { file: "scan.pdf", hash: "h", tables: [], problem: "scan" };
    const take = vi.fn(async () => ({ added: 1, known: 0, skipped: 0 }));
    show({ pick: vi.fn(async () => [table(true), table(false), scan]), take });
    await fireEvent.click(screen.getByRole("tab", { name: "Your files" }));
    await fireEvent.click(screen.getByRole("button", { name: "Add files" }));
    const heading = await screen.findByRole("heading", { name: "odd.csv" });
    expect(take).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/scan without text/)).toBeInTheDocument();
    const card = within(heading.closest("section") as HTMLElement);
    await fireEvent.change(card.getByRole("combobox", { name: "B" }), {
      target: { value: "total" },
    });
    const add = card.getByRole("button", { name: "Add files" });
    await vi.waitFor(() => expect(add).toBeEnabled());
    await fireEvent.click(add);
    expect(take).toHaveBeenLastCalledWith({
      workspaceId: "w1",
      file: "C:\\a\\odd.csv",
      choices: [{ sheet: null, kind: "invoice", side: "sale", map: { party: 0, total: 1 } }],
    });
  });
});
