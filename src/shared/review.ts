/**
 * F9: what a checker found, said point by point. When the checker and the coworker disagree, the
 * exact point is named, both go back to the source, a sum is worked out by the app itself, and
 * what cannot be settled so is shown to the owner with both readings. Two AIs that agree are not
 * proof.
 */
export interface ReviewPoint {
  /** The exact place, "Total of March". */
  point: string;
  /** What the work says. */
  written: string;
  /** What the checker reads. */
  found: string;
  source: string;
  /** A calculation that settles it: digits and + - * / ( ) only. */
  sum?: string;
  /** Which of the two the app's own calculation gave. */
  settled?: "written" | "found";
}

export interface ReviewFindings {
  checks?: { what: string; ok: boolean }[];
  points?: ReviewPoint[];
  unsure?: string[];
}

const MOST = 12;
const LINE = 300;

/** What a checker is asked to write above the verdict. */
export const REVIEW_LINES = [
  "Go back to the source for every figure, name and date you check: open the file or page, do not rely on the report. That you agree is not proof.",
  "Before the verdict write one line for each thing you checked, for each fault, and for what you could not check:",
  "CHECKED: what you checked | ok   (or | wrong)",
  "POINT: the exact place | what the work says | what the source says | the source (file and place)",
  "SUM: 120.50 + 80   (only under a POINT about a figure: the calculation from the source's own numbers, plain digits, a dot for decimals)",
  "UNSURE: what could not be checked, and why",
];

/** What the first coworker is asked when a checker disagrees. */
export const KEEP_LINES = [
  "Open the source again for each point before you change anything; do not simply agree. Correct what is wrong.",
  "If the source shows that your work was right, leave it and end your reply with one line for that point:",
  "KEEP: the point | what the source says and where",
];

