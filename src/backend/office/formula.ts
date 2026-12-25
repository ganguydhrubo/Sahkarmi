import type { NewCell } from "../business/sheet-file";

/** What must not stand in a formula: it would start a program or fetch from outside on opening. */
const REACHES_OUT =
  /[|[\]]|\b(?:WEBSERVICE|FILTERXML|RTD|DDE|CALL|EXEC|REGISTER(?:\.ID)?|HYPERLINK|IMAGE)\s*\(/i;

export function reachesOut(formula: string): boolean {
  return REACHES_OUT.test(formula.replace(/"[^"]*"/g, '""'));
}

type Value = number | string | null;
const TOKEN =
  /\s*(?:(\d+(?:\.\d+)?(?:E[+-]?\d+)?)|(\$?[A-Z]{1,3}\$?\d{1,7})(?![A-Z0-9(])|([A-Z]+)(?=\s*\()|([-+*/^%(),:]))/iy;
const LISTS: Record<string, (numbers: number[]) => number | null> = {
  SUM: (n) => n.reduce((sum, value) => sum + value, 0),
  AVERAGE: (n) => (n.length ? n.reduce((sum, value) => sum + value, 0) / n.length : null),
  MIN: (n) => (n.length ? n.reduce((a, b) => Math.min(a, b)) : 0),
  MAX: (n) => (n.length ? n.reduce((a, b) => Math.max(a, b)) : 0),
  COUNT: (n) => n.length,
};

/** Unknown words, text in a sum of two cells, a circle: the result is left to the sheet program. */
class NotKnown extends Error {}

/**
 * Fills in the results of the plain formulas of one sheet (+ - * / ^ %, SUM, AVERAGE, MIN, MAX,
 * COUNT, ROUND), so that a reader who does not calculate, like a preview, shows the numbers too.
 */
export function withResults(rows: NewCell[][]): NewCell[][] {
  const done = new Map<string, Value>();
  const open = new Set<string>();

  function valueAt(row: number, column: number): Value {
    const cell = rows[row]?.[column] ?? null;
    if (cell === null || typeof cell === "string") return cell === "" ? null : cell;
    if ("number" in cell) return Number(cell.number);
    if ("date" in cell) return Date.parse(`${cell.date}T00:00:00Z`) / 86_400_000 + 25_569;
    const key = `${row}:${column}`;
    const known = done.get(key);
    if (known !== undefined) return known;
    if (open.has(key)) throw new NotKnown();
    open.add(key);
    try {
      const result = calculate(cell.formula);
      done.set(key, result);
      return result;
    } finally {
      open.delete(key);
    }
  }

  function calculate(formula: string): number {
    const tokens: Array<{ kind: "number" | "cell" | "name" | "sign"; text: string }> = [];
    TOKEN.lastIndex = 0;
    const text = formula.trim();
    while (TOKEN.lastIndex < text.length) {
      const match = TOKEN.exec(text);
      if (!match) throw new NotKnown();
      if (match[1]) tokens.push({ kind: "number", text: match[1] });
      else if (match[2]) tokens.push({ kind: "cell", text: match[2] });
      else if (match[3]) tokens.push({ kind: "name", text: match[3].toUpperCase() });
      else tokens.push({ kind: "sign", text: match[4] ?? "" });
    }
    let at = 0;
    const isSign = (...signs: string[]) =>
      tokens[at]?.kind === "sign" && signs.includes(tokens[at]?.text ?? "");
    const need = (sign: string) => {
      if (!isSign(sign)) throw new NotKnown();
      at += 1;
    };
    const place = (name: string): [number, number] => {
      const [, letters, digits] = /^\$?([A-Z]+)\$?(\d+)$/i.exec(name) ?? [];
      let column = 0;
      for (const letter of (letters ?? "").toUpperCase()) {
        column = column * 26 + letter.charCodeAt(0) - 64;
      }
      return [Number(digits) - 1, column - 1];
    };
    const number = (value: Value): number => {
      if (value === null) return 0;
      if (typeof value === "string") throw new NotKnown();
      return value;
    };

    function sum(): number {
      let left = product();
      while (isSign("+", "-")) {
        const minus = tokens[at++]?.text === "-";
        const right = product();
        left = minus ? left - right : left + right;
      }
      return left;
    }
    function product(): number {
      let left = power();
      while (isSign("*", "/")) {
        const over = tokens[at++]?.text === "/";
        const right = power();
        if (over && right === 0) throw new NotKnown();
        left = over ? left / right : left * right;
      }
      return left;
    }
    function power(): number {
      let left = signed();
      while (isSign("^")) {
        at += 1;
        left = left ** signed();
      }
      return left;
    }
    /** As in a sheet, -2^2 is 4: the sign belongs to the number. */
    function signed(): number {
      if (isSign("-")) {
        at += 1;
        return -signed();
      }
      if (isSign("+")) {
        at += 1;
        return signed();
      }
      let value = single();
      while (isSign("%")) {
        at += 1;
        value /= 100;
      }
      return value;
    }
    function single(): number {
      const token = tokens[at++];
      if (token?.kind === "number") return Number(token.text);
      if (token?.kind === "cell") return number(valueAt(...place(token.text)));
      if (token?.kind === "sign" && token.text === "(") {
        const inner = sum();
        need(")");
        return inner;
      }
      if (token?.kind !== "name") throw new NotKnown();
      need("(");
      if (token.text === "ROUND") {
        const value = sum();
        need(",");
        const digits = sum();
        need(")");
        const by = 10 ** digits;
        const scaled = Number((Math.abs(value) * by).toPrecision(15));
        return (Math.sign(value) * Math.round(scaled)) / by;
      }
      const list = LISTS[token.text];
      if (!list) throw new NotKnown();
      const numbers: number[] = [];
      do {
        const first = tokens[at];
        if (first?.kind === "cell" && tokens[at + 1]?.text === ":") {
          const last = tokens[at + 2];
          if (last?.kind !== "cell") throw new NotKnown();
          at += 3;
          const [r1, c1] = place(first.text);
          const [r2, c2] = place(last.text);
          for (
            let row = Math.min(r1, r2);
            row <= Math.min(Math.max(r1, r2), rows.length - 1);
            row++
          ) {
            const end = Math.min(Math.max(c1, c2), (rows[row]?.length ?? 0) - 1);
            for (let column = Math.min(c1, c2); column <= end; column++) {
              const value = valueAt(row, column);
              if (typeof value === "number") numbers.push(value);
            }
          }
        } else if (first?.kind === "cell" && isEnd(at + 1)) {
          at += 1;
          const value = valueAt(...place(first.text));
          if (typeof value === "number") numbers.push(value);
        } else numbers.push(sum());
        if (!isSign(",")) break;
        at += 1;
      } while (at < tokens.length);
      need(")");
      const result = list(numbers);
      if (result === null) throw new NotKnown();
      return result;
    }
    const isEnd = (index: number) => [",", ")"].includes(tokens[index]?.text ?? "");

    const result = sum();
    if (at !== tokens.length || !Number.isFinite(result)) throw new NotKnown();
    return Number(result.toPrecision(15));
  }

  return rows.map((row, r) =>
    row.map((cell, c) => {
      if (cell === null || typeof cell !== "object" || !("formula" in cell)) return cell;
      try {
        const value = valueAt(r, c);
        return { ...cell, result: typeof value === "number" ? value : null };
      } catch (error) {
        // Too long a chain of cells counts as not known as well.
        if (error instanceof NotKnown || error instanceof RangeError) return cell;
        throw error;
      }
    }),
  );
}
