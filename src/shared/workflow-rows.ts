/** "For each row" (F8): the rows of a list, a table or JSON, each as one line of plain words. */
export const ROWS_DEFAULT = 50;
export const ROWS_MAX = 500;

const clean = (value: unknown) =>
  (typeof value === "object" && value !== null ? JSON.stringify(value) : String(value ?? ""))
    .replace(/\s+/g, " ")
    .trim();

/** "Dealer: Mara; Amount: 120". Empty cells are left out. */
export const rowLine = (names: readonly string[], cells: readonly string[]): string =>
  cells
    .flatMap((cell, at) => {
      const value = clean(cell);
      const name = clean(names[at]);
      return value ? [name ? `${name}: ${value}` : value] : [];
    })
    .join("; ");

function jsonRows(text: string): string[] | null {
  const body = /```(?:json)?\s*([\s\S]*?)```/.exec(text)?.[1] ?? text;
  if (!body.trim().startsWith("[")) return null;
  try {
    const list: unknown = JSON.parse(body);
    if (!Array.isArray(list)) return null;
    return list
      .map((entry) =>
        typeof entry === "object" && entry !== null && !Array.isArray(entry)
          ? rowLine(Object.keys(entry), Object.values(entry).map(clean))
          : clean(entry),
      )
      .filter(Boolean);
  } catch {
    return null;
  }
}

function tableRows(lines: string[]): string[] | null {
  const bars = lines.filter((line) => /^\|.*\|$/.test(line));
  const tabs = lines.filter((line) => line.includes("\t"));
  const [rows, split] =
    bars.length >= 2
      ? [bars, (line: string) => line.slice(1, -1).split("|")]
      : tabs.length >= 2 && tabs.length === lines.length
        ? [tabs, (line: string) => line.split("\t")]
        : [null, null];
  if (!rows || !split) return null;
  const [names, ...rest] = rows
    .map((line) => split(line).map(clean))
    .filter((cells) => !cells.every((cell) => /^:?-{2,}:?$/.test(cell)));
  return names ? rest.map((cells) => rowLine(names, cells)).filter(Boolean) : null;
}

export function rowsOfText(text: string): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const found = jsonRows(text) ?? tableRows(lines);
  if (found) return found;
  // A list with bullets or numbers: the words around it are not rows.
  const bullet = /^(?:[-*•]|\d+[.)])\s+/;
  const listed = lines.filter((line) => bullet.test(line));
  return (listed.length > 0 ? listed : lines).map((line) => clean(line.replace(bullet, "")));
}

/** A part of a workflow that changes from run to run: a date, a file, a place, a target. */
export const BLANK_KINDS = ["text", "today", "month", "file"] as const;
export type BlankKind = (typeof BLANK_KINDS)[number];
export interface WorkflowBlank {
  name: string;
  value: string;
  kind: BlankKind;
}
export const BLANK_NAME_LIMIT = 60;

export function cleanBlanks(value: unknown): WorkflowBlank[] {
  const seen = new Set<string>();
  return (Array.isArray(value) ? value : []).slice(0, 40).flatMap((raw) => {
    if (typeof raw !== "object" || raw === null) return [];
    const { name, value: text, kind } = raw as Record<string, unknown>;
    const plain =
      typeof name === "string" ? clean(name.replace(/[{}]/g, "")).slice(0, BLANK_NAME_LIMIT) : "";
    if (!plain || seen.has(plain)) return [];
    seen.add(plain);
    return [
      {
        name: plain,
        value: typeof text === "string" ? text.slice(0, 1_000) : "",
        kind: BLANK_KINDS.includes(kind as BlankKind) ? (kind as BlankKind) : "text",
      },
    ];
  });
}

/** What each part is in a run that starts now. */
export function blankValues(
  blanks: readonly WorkflowBlank[] | undefined,
  now: Date,
): Record<string, string> {
  const two = (value: number) => String(value).padStart(2, "0");
  const month = `${now.getFullYear()}-${two(now.getMonth() + 1)}`;
  return Object.fromEntries(
    (blanks ?? []).map(({ name, value, kind }) => [
      name,
      kind === "today" ? `${month}-${two(now.getDate())}` : kind === "month" ? month : value,
    ]),
  );
}
