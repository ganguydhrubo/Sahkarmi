import { createHash, randomInt } from "node:crypto";
import type { ApprovalRequest } from "../../shared/ipc";
import { isSensitive } from "../permission-policy";

/**
 * The rules that keep the owner's mailbox from becoming a way in. Anyone can send an email
 * that claims to come from the owner, so a mail is acted on only when ALL of these hold:
 *   1. its From address is exactly the owner's own address;
 *   2. the owner's mail server did not mark it as forged (Authentication-Results);
 *   3. it answers a mail Sahkarmi sent (its In-Reply-To or References name one of ours, and
 *      those ids are random, so a stranger cannot guess them);
 *   4. for an approval, it carries that approval's one-time code, unused and not expired;
 *   5. the approval is not in a sensitive category, which only the desktop may decide.
 */

/** "Asha <asha@example.com>" → "asha@example.com"; null when there is no address. */
export function addressOf(value: string | null | undefined): string | null {
  const text = (value ?? "").trim();
  const angle = text.match(/<([^<>\s]+@[^<>\s]+)>/);
  const bare = angle?.[1] ?? text.match(/^[^\s<>@]+@[^\s<>@]+$/)?.[0];
  return bare ? bare.toLowerCase() : null;
}

export function isFromOwner(from: string | null | undefined, owner: string): boolean {
  const sender = addressOf(from);
  const mine = addressOf(owner);
  return Boolean(sender && mine && sender === mine);
}

/**
 * The receiving server's verdict. A "fail" for DMARC, or for both SPF and DKIM, means the
 * mail only pretends to be from that address. No header at all is not proof of anything, so
 * it does not block on its own (rule 3 still does).
 */
export function looksForged(authenticationResults: string[] | string | null | undefined): boolean {
  const text = (
    Array.isArray(authenticationResults) ? authenticationResults : [authenticationResults]
  )
    .filter((line): line is string => typeof line === "string")
    .join(";")
    .toLowerCase();
  if (!text) return false;
  if (/\bdmarc=fail\b/.test(text)) return true;
  return /\bspf=(fail|softfail)\b/.test(text) && /\bdkim=fail\b/.test(text);
}

/** Message ids in In-Reply-To / References, without their angle brackets. */
export function referencedIds(...headers: Array<string | string[] | null | undefined>): string[] {
  return headers
    .flat()
    .filter((value): value is string => typeof value === "string")
    .flatMap((value) => value.match(/<[^<>\s]+>/g) ?? [])
    .map((id) => id.slice(1, -1).toLowerCase());
}

/**
 * The owner's own words in a reply: the quoted mail below ("On … wrote:", "> …", Outlook's
 * "From:" block, Gmail's "---------- Forwarded") is dropped.
 */
export function ownWords(body: string): string {
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  const kept: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^>/.test(trimmed)) continue;
    if (
      /^On .{3,200}wrote:$/i.test(trimmed) ||
      /^-{2,}\s*(Original Message|Forwarded message)/i.test(trimmed) ||
      /^_{5,}$/.test(trimmed) ||
      /^From:\s.+/i.test(trimmed) ||
      /^Sent from my /i.test(trimmed)
    ) {
      break;
    }
    kept.push(line);
  }
  return kept.join("\n").trim();
}

export type EmailDecision = "approved" | "rejected";

/**
 * "YES 482913", "ok 482913", "no 482913", "হ্যাঁ 482913"… The word must come first or right
 * before the code, so a reply that only quotes the code is not read as a decision.
 */
export function readDecision(text: string): { decision: EmailDecision; code: string } | null {
  const words = ownWords(text);
  const code = words.match(/\b(\d{6})\b/)?.[1];
  if (!code) return null;
  const head = words.slice(0, 200).toLowerCase();
  const yes = /(^|[^\p{L}])(yes|ok|okay|approve|approved|allow|haan|हाँ|हां|হ্যাঁ|হ্যা)([^\p{L}]|$)/u;
  const no = /(^|[^\p{L}])(no|reject|rejected|deny|denied|stop|nahi|nahin|नहीं|না)([^\p{L}]|$)/u;
  const isYes = yes.test(head);
  const isNo = no.test(head);
  // Both or neither: not a clear answer, so nothing happens.
  if (isYes === isNo) return null;
  return { decision: isYes ? "approved" : "rejected", code };
}

/** Only the desktop may decide these; an email "OK" does nothing for them. */
export function needsDesktop(approval: Pick<ApprovalRequest, "permissionCategory" | "category">) {
  if (approval.permissionCategory && isSensitive(approval.permissionCategory)) return true;
  // Money and outgoing messages are sensitive whatever tool raised them.
  return approval.category === "payment" || approval.category === "message";
}

const CODE_TTL_MS = 30 * 60_000;

/**
 * One-time approval codes. Kept only in memory and only as a hash: a restart makes every code
 * in old mails stop working, which is the safe direction.
 */
export class ApprovalCodes {
  readonly #codes = new Map<string, { approvalId: string; expiresAt: number }>();
  readonly #now: () => number;
  readonly #ttl: number;

  constructor(now: () => number = Date.now, ttlMs = CODE_TTL_MS) {
    this.#now = now;
    this.#ttl = ttlMs;
  }

  issue(approvalId: string): string {
    this.#sweep();
    let code = "";
    do code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    while (this.#codes.has(hash(code)));
    this.#codes.set(hash(code), { approvalId, expiresAt: this.#now() + this.#ttl });
    return code;
  }

  /** The approval this code belongs to, once: using it removes it. Null when unknown or expired. */
  use(code: string): string | null {
    this.#sweep();
    const key = hash(code);
    const entry = this.#codes.get(key);
    if (!entry) return null;
    this.#codes.delete(key);
    return entry.approvalId;
  }

  /** A decided or expired approval's code stops working too. */
  forget(approvalId: string): void {
    for (const [key, entry] of this.#codes)
      if (entry.approvalId === approvalId) this.#codes.delete(key);
  }

  #sweep(): void {
    const now = this.#now();
    for (const [key, entry] of this.#codes) if (entry.expiresAt <= now) this.#codes.delete(key);
  }
}

function hash(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

/**
 * What may go in a mail about an approval: its own title, details and amount (what the owner
 * is being asked), never file contents, keys or the technical command, and never too long.
 */
export function mailSafe(text: string, limit = 1_500): string {
  const cleaned = text
    // Anything that looks like a key or token is hidden.
    .replace(/\b(sk|pk|rk|gsk|xai|ghp|gho|github_pat|AIza)[-_A-Za-z0-9]{12,}/g, "[hidden]")
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{12,}/gi, "$1 [hidden]")
    .replace(
      /\b(password|passwd|pwd|otp|pin|api[_ -]?key|secret|token)\s*[:=]\s*\S+/gi,
      "$1: [hidden]",
    );
  return cleaned.length > limit ? `${cleaned.slice(0, limit - 1)}…` : cleaned;
}
