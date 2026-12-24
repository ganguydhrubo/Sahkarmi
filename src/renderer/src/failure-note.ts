import { SIGN_IN_ENDED, type TurnErrorReason } from "../../shared/turn-failure";
import { t } from "./i18n";
import { FAIL_WHY_KEYS } from "./i18n-failure";
import { serviceSentence } from "./service-sentences";

/** What an error note shows: plain words, and the raw text only when the person asks for it. */
export interface FailureNote {
  body: string;
  details?: string;
}

/** Words only a program would write: error codes, field_names, stack lines, JSON. */
const TECHNICAL =
  /\b(?:Type|Range|Syntax|Reference)Error\b|\b[a-z]+(?:_[a-z0-9]+)+\b|\binternal (?:server )?error\b|\bundefined\b|\bnull\b|\bat .+:\d+|\{\s*"|\b0x[0-9a-f]+\b|\b(?:RPC|stderr|stdout|exit code|status code)\b/i;

/** ENOENT, ECONNRESET: capitals only, or "empty" and "every" would count too. */
const ERROR_CODE = /\bE[A-Z]{4,}\b/;

/** Electron puts its own words before an error from the main process. */
const IPC_PREFIX = /^Error invoking remote method '[^']+':\s*(?:\w*Error:\s*)?/;

/**
 * Every error a person sees says what happened in plain words (A9 point 6). A known reason gives
 * its line; a sentence Sahkarmi wrote for people stays; anything technical becomes one plain line.
 */
export function failureNote(error: unknown, reason?: TurnErrorReason): FailureNote {
  const raw = (error instanceof Error ? error.message : String(error))
    .replace(IPC_PREFIX, "")
    .trim();
  if (reason) return { body: t(FAIL_WHY_KEYS[reason]), ...(raw ? { details: raw } : {}) };
  if (raw === SIGN_IN_ENDED) return { body: t("connectSignInEnded") };
  const known = serviceSentence(raw);
  if (known) return { body: known };
  // A web address may hold any word; it does not make a sentence technical.
  const words = raw.replace(/https?:\/\/\S+/g, "");
  if (raw && !TECHNICAL.test(words) && !ERROR_CODE.test(words)) return { body: raw };
  return { body: t("failInside"), ...(raw ? { details: raw } : {}) };
}

/** The same for a place with room for one line only. */
export function errorText(error: unknown): string {
  return failureNote(error).body;
}
