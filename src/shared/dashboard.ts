/**
 * C4: a dashboard is a small data file ("Sales.dashboard") a coworker writes with the numbers it
 * read. The app draws the page itself (backend/dashboard-page.ts), so a page never holds code.
 */
export const DASHBOARD_EXTENSION = ".dashboard";
export const MAX_DASHBOARD_BYTES = 1_000_000;

export interface DashboardNumber {
  label: string;
  value: string;
  /** What it is compared with, in words: "12% more than last month". */
  note: string;
}

export interface DashboardSeries {
  name: string;
  values: Array<number | null>;
}

export type DashboardPart =
  | { kind: "text"; title: string; text: string }
  | { kind: "table"; title: string; columns: string[]; rows: string[][] }
  | {
      kind: "bars" | "line";
      title: string;
      /** Written after each value: "%", " kg", " €". */
      unit: string;
      labels: string[];
      series: DashboardSeries[];
    };

export interface Dashboard {
  title: string;
  /** The files or places the numbers were read from. */
  sources: string[];
  numbers: DashboardNumber[];
  parts: DashboardPart[];
}

export function isDashboardFile(name: string): boolean {
  return name.toLowerCase().endsWith(DASHBOARD_EXTENSION);
}

const list = (value: unknown, max: number): unknown[] =>
  Array.isArray(value) ? value.slice(0, max) : [];
const words = (value: unknown, max = 200): string =>
  typeof value === "string" || typeof value === "number" ? String(value).trim().slice(0, max) : "";
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** Reads a dashboard file. A wrong part is an error with its place, never a guessed number. */
export function parseDashboard(json: string): Dashboard {
  if (json.length > MAX_DASHBOARD_BYTES) throw new Error("The dashboard file is too large.");
  let raw: Record<string, unknown>;
  try {
    raw = record(JSON.parse(json.replace(/^\uFEFF/, "")));
  } catch {
    throw new Error("The dashboard file is not valid JSON.");
  }
  const title = words(raw.title, 120);
  if (!title) throw new Error("The dashboard has no title.");
  const parts = list(raw.parts, 24).map((value, index): DashboardPart => {
    const part = record(value);
    const at = `Part ${index + 1}`;
    const heading = words(part.title, 120);
    if (part.kind === "text")
      return { kind: "text", title: heading, text: words(part.text, 4_000) };
    if (part.kind === "table") {
      const columns = list(part.columns, 12).map((cell) => words(cell));
      if (!columns.length) throw new Error(`${at} is a table without columns.`);
      const rows = list(part.rows, 200).map((row) =>
        columns.map((_, cell) => words(list(row, 12)[cell], 400)),
      );
      return { kind: "table", title: heading, columns, rows };
    }
    if (part.kind !== "bars" && part.kind !== "line") {
      throw new Error(`${at} has an unknown kind: use bars, line, table or text.`);
    }
    const labels = list(part.labels, part.kind === "line" ? 120 : 24).map((cell) =>
      words(cell, 60),
    );
    const series = list(part.series, 4).map((entry, number): DashboardSeries => {
      const { name, values } = record(entry);
      const read = list(values, 120).map((cell) => {
        if (cell === null) return null;
        if (typeof cell !== "number" || !Number.isFinite(cell)) {
          throw new Error(`${at} has a value that is not a number.`);
        }
        return cell;
      });
      if (read.length !== labels.length) {
        throw new Error(`${at} has ${labels.length} labels but ${read.length} values.`);
      }
      return { name: words(name, 60) || heading || String(number + 1), values: read };
    });
    if (!labels.length || !series.length) throw new Error(`${at} is a chart without values.`);
    return { kind: part.kind, title: heading, unit: words(part.unit, 12), labels, series };
  });
  const numbers = list(raw.numbers, 8).map((value) => {
    const number = record(value);
    return {
      label: words(number.label, 80),
      value: words(number.value, 40),
      note: words(number.note, 120),
    };
  });
  if (!parts.length && !numbers.length) throw new Error("The dashboard is empty.");
  return {
    title,
    sources: list(raw.sources, 8)
      .map((source) => words(source, 200))
      .filter(Boolean),
    numbers,
    parts,
  };
}

/** The word for a dashboard in the app's 17 languages (beginnings of words). */
const DASHBOARD_WORDS =
  /\.dashboard\b|dash-?board|डैशबोर्ड|ড্যাশবোর্ড|لوحة (?:ال)?(?:معلومات|بيانات|قيادة|متابعة)|tablero|cuadro de mando|tableau de bord|לוח מחוונים|דשבורד|cruscotto|ダッシュボード|대시보드|pulpit wskaźnik|painel|дашборд|панель показател|gösterge paneli|仪表板|仪表盘|看板/iu;

export function wantsDashboard(text: string): boolean {
  return DASHBOARD_WORDS.test(text);
}

/** What a coworker is told when a task is about a dashboard. English: it is for the AI. */
export function dashboardGuide(): string {
  return [
    "[Sahkarmi] If the owner wants a dashboard page, write one file whose name ends in .dashboard in your own folder. Sahkarmi draws it, shows it in the preview and prints it. If the file already exists, write the same file again with the new numbers. Do not write HTML for it.",
    'The file is JSON: {"title":"Sales","sources":["orders.xlsx"],"numbers":[{"label":"Orders","value":"128","note":"12 more than last week"}],"parts":[{"kind":"bars","title":"By product","unit":"","labels":["A","B"],"series":[{"name":"Sold","values":[10,7]}]},{"kind":"line","title":"By day","labels":["Mon","Tue"],"series":[{"name":"Orders","values":[4,9]}]},{"kind":"table","title":"Late","columns":["Order","Days"],"rows":[["A-1","3"]]},{"kind":"text","title":"Note","text":"..."}]}',
    "Use only numbers you read or worked out from the owner's data, and name every file they came from in sources. A missing value is null, never a guess. At most 4 series in a chart. Write titles and labels in the owner's language.",
  ].join("\n");
}
