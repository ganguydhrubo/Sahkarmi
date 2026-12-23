/** The same firm is written in many ways. Only what is surely the same is joined by itself. */

const LEGAL =
  /\b(limited|ltd|pvt|private|llp|llc|inc|incorporated|corp|corporation|co|company|gmbh|mbh|ag|kg|ohg|ug|ev|sa|sas|sarl|srl|spa|snc|sl|slu|bv|nv|vof|sp z o o|sp zoo|spolka|oy|ab|as|aps|plc|pty|pte|sdn|bhd|kk|ltda|eireli|me|ooo|zao|oao|ao|ip|ooo|ооо|оао|зао|пао|ао|ип|as|a s|sti|tic|san|ve|m s|messrs|the)\b|株式会社|有限会社|合同会社|주식회사|有限公司|股份/giu;

export function partyKey(name: string): string {
  const plain = name
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/(\p{L})\.(?=\p{L}\b)/gu, "$1")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
  const short = plain
    .replace(LEGAL, " ")
    .replace(/(^|\s)(ооо|оао|зао|пао|ао|ип)(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return short || plain;
}

function distance(left: string, right: string): number {
  let row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= right.length; j += 1) {
      next[j] = Math.min(
        (row[j] ?? 0) + 1,
        (next[j - 1] ?? 0) + 1,
        (row[j - 1] ?? 0) + (left[i - 1] === right[j - 1] ? 0 : 1),
      );
    }
    row = next;
  }
  return row[right.length] ?? 0;
}

/** Close enough to ask the owner; never enough to join by itself. */
export function mayBeSame(left: string, right: string): boolean {
  const [a, b] = [partyKey(left), partyKey(right)];
  if (a === b || a.length < 4 || b.length < 4) return false;
  // Two branches or two numbered shops differ exactly there.
  const numbers = (value: string) => (value.match(/\p{N}+/gu) ?? []).join(" ");
  if (numbers(a) !== numbers(b)) return false;
  if (a.replaceAll(" ", "") === b.replaceAll(" ", "")) return true;
  const [first, second] = [a.split(" "), b.split(" ")];
  const [fewer, more] = first.length <= second.length ? [first, second] : [second, first];
  if (fewer.length >= 2 && fewer.every((word) => more.includes(word))) return true;
  const longest = Math.max(a.length, b.length);
  if (Math.abs(a.length - b.length) > 3) return false;
  return distance(a, b) <= Math.max(1, Math.floor(longest * 0.14));
}

export const itemKey = (item: string) =>
  item
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

/** Invoice numbers differ in spaces, marks and leading zeros between two programs. */
export const numberKey = (number: string) =>
  number
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .split("-")
    .map((part) => part.replace(/^0+(?=.)/, ""))
    .filter(Boolean)
    .join("-");
