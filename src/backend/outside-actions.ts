import type { PermissionCategory } from "../shared/ipc";
import { coverOf, fingerprint } from "./approval-cover";
import { isActionSensitive } from "./integrations/composio-policy";
import type { OutsideAction } from "./proof-store";

/** Which tool calls change something outside this PC: a send, a submit, a payment, a post, a delete. */
export type OutsideCall = Pick<OutsideAction, "kind" | "name" | "target" | "print">;

const OUTSIDE_CATEGORIES = new Set<PermissionCategory>([
  "external_messages",
  "publication",
  "business_actions",
  "payments",
  "account_settings",
  "official_forms",
]);

/** A command that writes to a server. */
const OUTSIDE_COMMAND =
  /\bgit\s+push\b|\bcurl\b[^\n|;]*(?:(?:-X|--request)[\s=]*["']?(?:POST|PUT|PATCH|DELETE)|\s--data\b|\s--data-\w+|\s--json\b|--form\b|--upload-file\b)|\bwget\b[^\n|;]*--post-(?:data|file)\b|\b(?:Invoke-(?:RestMethod|WebRequest)|irm|iwr)\b[^\n;]*-Method\s+["']?(?:Post|Put|Patch|Delete)|\bgh\s+(?:pr|issue|release|gist)\s+(?:create|merge|comment|edit|close|delete|review)\b|\bgh\s+repo\s+(?:delete|rename|archive)\b|\bgh\s+workflow\s+run\b|\bgh\s+api\b(?!\s+graphql\b(?![^\n|;]*\bmutation\b))[^\n|;]*(?:(?:-X|--method)[\s=]*["']?(?:POST|PUT|PATCH|DELETE)|\s--(?:raw-)?field\b|\s--input\b)|\baws\s+s3\s+(?:rm|mv)\b|\baws\s+s3\s+sync\b[^\n|;]*--delete\b|\b(?:scp|rsync)\b[^\n|;&]*\s["']?(?:[\w.-]+@)?[\w.-]{2,}:[^\s"']*["']?\s*(?:$|[\n|;&])|\b(?:npm|bun|pnpm|yarn)\s+publish\b|\bSend-MailMessage\b|\bsmtplib\b|\bsendmail\b|\b(?:vercel|netlify|wrangler|firebase)\s+(?:deploy|publish)\b/i;

/** The short switches, where the case of the letter counts: `curl -d'…'` writes, `-D` and `-f` do not. */
const OUTSIDE_SWITCH =
  /\bcurl\b(?![^\n|;]*\s(?:-G|--get)\b)[^\n|;]*\s-[sSkLfiv]*[dFT](?=[\s"'@{\w])|\bgh\s+api\b(?!\s+graphql\b)(?![^\n|;]*(?:-X|--method)[\s=]*["']?GET)[^\n|;]*\s-[fF]\b/;

const THIS_PC = /^(?:localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\])(?::\d+)?$/i;

/** The words of a tool's name decide: "sheets_append_rows", "createEvent", "send-message". */
export function writesOutside(tool: string): boolean {
  return isActionSensitive(
    tool
      .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
      .replace(/[^A-Za-z0-9]+/g, "_")
      .toUpperCase(),
  );
}

export function outsideTool(tool: string, args: unknown): OutsideCall | null {
  if (!writesOutside(tool)) return null;
  const cover = coverOf(args);
  return {
    kind: "app",
    name: tool,
    target: [cover.receivers.slice(0, 3).join(", "), cover.amount, cover.currency, cover.target]
      .filter(Boolean)
      .join(" "),
    print: fingerprint([tool, args]),
  };
}

export function outsideCommand(command: string): OutsideCall | null {
  const found = OUTSIDE_COMMAND.exec(command) ?? OUTSIDE_SWITCH.exec(command);
  if (!found) return null;
  const hosts = [...command.matchAll(/\bhttps?:\/\/([^\s/"']+)/gi)].map((match) => match[1] ?? "");
  // A program the coworker tests on this PC is not outside.
  if (
    /^(?:curl|wget|invoke|irm|iwr)/i.test(found[0]) &&
    hosts.length > 0 &&
    hosts.every((host) => THIS_PC.test(host))
  ) {
    return null;
  }
  return {
    kind: "command",
    name: found[0].slice(0, 60),
    target: hosts[0] ?? "",
    print: fingerprint(["command", command]),
  };
}

/** Which of the always-ask kinds a command is that sends, posts or changes something outside. */
export function outsideCommandKind(command: string): PermissionCategory | null {
  const call = outsideCommand(command);
  if (!call) return null;
  if (/^(?:send-mail|smtplib|sendmail)/i.test(call.name)) return "external_messages";
  if (/push|publish|deploy|release|gist/i.test(call.name)) return "publication";
  return "business_actions";
}

export function outsideClick(
  category: PermissionCategory,
  browser: { type: string; label: string; url: string; text?: string },
): OutsideCall | null {
  if (!OUTSIDE_CATEGORIES.has(category) || browser.type === "open") return null;
  let page = browser.url;
  try {
    const url = new URL(browser.url);
    page = `${url.host}${url.pathname}`;
  } catch {
    // Not an address: kept as it is.
  }
  return {
    kind: "browser",
    name: browser.label || browser.type,
    target: page.slice(0, 120),
    print: fingerprint([browser.type, browser.label.toLowerCase(), page, browser.text ?? ""]),
  };
}

/** The call ended without a clear answer: it may have gone through. */
const NO_ANSWER =
  /tim(?:e|ed)[ -]?out|did not answer|no answer|terminated|operation was aborted|deadline exceeded|may or may not|ECONNRESET|EPIPE|ETIMEDOUT|socket hang ?up|connection (?:was )?(?:reset|closed|lost|aborted)|network error|fetch failed|\b50[234]\b|gateway/i;

export function outcomeOf(success: boolean, answer: string): "done" | "failed" | "unknown" {
  if (success) return "done";
  return NO_ANSWER.test(answer) ? "unknown" : "failed";
}
