import type { Finding } from "../../shared/leaks";
import type {
  ValueAsk,
  ValueEntry,
  ValueLine,
  ValueReport,
  ValueRun,
  ValueSettings,
  ValueShare,
  ValueSums,
} from "../../shared/value";
import { type Amount, coins, money, sum, text } from "./money";
import { addDays, daysBetween } from "./rhythm";
import { periodOf, type WarningTarget } from "./warnings";

export interface LineNote {
  change: "out" | "dispute" | "amount";
  amount?: string;
}

export interface ValueInput {
  ask: ValueAsk;
  today: string;
  settings: ValueSettings;
  runs: ValueRun[];
  entries: ValueEntry[];
  findings: Finding[];
  /** When which part of a finding came back. */
  got: ReadonlyMap<string, Array<{ day: string; amount: string }>>;
  notes: ReadonlyMap<string, LineNote>;
  botName: (id: string) => string;
}

/** Work with the same words is the same job; the owner's figure for it comes before the kind's. */
export const sameJob = (run: Pick<ValueRun, "title">) => `same:${run.title}`;
export const kindOfJob = (run: Pick<ValueRun, "category">) => `kind:${run.category}`;

function spanOf(ask: ValueAsk, today: string): { from: string; to: string } {
  let span = periodOf({ period: ask.period, dueDate: null } as WarningTarget, today);
  for (let step = 0; step < ask.back; step += 1) {
    span = periodOf({ period: ask.period, dueDate: null } as WarningTarget, addDays(span.from, -1));
  }
  return span;
}

/** The share of a monthly amount that falls in some days: each month by its own length. */
function monthlyPart(amount: Amount, from: string, to: string): Amount {
  let part = money(0);
  for (let day = from; day <= to; ) {
    const [year = 0, month = 1] = day.split("-").map(Number);
    const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    const end = last < to ? last : to;
    const length = Number(last.slice(8));
    part = part.plus(amount.times(daysBetween(day, end) + 1).dividedBy(length));
    day = addDays(last, 1);
  }
  return part;
}

export function valueReport(input: ValueInput): ValueReport {
  const { settings, today, ask } = input;
  const { currency } = settings;
  const span = spanOf(ask, today);
  const { lines, sums } = linesOf(input, span);
  const runs = input.runs.filter((run) => run.day >= span.from && run.day <= span.to);
  const checked = runs.filter((run) => run.checked);
  const estimate = estimateOf(runs);
  const kinds = new Map<string, ValueReport["kinds"][number]>();
  const repeated = new Map<string, number>();
  for (const run of checked) repeated.set(run.title, (repeated.get(run.title) ?? 0) + 1);
  for (const run of checked) {
    const own = sameJob(run);
    const often = run.title !== "" && ((repeated.get(run.title) ?? 0) > 1 || settings.jobs[own]);
    const key = often ? own : kindOfJob(run);
    const figure = settings.jobs[key];
    const known = kinds.get(key) ?? {
      key,
      name: often ? run.title : run.category,
      count: 0,
      byHand: figure?.byHand ?? null,
      review: figure?.review ?? 0,
    };
    known.count += 1;
    kinds.set(key, known);
  }
  const shares = (keyOf: (run: ValueRun) => [string, string]): ValueShare[] => {
    const groups = new Map<string, { name: string; runs: ValueRun[] }>();
    for (const run of runs) {
      const [key, name] = keyOf(run);
      const group = groups.get(key) ?? { name, runs: [] };
      group.runs.push(run);
      groups.set(key, group);
    }
    return [...groups]
      .map(([key, group]) => {
        const ids = new Set(group.runs.map((run) => `run|${run.id}`));
        return {
          key,
          name: group.name,
          checked: group.runs.filter((run) => run.checked).length,
          minutes: lines
            .filter((line) => line.counted && ids.has(line.id))
            .reduce((all, line) => all + (line.minutes ?? 0), 0),
          tokens: group.runs.reduce((all, run) => all + (run.tokens ?? 0), 0),
          costUsd: estimateOf(group.runs),
        };
      })
      .sort((left, right) => right.checked - left.checked)
      .slice(0, 50);
  };
  const paid = sums.cost ? money(sums.cost) : null;
  const each = (amount: Amount, unit: string, isEstimate: boolean) => ({
    amount: text(amount.dividedBy(checked.length).toDecimalPlaces(4)),
    currency: unit,
    estimate: isEstimate,
  });
  return {
    ...sums,
    settings,
    lines,
    estimateUsd: estimate,
    tokens: runs.reduce((all, run) => all + (run.tokens ?? 0), 0),
    perChecked:
      checked.length === 0
        ? null
        : paid
          ? each(paid, currency, false)
          : estimate
            ? each(money(estimate), "USD", true)
            : null,
    kinds: [...kinds.values()].sort((left, right) => right.count - left.count).slice(0, 40),
    orders: [],
    entries: input.entries,
    byBot: shares((run) => [run.botId, input.botName(run.botId)]),
    byJob: shares((run) => [run.category, run.category]),
    periods: Array.from({ length: 6 }, (_, step) =>
      step === 0 ? sums : linesOf(input, spanOf({ ...ask, back: ask.back + step }, today)).sums,
    ),
  };
}

const estimateOf = (runs: readonly ValueRun[]): string | null => {
  const known = runs.flatMap((run) => run.costUsd ?? []);
  return known.length ? text(sum(known).toDecimalPlaces(4)) : null;
};