const cut = (text: string) =>
  text
    .replace(/[*_`]+/g, "")
    .trim()
    .slice(0, LINE);

function linesOf(reply: string, word: string): string[] {
  const line = new RegExp(`^[\\s>*_#\`-]*${word}[\\s*_\`]*[:：][\\s*_\`]*(.+)$`, "i");
  return reply.split(/\r?\n/).flatMap((raw) => line.exec(raw)?.[1] ?? []);
}

export function findingsIn(reply: string): ReviewFindings {
  const checks = linesOf(reply, "CHECKED").flatMap((raw) => {
    const at = raw.lastIndexOf("|");
    const what = cut(at < 0 ? raw : raw.slice(0, at));
    const word = at < 0 ? "" : raw.slice(at + 1);
    const ok = /\bok\b/i.test(word);
    // Without a clear answer it was not a check.
    return what && (ok || /\bwrong\b/i.test(word)) ? [{ what, ok }] : [];
  });
  const points: ReviewPoint[] = [];
  for (const raw of linesOf(reply, "(?:POINT|SUM)").length ? reply.split(/\r?\n/) : []) {
    const said = linesOf(raw, "POINT")[0];
    if (said) {
      const [point = "", written = "", found = "", ...source] = said.split("|").map(cut);
      if (point && (written || found)) {
        points.push({ point, written, found, source: source.join(" | ") });
      }
      continue;
    }
    const sum = linesOf(raw.replace(/\*/g, "×"), "SUM")[0]?.replace(/×/g, "*");
    const last = points.at(-1);
    if (sum && last && !last.sum) {
      last.sum = sum.trim().slice(0, LINE);
      const settled = settle(last);
      if (settled) last.settled = settled;
    }
  }
  const unsure = linesOf(reply, "UNSURE").map(cut).filter(Boolean);
  return {
    ...(checks.length ? { checks: checks.slice(0, MOST) } : {}),
    ...(points.length ? { points: points.slice(0, MOST) } : {}),
    ...(unsure.length ? { unsure: unsure.slice(0, MOST) } : {}),
  };
}

export const keptIn = (reply: string | null | undefined): string[] =>
  linesOf(reply ?? "", "KEEP")
    .map(cut)
    .filter(Boolean)
    .slice(0, MOST);

/** The app's own calculation against both readings; nothing when it fits neither or both. */
export function settle(point: ReviewPoint): ReviewPoint["settled"] | null {
  const result = point.sum ? workOut(point.sum) : null;
  if (result === null) return null;
  const fits = (text: string) =>
    numbersIn(text).some((value) => Math.abs(value - result) < 0.005 + Math.abs(result) * 1e-9);
  const written = fits(point.written);
  if (written === fits(point.found)) return null;
  return written ? "written" : "found";
}

/** Every figure of a text, in each way it can be read: "1.234" may be 1234 or 1.234. */
function numbersIn(text: string): number[] {
  const plain = text
    .normalize("NFKC")
    .replace(/\p{Nd}/gu, (digit) => String(digitOf(digit)))
    .replace(/[٬\u00a0\u202f'’]/g, "")
    .replace(/٫/g, ".");
  const values: number[] = [];
  for (const [raw] of plain.matchAll(/[-−]?\d[\d.,]*/g)) {
    const text = raw.replace("−", "-").replace(/[.,]+$/, "");
    const last = Math.max(text.lastIndexOf("."), text.lastIndexOf(","));
    values.push(Number(text.replace(/[.,]/g, "")));
    if (last < 0) continue;
    values.push(Number(`${text.slice(0, last).replace(/[.,]/g, "")}.${text.slice(last + 1)}`));
  }
  return values.filter(Number.isFinite);
}

/** The value of a digit in any script: decimal digits come in runs of ten. */
function digitOf(digit: string): number {
  const code = digit.codePointAt(0) ?? 48;
  let start = code;
  while (code - start < 9 && /\p{Nd}/u.test(String.fromCodePoint(start - 1))) start -= 1;
  return code - start;
}

/** A small calculator for + - * / and brackets. Anything else is no calculation. */
export function workOut(sum: string): number | null {
  const text = (sum.split("=")[0] ?? "").replace(/[×x]/g, "*").replace(/÷/g, "/");
  if (!/^[\d\s.+\-*/()]+$/.test(text) || !/\d\s*[+\-*/]/.test(text)) return null;
  const parts = text.match(/\d+(?:\.\d+)?|[+\-*/()]/g) ?? [];
  if (parts.join("") !== text.replace(/\s+/g, "") || /\d\s+[\d.]/.test(text)) return null;
  let at = 0;
  const one = (): number => {
    const part = parts[at++];
    if (part === "-") return -one();
    if (part === "(") {
      const inner = all();
      return parts[at++] === ")" ? inner : Number.NaN;
    }
    return part === undefined ? Number.NaN : Number(part);
  };
  const many = (): number => {
    let value = one();
    while (parts[at] === "*" || parts[at] === "/") {
      value = parts[at++] === "*" ? value * one() : value / one();
    }
    return value;
  };
  const all = (): number => {
    let value = many();
    while (parts[at] === "+" || parts[at] === "-") {
      value = parts[at++] === "+" ? value + many() : value - many();
    }
    return value;
  };
  const value = all();
  return at === parts.length && Number.isFinite(value) ? value : null;
}

/** True when the app's own sums say the work is right on every point the checker raised. */
export const allSettledForWork = (points: readonly ReviewPoint[] | undefined): boolean =>
  !!points?.length && points.every((point) => point.settled === "written");

/** The points as lines for a message. */
export const pointLines = (points: readonly ReviewPoint[] | undefined): string[] =>
  (points ?? []).map((one) =>
    [
      `- ${one.point}: your work says "${one.written}", the checker reads "${one.found}"`,
      one.source ? ` (source: ${one.source})` : "",
      one.settled === "found" ? `. The app worked out ${one.sum}: the checker is right` : "",
      one.settled === "written" ? `. The app worked out ${one.sum}: your work is right` : "",
    ].join(""),
  );
