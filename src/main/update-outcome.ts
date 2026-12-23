import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { UpdateFailure, UpdateLastTry, UpdateReason } from "../shared/ipc";

const text = (error: unknown): string =>
  error instanceof Error ? error.message : typeof error === "string" ? error : "";

/** Why an update step failed, read from the raw error in one place (A15 point 1). */
export function updateReason(error: unknown): UpdateReason {
  const words = `${text(error)} ${codeOf(error) ?? ""}`;
  if (/sha512|checksum/i.test(words)) return "checksum";
  if (
    /ENOTFOUND|EAI_AGAIN|ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|getaddrinfo|ECONNRESET|ECONNREFUSED|ERR_CONNECTION|ERR_NETWORK|socket hang up/i.test(
      words,
    )
  )
    return "no-internet";
  if (/\b50[0-4]\b|Gateway Time-?out|Bad Gateway|Service Unavailable/i.test(words))
    return "server-busy";
  if (/ETIMEDOUT|ERR_TIMED_OUT|timeout|timed out|cancelled/i.test(words)) return "timeout";
  if (/\b(403|429)\b|rate limit/i.test(words)) return "rate-limit";
  if (/\b404\b|Cannot find .*latest/i.test(words)) return "not-found";
  if (/ENOSPC|no space left|disk full/i.test(words)) return "disk-full";
  if (/\bEPERM\b|\bEBUSY\b|operation not permitted|resource busy|locked/i.test(words))
    return "file-in-use";
  if (/signature|codesign/i.test(words)) return "signature";
  return "other";
}

function codeOf(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : null;
}

/**
 * The kind of error as one short word (the HTTP status or the error's own code), never its text:
 * a text can hold a path or an address.
 */
export function updateErrorClass(error: unknown): string | null {
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  if (typeof status === "number" && status >= 100 && status < 600) return `http-${status}`;
  const words = text(error);
  const http = words.match(/\b(?:HttpError:|status(?: code)?:?)\s*([1-5]\d\d)\b/i)?.[1];
  if (http) return `http-${http}`;
  const code = codeOf(error) ?? words.match(/\b(?:E[A-Z]{4,20}|ERR_[A-Z_]{3,36})\b/)?.[0];
  if (code && /^[A-Z][A-Z0-9_]{2,40}$/.test(code)) return code.toLowerCase().replaceAll("_", "-");
  return null;
}

export function updateFailure(where: UpdateFailure["where"], error: unknown): UpdateFailure {
  const kind = updateErrorClass(error);
  return { where, reason: updateReason(error), ...(kind ? { kind } : {}) };
}

/** What the installer's exit code means; null when the helper left no result at all. */
export function installReason(code: number | null): UpdateReason {
  if (code === null) return "install-did-not-start";
  if (code === 2) return "file-in-use";
  if (code === 112) return "disk-full";
  return "installer-code";
}

/** Kept beside the attempt: when the update was downloaded, and how the last try ended. */
export interface UpdateRecord {
  downloaded?: { version: string; at: string; language: string };
  last?: UpdateLastTry;
  /** The version already counted as found. */
  found?: string;
}

export interface UpdateRecordStore {
  read(): UpdateRecord;
  write(record: UpdateRecord): void;
}

export function fileUpdateRecordStore(dir: string): UpdateRecordStore {
  const file = join(dir, "update-record.json");
  return {
    read() {
      try {
        const parsed = JSON.parse(readFileSync(file, "utf8")) as UpdateRecord;
        return parsed && typeof parsed === "object" ? parsed : {};
      } catch {
        return {};
      }
    },
    write(record) {
      mkdirSync(dir, { recursive: true });
      writeFileSync(file, JSON.stringify(record));
    },
  };
}
