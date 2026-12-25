import { t } from "./i18n";
import {
  type BriefPhoneSettings,
  dayKey,
  type MorningBrief,
  morningBriefLines,
  readBriefPhone,
} from "./morning-brief";

const SENT_KEY = "sahkarmi.morningBrief.sent";

/** The brief as plain text for the phone: the card's title and its lines, nothing more. */
export function morningBriefText(
  brief: MorningBrief,
  time: (iso: string) => string,
  now = new Date(),
): string {
  const title = brief.title ?? (now.getHours() < 12 ? t("briefMorning") : t("briefDay"));
  const lines = morningBriefLines(brief, time).map((line) =>
    [line.mark, line.text, line.detail ? `(${line.detail})` : ""].filter(Boolean).join(" "),
  );
  return [title, ...lines].join("\n");
}

/** Due once a day, at or after the owner's time (a PC asleep at 8 sends it on waking). */
export function briefPhoneDue(settings: BriefPhoneSettings, now = new Date()): boolean {
  if (!settings.on) return false;
  const [hours, minutes] = settings.time.split(":").map(Number);
  const at = new Date(now);
  at.setHours(hours ?? 8, minutes ?? 0, 0, 0);
  // Not more than 12 hours late: a brief at night is no longer a morning brief.
  if (now < at || now.getTime() - at.getTime() > 12 * 60 * 60_000) return false;
  try {
    return localStorage.getItem(SENT_KEY) !== dayKey(now);
  } catch {
    return false;
  }
}

export function markBriefSent(now = new Date()): void {
  try {
    localStorage.setItem(SENT_KEY, dayKey(now));
  } catch {
    // Without storage nothing more is sent (briefPhoneDue reads false).
  }
}

let briefSending = false;
let briefNext = 0;
let briefWait = 5 * 60_000;

/**
 * Asked every minute. The day counts as sent only when a channel took it (F17); after a failure
 * the next try is 5 minutes away, then 10, then 20.
 */
export async function sendBriefWhenDue(
  send: () => Promise<readonly string[]>,
  settings = readBriefPhone(),
  now = new Date(),
): Promise<void> {
  if (briefSending || now.getTime() < briefNext || !briefPhoneDue(settings, now)) return;
  briefSending = true;
  const took = await send().catch(() => []);
  briefSending = false;
  if (took.length > 0) markBriefSent(now);
  briefNext = took.length > 0 ? 0 : now.getTime() + briefWait;
  briefWait = took.length > 0 ? 5 * 60_000 : briefWait * 2;
}
