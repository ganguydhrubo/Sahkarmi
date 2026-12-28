import { fireEvent, render, screen, within } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FileProposal } from "../../../shared/business";
import type { BusinessCard, CardReport } from "../../../shared/cards";
import type { Finding, LeakReport } from "../../../shared/leaks";
import type { ValueLine, ValueReport } from "../../../shared/value";
import { CARD_KEYS, CARD_WORDS } from "./card-words";
import MoneyOnHome from "./MoneyOnHome";
import MoneyView from "./MoneyView";
import { amountText } from "./money-format";
import { MONEY_KEYS, MONEY_WORDS, TRY_SAMPLE } from "./money-words";
import { VALUE_KEYS, VALUE_WORDS } from "./value-words";

describe("the money page's words", () => {
  it.each([
    ["money", MONEY_WORDS, MONEY_KEYS],
    ["cards", CARD_WORDS, CARD_KEYS],
    ["value", VALUE_WORDS, VALUE_KEYS],
  ] as const)("%s: every word with its places in 17 languages", (_, all, keys) => {
    const parts = (lists: readonly string[]) => lists.flatMap((list) => list.split("|"));
    const places = (word: string) => (word.match(/\{[\w-]+\}/g) ?? []).sort().join();
    const english = parts(all.en);
    expect(english).toHaveLength(keys.length);
    expect(Object.keys(all)).toHaveLength(17);
    for (const [code, lists] of Object.entries(all)) {
      expect([code, lists.map((list) => list.split("|").length)]).toEqual([
        code,
        all.en.map((list) => list.split("|").length),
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

  it("an empty page can be tried with sample data, and marks it", async () => {
    let filled = false;
    const sample = vi.fn(async () => {
      filled = true;
      return { added: 5 };
    });
    show({
      sample,
      sources: vi.fn(async () => (filled ? [{ ...source, sample: true }] : [])),
      leaks: vi.fn(async () =>
        filled
          ? { ...report({ sample: true }), totals: [] }
          : { findings: [], missing: [], totals: [] },
      ),
    });
    await fireEvent.click(await screen.findByRole("button", { name: "Try it with sample data" }));
    expect(sample).toHaveBeenCalledExactlyOnceWith({ workspaceId: "w1", word: "Sample" });
    expect(await screen.findByText(/^Sample · /)).toBeInTheDocument();
    expect(new Set(Object.values(TRY_SAMPLE)).size).toBe(17);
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
    await fireEvent.click(await screen.findByRole("button", { name: "Add files" }));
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

it("a page that could not be read is tried again", async () => {
  const leaks = vi.fn(async (): Promise<LeakReport> => {
    throw new Error("made-up fault");
  });
  show({ leaks });
  const again = (await screen.findByRole("alert")).parentElement?.querySelector("button");
  leaks.mockImplementation(async () => report());
  await fireEvent.click(again as HTMLElement);
  expect((await screen.findAllByText("€150")).length).toBe(2);
  expect(screen.queryByRole("alert")).toBeNull();
});

describe("chances and warnings", () => {
  const card: BusinessCard = {
    id: "chance|quiet|p||2026-11-15",
    group: "chance",
    kind: "quiet",
    partyId: "p",
    party: "Mara Foods",
    item: null,
    documents: ["O-9"],
    facts: [
      { name: "gap", value: "21", figure: "quantity" },
      { name: "silent", value: "38", figure: "quantity" },
      { name: "last", value: "2026-11-15", figure: "date" },
      { name: "owes", value: "400", figure: "money" },
    ],
    currency: "EUR",
    value: "100",
    sum: null,
    sure: "likely",
    until: null,
    places: finding.places,
    later: null,
  };
  const target: BusinessCard = {
    ...card,
    id: "warning|target||sales|t1:2026-12-01",
    group: "warning",
    kind: "target",
    partyId: null,
    party: "",
    item: "Sales",
    value: null,
    facts: [],
    sum: "5200 ÷ 18 × 26 = 7511",
  };
  const cards = (extra: Partial<CardReport> = {}): CardReport => ({
    cards: [card, target],
    home: [target.id, card.id],
    thin: 2,
    leak: { currency: "EUR", open: "150", count: 1 },
    record: { right: 3, all: 4 },
    ...extra,
  });
  const extra = () => ({
    cards: vi.fn(async () => cards()),
    cardSettings: vi.fn(async () => "usual"),
    cardNever: vi.fn(async () => []),
    answerCard: vi.fn(async () => cards({ cards: [] })),
  });

  it("says why now with the facts, asks for a draft only, and takes the owner's answer", async () => {
    const calls = extra();
    const { onAsk } = show(calls);
    await fireEvent.click(screen.getByRole("tab", { name: "Chances" }));
    expect(
      await screen.findByText("Orders every 21 days, but nothing for 38 days."),
    ).toBeInTheDocument();
    expect(screen.getByText("Still owes €400")).toBeInTheDocument();
    expect(screen.getByText("May be worth €100")).toBeInTheDocument();
    expect(screen.queryByText("Target will be missed")).toBeNull();
    await fireEvent.click(screen.getByRole("button", { name: "Draft a mail", hidden: true }));
    expect(onAsk).toHaveBeenCalledWith(
      expect.stringMatching(/Mara Foods.*send nothing/),
      undefined,
    );
    await fireEvent.click(
      screen.getByRole("button", { name: "Never for this customer", hidden: true }),
    );
    expect(calls.answerCard).toHaveBeenCalledWith({
      workspaceId: "w1",
      id: card.id,
      answer: { say: "never" },
    });
    expect(await screen.findByText("Nothing to say right now.")).toBeInTheDocument();
  });

  it("opens a chance's file, shows the left-out customers and more than fifty", async () => {
    const calls = {
      ...extra(),
      cards: vi.fn(async () =>
        cards({ cards: Array.from({ length: 101 }, (_, at) => ({ ...card, id: `c${at}` })) }),
      ),
      cardNever: vi.fn(async () => [{ id: "q", name: "Quiet Foods" }]),
    };
    const { records } = show(calls);
    await fireEvent.click(screen.getByRole("tab", { name: "Chances" }));
    const line = (await screen.findByText(/Quiet Foods/)).closest("details") as HTMLDetailsElement;
    await fireEvent.click(line.querySelector("summary") as HTMLElement);
    expect(line.open).toBe(true);
    const places = () => screen.getAllByText("bills.xlsx · May · D14");
    expect(places()).toHaveLength(50);
    await fireEvent.click(places()[0] as HTMLElement);
    expect(records.open).toHaveBeenCalledWith({ workspaceId: "w1", file: source.file });
    await fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(places()).toHaveLength(101);
  });

  it("shows how many forecasts came true, with the sum of each warning", async () => {
    show(extra());
    await fireEvent.click(screen.getByRole("tab", { name: "Warnings" }));
    expect(await screen.findByText("3 of 4 forecasts came true")).toBeInTheDocument();
    expect(screen.getByText("5200 ÷ 18 × 26 = 7511")).toBeInTheDocument();
  });

  it("Home shows the lines of today, each leading to its list, or nothing", async () => {
    const calls = extra();
    show(calls);
    const onOpen = vi.fn();
    render(() => <MoneyOnHome workspaceId="w1" onOpen={onOpen} />);
    await fireEvent.click(await screen.findByRole("button", { name: "Gone quiet: Mara Foods" }));
    await fireEvent.click(screen.getByRole("button", { name: "New: €150 may be lost" }));
    expect(onOpen.mock.calls).toEqual([["chances"], ["leaks"]]);
    calls.cards.mockResolvedValue(cards({ home: [], leak: null }));
    const empty = render(() => <MoneyOnHome workspaceId="w2" onOpen={onOpen} />);
    await vi.waitFor(() => expect(calls.cards).toHaveBeenCalledTimes(2));
    expect(empty.container).toBeEmptyDOMElement();
  });
});

describe("the value page", () => {
  const sums = {
    from: "2026-12-01",
    to: "2026-12-31",
    minutes: 90,
    timeMoney: "45",
    recovered: "2400",
    profit: "1800",
    avoided: "1000",
    gain: "5200",
    cost: "1200",
    net: "4000",
    percent: "333.33",
    checked: 2,
  };
  const line: ValueLine = {
    id: "got|0|f1",
    group: "recovered",
    label: "Adler Stahl · R-1",
    day: "2026-12-08",
    amount: "2400",
    currency: "EUR",
    minutes: null,
    botId: null,
    about: "price-above",
    estimate: false,
    counted: true,
    change: null,
    sum: "200 − 50 = 150",
    places: finding.places,
  };
  const page = (extra: Partial<ValueReport> = {}): ValueReport => ({
    ...sums,
    settings: { currency: "EUR", hourCost: "30", countAi: false, dollar: null, jobs: {} },
    lines: [line],
    estimateUsd: "0.5",
    tokens: 900,
    perChecked: { amount: "600", currency: "EUR", estimate: false },
    kinds: [{ key: "kind:writing", name: "writing", count: 2, byHand: null, review: 0 }],
    orders: [
      {
        about: "p|O-1",
        party: "Mara Foods",
        document: "O-1",
        day: "2026-12-15",
        total: "900",
        currency: "EUR",
      },
    ],
    entries: [],
    byBot: [{ key: "b", name: "Asha", checked: 2, minutes: 90, tokens: 900, costUsd: "0.5" }],
    byJob: [{ key: "writing", name: "writing", checked: 2, minutes: 90, tokens: 9, costUsd: null }],
    periods: [sums],
    ...extra,
  });
  const open = async (extra: Partial<ValueReport> = {}) => {
    const calls = {
      value: vi.fn(async () => page(extra)),
      changeValue: vi.fn(async (_: unknown) => page(extra)),
      exportValue: vi.fn(async (_: { rows: string[][] }) => "Value.csv"),
    };
    const { records } = show(calls);
    await fireEvent.click(screen.getByRole("tab", { name: "Value" }));
    await screen.findByText("Net", { selector: "dt" });
    return { ...calls, records };
  };
  const changed = (calls: { changeValue: ReturnType<typeof vi.fn> }) =>
    (calls.changeValue.mock.lastCall as [{ change: unknown }])[0].change;

  it("shows the sums, opens each number to its paper, and takes the owner's word on a line", async () => {
    const calls = await open();
    expect(screen.getByText("333.33 %")).toBeInTheDocument();
    expect(screen.getByText("1.5 hours")).toBeInTheDocument();
    expect(screen.getByText("One checked result cost €600")).toBeInTheDocument();
    await fireEvent.click(screen.getByText("bills.xlsx · May · D14"));
    expect(calls.records.open).toHaveBeenCalled();
    await fireEvent.click(screen.getByRole("button", { name: "Leave out", hidden: true }));
    expect(changed(calls)).toEqual({ do: "line", id: line.id, line: { say: "out" } });
  });

  it("opens a line, and shows more than thirty", async () => {
    await open({ lines: Array.from({ length: 31 }, (_, at) => ({ ...line, id: `l${at}` })) });
    const lines = () =>
      document.querySelectorAll<HTMLDetailsElement>(".money-places > li > details");
    expect(lines()).toHaveLength(30);
    const first = lines()[0] as HTMLDetailsElement;
    await fireEvent.click(first.querySelector("summary") as HTMLElement);
    expect(first.open).toBe(true);
    await fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(lines()).toHaveLength(31);
  });

  it("asks for the owner's minutes and for what was earned, never for the whole order", async () => {
    const calls = await open();
    const minutes = screen.getByRole("spinbutton", {
      name: "Writing: Minutes by hand",
      hidden: true,
    });
    await fireEvent.change(minutes, { target: { value: "45" } });
    expect(changed(calls)).toEqual({
      do: "settings",
      settings: { jobs: { "kind:writing": { byHand: 45, review: 0 } } },
    });
    const form = screen.getByText("Mara Foods · O-1").closest("form") as HTMLFormElement;
    const earned = within(form).getByRole("spinbutton", { hidden: true });
    expect(earned).toHaveValue(null);
    await fireEvent.input(earned, { target: { value: "120" } });
    await fireEvent.submit(form);
    expect(changed(calls)).toMatchObject({
      do: "add",
      entry: { kind: "profit", amount: "120", about: "p|O-1", day: "2026-12-15" },
    });
  });

  it("without a cost says so, and saves plain numbers in the CSV", async () => {
    const calls = await open({ cost: null, percent: null, perChecked: null, minutes: 50 });
    expect(screen.getAllByText("Cost not entered").length).toBe(2);
    await fireEvent.click(screen.getByRole("button", { name: "CSV" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Value.csv");
    const { rows } = calls.exportValue.mock.lastCall?.[0] ?? { rows: [] };
    expect(rows).toContainEqual(["Money recovered", "2400"]);
    expect(rows).toContainEqual(["Time given back", "0.83", "hours"]);
  });

  it("has a line on Home on a calm day only", async () => {
    await open();
    render(() => <MoneyOnHome workspaceId="w1" onOpen={vi.fn()} />);
    expect(
      await screen.findByRole("button", {
        name: "This month: €5,200 gained, 1.5 hours given back",
      }),
    ).toBeInTheDocument();
  });
});
