import { createHash } from "node:crypto";
import type { ApprovalCover } from "../shared/ipc";
import { money, text } from "./business/money";
import { isRecord } from "./protocol";

/**
 * F1 point 5: a yes covers exactly what was shown. From the arguments of a tool call this takes
 * the account, the receivers, the amount and the target, and a fingerprint of the whole content.
 */
const RECEIVER_KEYS =
  /^(to|cc|bcc|recipients?|recipient_?(?:email|id|ids|emails|number|list)|receivers?|payee|beneficiary|destination|channel|channel_?id|chat_?id|phone|phone_?numbers?|email|emails|attendees|invitees|user_?id|customer|vendor|to_?(?:email|emails|number|account|address))$/i;
const ACCOUNT_KEYS =
  /^(from|sender|from_?(?:email|account|address)|account|account_?id|source_?account|page_?id)$/i;
const AMOUNT_KEYS = /^(amount|total|total_?amount|value|price|sum|grand_?total)$/i;
const TARGET_KEYS =
  /^(url|site|page|file|file_?name|path|document_?id|spreadsheet_?id|sheet|repo|repository|project|board|calendar_?id|issue_?number|record_?id|id)$/i;

const plain = (value: unknown): string[] => {
  if (typeof value === "string" || typeof value === "number") {
    const found = String(value).trim();
    return found ? [found.slice(0, 200)] : [];
  }
  if (Array.isArray(value)) return value.flatMap(plain);
  // { email: "a@b.c" }, { emailAddress: { address: "…" } }
  if (isRecord(value)) return Object.values(value).flatMap(plain);
  return [];
};

export function coverOf(args: unknown): ApprovalCover {
  const receivers = new Set<string>();
  let account: string | null = null;
  let amount: string | null = null;
  let currency: string | null = null;
  let target: string | null = null;
  const visit = (value: unknown, depth: number) => {
    if (depth > 4) return;
    if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1);
      return;
    }
    if (!isRecord(value)) return;
    for (const [key, item] of Object.entries(value)) {
      if (RECEIVER_KEYS.test(key)) {
        for (const found of plain(item)) receivers.add(found.toLowerCase());
      } else if (ACCOUNT_KEYS.test(key)) account ??= plain(item)[0] ?? null;
      else if (AMOUNT_KEYS.test(key) && amount === null) amount = decimal(item);
      else if (/^currency(_?code)?$/i.test(key)) {
        currency ??= plain(item)[0]?.toUpperCase() ?? null;
      } else if (TARGET_KEYS.test(key)) target ??= plain(item)[0] ?? null;
      if (isRecord(item) || Array.isArray(item)) visit(item, depth + 1);
    }
  };
  visit(args, 0);
  return {
    account,
    receivers: [...receivers].sort().slice(0, 50),
    amount,
    currency,
    target,
    fingerprint: fingerprint(args),
  };
}

function decimal(value: unknown): string | null {
  const written = typeof value === "number" ? String(value) : value;
  if (typeof written !== "string" || !/^\s*-?\d+(\.\d+)?\s*$/.test(written)) return null;
  return text(money(written.trim()));
}

/** The same content gives the same mark, whatever the order of its fields. */
export function fingerprint(content: unknown): string {
  return createHash("sha256").update(ordered(content)).digest("hex").slice(0, 24);
}

function ordered(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(ordered).join(",")}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${ordered(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value ?? null);
}

/** What is not as it was shown, in words for the card. Empty: the yes covers the call. */
export function coverChanges(shown: ApprovalCover, now: ApprovalCover): string[] {
  if (shown.fingerprint === now.fingerprint) return [];
  const changes: string[] = [];
  const say = (name: string, before: string | null, after: string | null) => {
    if ((before ?? "") !== (after ?? "")) {
      changes.push(`${name}: ${before || "none"} → ${after || "none"}`);
    }
  };
  say("Receiver", shown.receivers.join(", "), now.receivers.join(", "));
  say(
    "Amount",
    [shown.amount, shown.currency].filter(Boolean).join(" "),
    [now.amount, now.currency].filter(Boolean).join(" "),
  );
  say("Account", shown.account, now.account);
  say("Target", shown.target, now.target);
  return changes.length > 0 ? changes : ["The content is not the one that was shown."];
}

const ADDRESS = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const PHONE = /\+?\d[\d\s().-]{7,}\d/g;
const digits = (value: string) => value.replace(/\D/g, "").replace(/^0+/, "");

/**
 * A yes to a coworker's own question names its receivers in words. A call that goes to an address
 * or a number which is not among them is not what the owner agreed to. Null: nothing speaks
 * against it (no receiver named in the question, or none in the call).
 */
export function outsideTheYes(
  approved: { title: string; details: string; amount: string | null },
  call: ApprovalCover,
): string | null {
  const words = `${approved.title}\n${approved.details}`;
  const mails = new Set((words.match(ADDRESS) ?? []).map((found) => found.toLowerCase()));
  const phones = (words.match(PHONE) ?? []).map(digits).filter((found) => found.length >= 8);
  for (const receiver of call.receivers) {
    const [mail] = receiver.match(ADDRESS) ?? [];
    if (mail && mails.size > 0 && !mails.has(mail)) return mail;
    const number = !mail && /^[+\d\s().-]+$/.test(receiver) ? digits(receiver) : "";
    if (
      number.length >= 8 &&
      phones.length > 0 &&
      // One of them may be written without the country code.
      !phones.some((known) => known.endsWith(number) || number.endsWith(known))
    ) {
      return receiver;
    }
  }
  if (call.amount !== null && approved.amount) {
    const agreed = approved.amount.replace(/[^\d.,]/g, "").match(/\d[\d.,]*/)?.[0];
    const value = agreed ? readAmount(agreed) : null;
    if (value !== null && !money(value).eq(call.amount)) return call.amount;
  }
  return null;
}

/** "1,250.50", "1.250,50", "12,500": the last mark is the coin mark unless three digits follow. */
function readAmount(written: string): string | null {
  const tail = /[.,](\d{1,2})$/.exec(written);
  const whole = (tail ? written.slice(0, -tail[0].length) : written).replace(/[.,]/g, "");
  return /^\d+$/.test(whole) ? text(money(`${whole}.${tail?.[1] ?? "0"}`)) : null;
}