/** Every line of a period, and the sums of those that count. */
function linesOf(
  input: ValueInput,
  span: { from: string; to: string },
): { lines: ValueLine[]; sums: ValueSums } {
  const { settings, today } = input;
  const { currency } = settings;
  const until = span.to < today ? span.to : today;
  const within = (day: string) => day >= span.from && day <= until;
  const lines: ValueLine[] = [];
  const add = (line: Partial<ValueLine> & Pick<ValueLine, "id" | "group" | "label" | "day">) => {
    const note = input.notes.get(line.id);
    const full: ValueLine = {
      amount: null,
      currency: null,
      minutes: null,
      botId: null,
      about: null,
      estimate: false,
      sum: null,
      places: [],
      counted: true,
      change: note?.change ?? null,
      ...line,
    };
    if (note?.change === "amount" && note.amount !== undefined) {
      if (full.minutes !== null) full.minutes = money(note.amount).toNumber();
      else full.amount = note.amount;
      full.sum = null;
    }
    full.counted =
      note?.change !== "out" &&
      note?.change !== "dispute" &&
      (full.currency === null || full.currency === currency);
    lines.push(full);
  };

  const checked = input.runs.filter((run) => run.checked && within(run.day));
  for (const run of checked) {
    const figure = settings.jobs[sameJob(run)] ?? settings.jobs[kindOfJob(run)];
    // No figure of the owner, no time: the app never guesses it.
    if (!figure) continue;
    const minutes = Math.max(0, figure.byHand - figure.review);
    add({
      id: `run|${run.id}`,
      group: "time",
      label: run.title,
      day: run.day,
      minutes,
      botId: run.botId,
      about: run.category,
      sum: `${figure.byHand} − ${figure.review} = ${minutes}`,
    });
  }
  for (const finding of input.findings) {
    if (finding.sample || !/^(part-)?recovered$/.test(finding.state)) continue;
    for (const [index, part] of (input.got.get(finding.id) ?? []).entries()) {
      if (!within(part.day)) continue;
      add({
        id: `got|${index}|${finding.id}`,
        group: "recovered",
        label: [finding.party, finding.item, finding.documents.join(", ")]
          .filter(Boolean)
          .join(" · "),
        day: part.day,
        amount: part.amount,
        currency: finding.currency,
        about: finding.check,
        sum: finding.sum.at(-1)?.text ?? null,
        places: finding.places,
      });
    }
  }
  for (const entry of input.entries) {
    const share = money(entry.amount).times(entry.share).dividedBy(100);
    const places = entry.paper
      ? [{ file: entry.paper, sheet: null, row: null, column: null, page: null }]
      : [];
    const line = {
      id: `entry|${entry.id}`,
      group: entry.kind,
      label: entry.label,
      day: entry.day,
      currency: entry.currency,
      places,
      about: entry.about,
    };
    if (!entry.monthly) {
      if (within(entry.day)) {
        add({
          ...line,
          amount: text(coins(share, entry.currency)),
          sum:
            entry.share === "100"
              ? null
              : `${entry.amount} × ${entry.share} % = ${text(coins(share, entry.currency))}`,
        });
      }
      continue;
    }
    const from = entry.day > span.from ? entry.day : span.from;
    const to = entry.until && entry.until < until ? entry.until : until;
    if (from > to) continue;
    const amount = text(coins(monthlyPart(share, from, to), entry.currency));
    add({
      ...line,
      day: from,
      amount,
      sum: `${text(share)} × ${daysBetween(from, to) + 1} d = ${amount}`,
    });
  }
  if (settings.countAi) {
    const rate = currency === "USD" ? "1" : settings.dollar;
    const byBot = new Map<string, ValueRun[]>();
    for (const run of input.runs) {
      if (within(run.day) && run.costUsd) {
        byBot.set(run.botId, [...(byBot.get(run.botId) ?? []), run]);
      }
    }
    for (const [botId, runs] of byBot) {
      const dollars = sum(runs.map((run) => run.costUsd));
      const amount = rate ? text(coins(dollars.times(rate), currency)) : text(dollars);
      add({
        id: `ai|${span.from}|${botId}`,
        group: "cost",
        label: input.botName(botId),
        day: span.from,
        amount,
        currency: rate ? currency : "USD",
        botId,
        estimate: true,
        sum: `${runs
          .map((run) => run.costUsd)
          .slice(0, 12)
          .join(" + ")}${runs.length > 12 ? " + …" : ""} = ${text(dollars)} USD`,
      });
    }
  }

  const counted = lines.filter((line) => line.counted);
  const of = (group: ValueLine["group"]) =>
    sum(counted.filter((line) => line.group === group).map((line) => line.amount));
  const [recovered, profit, avoided, cost] = [
    of("recovered"),
    of("profit"),
    of("avoided"),
    of("cost"),
  ];
  const gain = recovered.plus(profit).plus(avoided);
  const net = gain.minus(cost);
  const minutes = counted.reduce((all, line) => all + (line.minutes ?? 0), 0);
  return {
    lines: lines.sort((left, right) => right.day.localeCompare(left.day)),
    sums: {
      ...span,
      minutes,
      timeMoney:
        settings.hourCost && minutes > 0
          ? text(coins(money(minutes).dividedBy(60).times(settings.hourCost), currency))
          : null,
      recovered: text(recovered),
      profit: text(profit),
      avoided: text(avoided),
      gain: text(gain),
      cost: cost.gt(0) ? text(cost) : null,
      net: text(net),
      percent: cost.gt(0) ? text(net.dividedBy(cost).times(100).toDecimalPlaces(2)) : null,
      checked: checked.length,
    },
  };
}
