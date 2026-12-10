import { randomUUID } from "node:crypto";
import { join } from "node:path";
import type { VaultImportResult, VaultLogin, VaultMatch } from "../shared/ipc";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";
import type { SecretCodec } from "./secret-store";

/**
 * Saved logins for coworkers' sign-in pages. Each login is tied to one website address; the
 * login ID and password are locked with Windows' own encryption (DPAPI: only this Windows user
 * on this PC can open them) and never leave the main process: not to the screen, not to a
 * coworker, not to the chat. When a coworker asks for a password on a site with a saved login,
 * the owner's secure-input card offers "Fill from vault"; one click types it into the page.
 */

const FILE = "login-vault.json";
export const MAX_VAULT_LOGINS = 500;
const MAX_FIELD = 1_000;

interface StoredLogin {
  id: string;
  origin: string;
  label: string;
  username: string;
  password: string;
  createdAt: string;
  lastUsedAt: string | null;
  /** Coworkers this login was filled in for, latest last: the site may still have them signed in. */
  usedBy?: string[];
}

/** How many coworkers each login remembers. */
const MAX_USED_BY = 20;

interface VaultFile {
  v: 1;
  logins: StoredLogin[];
}

/** "https://www.example.com/login" or "example.com" → "https://www.example.com"; null if not a site. */
export function loginOrigin(address: string): string | null {
  const text = address.trim();
  if (!text) return null;
  try {
    const parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (!parsed.hostname.includes(".") && parsed.hostname !== "localhost") return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/** The same site with or without "www.": the only looseness allowed when matching a page. */
function sameSite(saved: string, page: string): boolean {
  if (saved === page) return true;
  const strip = (origin: string) => origin.replace(/^(https?:\/\/)www\./, "$1");
  return strip(saved) === strip(page);
}

/** "rahul.sharma@gmail.com" → "ra•••@gmail.com": enough to tell two logins apart. */
export function usernameHint(username: string): string {
  if (!username) return "";
  const at = username.indexOf("@");
  if (at > 0) return `${username.slice(0, Math.min(2, at))}•••${username.slice(at)}`;
  return username.length <= 3 ? "•••" : `${username.slice(0, 2)}•••${username.slice(-1)}`;
}

/** Splits one CSV line (quotes and "" escapes), the way browsers and password apps export. */
function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim()));
}

/**
 * Logins from a CSV export of Chrome, Edge, Firefox, Bitwarden or 1Password: the columns are
 * found by name (url / login_uri / website, username / login_username, password / login_password).
 */
export function parseLoginCsv(
  text: string,
): Array<{ origin: string; label: string; username: string; password: string }> {
  const [header, ...rows] = csvRows(text.replace(/^﻿/, ""));
  if (!header) return [];
  const names = header.map((name) => name.trim().toLowerCase());
  const find = (...options: string[]) => names.findIndex((name) => options.includes(name));
  const urlAt = find("url", "login_uri", "website", "web site", "uri");
  const userAt = find("username", "login_username", "user name", "email", "login");
  const passAt = find("password", "login_password");
  const nameAt = find("name", "title");
  if (urlAt < 0 || passAt < 0) return [];
  const logins: Array<{ origin: string; label: string; username: string; password: string }> = [];
  for (const cells of rows) {
    const origin = loginOrigin(cells[urlAt] ?? "");
    const password = cells[passAt] ?? "";
    if (!origin || !password) continue;
    logins.push({
      origin,
      label: (nameAt >= 0 ? cells[nameAt] : "")?.trim() || new URL(origin).hostname,
      username: userAt >= 0 ? (cells[userAt] ?? "") : "",
      password,
    });
  }
  return logins;
}

export class LoginVault {
  readonly #file: JsonFile<VaultFile>;
  readonly #codec: SecretCodec;
  #logins: StoredLogin[] = [];

  constructor(userDataPath: string, codec: SecretCodec) {
    this.#file = new JsonFile(join(userDataPath, FILE), { recoverCorrupt: true });
    this.#codec = codec;
  }

  async initialize(): Promise<void> {
    const saved = await this.#file.read(() => ({ v: 1, logins: [] }), isVaultFile);
    this.#logins = saved.logins.filter(isStoredLogin);
  }

  /** False when Windows cannot lock secrets here: then nothing is saved at all. */
  get available(): boolean {
    return this.#codec.available;
  }

  list(): VaultLogin[] {
    return this.#logins.map((login) => this.#summary(login));
  }

  async save(input: {
    id?: string;
    address: string;
    label?: string;
    username?: string;
    password?: string;
  }): Promise<VaultLogin[]> {
    if (!this.available) {
      throw new Error("Windows cannot lock passwords on this PC right now, so nothing was saved.");
    }
    const origin = loginOrigin(input.address);
    if (!origin) throw new Error("Type the website address, for example https://mail.example.com.");
    const username = (input.username ?? "").slice(0, MAX_FIELD);
    const password = (input.password ?? "").slice(0, MAX_FIELD);
    const label = (input.label ?? "").trim().slice(0, 120) || new URL(origin).hostname;
    const existing = input.id ? this.#logins.find((login) => login.id === input.id) : undefined;
    if (existing) {
      existing.origin = origin;
      existing.label = label;
      // Empty boxes while editing keep what was saved.
      if (username) existing.username = this.#codec.seal(username);
      if (password) existing.password = this.#codec.seal(password);
    } else {
      if (!password) throw new Error("Type the password.");
      if (this.#logins.length >= MAX_VAULT_LOGINS) {
        throw new Error(`The vault holds up to ${MAX_VAULT_LOGINS} logins.`);
      }
      this.#logins.push({
        id: randomUUID(),
        origin,
        label,
        username: this.#codec.seal(username),
        password: this.#codec.seal(password),
        createdAt: new Date().toISOString(),
        lastUsedAt: null,
      });
    }
    await this.#save();
    return this.list();
  }

  async remove(id: string): Promise<VaultLogin[]> {
    const before = this.#logins.length;
    this.#logins = this.#logins.filter((login) => login.id !== id);
    if (this.#logins.length !== before) await this.#save();
    return this.list();
  }

  async importCsv(text: string): Promise<VaultImportResult> {
    if (!this.available) {
      throw new Error("Windows cannot lock passwords on this PC right now, so nothing was saved.");
    }
    const rows = parseLoginCsv(text.slice(0, 5_000_000));
    let added = 0;
    let skipped = 0;
    // Names are unlocked once, not once per row: a big file must not freeze the app.
    const known = new Set(
      this.#logins.map((login) => `${login.origin}\n${this.#codec.open(login.username)}`),
    );
    for (const row of rows) {
      const username = row.username.slice(0, MAX_FIELD);
      const duplicate = known.has(`${row.origin}\n${username}`);
      if (duplicate || this.#logins.length >= MAX_VAULT_LOGINS) {
        skipped += 1;
        continue;
      }
      this.#logins.push({
        id: randomUUID(),
        origin: row.origin,
        label: row.label.slice(0, 120),
        username: this.#codec.seal(username),
        password: this.#codec.seal(row.password.slice(0, MAX_FIELD)),
        createdAt: new Date().toISOString(),
        lastUsedAt: null,
      });
      known.add(`${row.origin}\n${username}`);
      added += 1;
    }
    if (added > 0) await this.#save();
    return { added, skipped, logins: this.list() };
  }

  /** Saved logins for the page a coworker is on (no secrets, only what the card shows). */
  matches(pageOrigin: string): (VaultMatch & { usedBy?: string[] })[] {
    return this.#logins
      .filter((login) => sameSite(login.origin, pageOrigin))
      .map((login) => ({
        id: login.id,
        label: login.label,
        usernameHint: usernameHint(this.#codec.open(login.username) ?? ""),
        usedBy: [...(login.usedBy ?? [])],
      }));
  }

  /**
   * The value to type, only for a page on the login's own site. Main process only: the caller
   * types it into the page and forgets it.
   */
  async valueFor(
    id: string,
    pageOrigin: string,
    field: "username" | "password",
    botId?: string,
  ): Promise<string | null> {
    const login = this.#logins.find((candidate) => candidate.id === id);
    if (!login || !sameSite(login.origin, pageOrigin)) return null;
    const value = this.#codec.open(field === "username" ? login.username : login.password);
    if (!value) return null;
    login.lastUsedAt = new Date().toISOString();
    if (botId) {
      login.usedBy = [...(login.usedBy ?? []).filter((id) => id !== botId), botId].slice(
        -MAX_USED_BY,
      );
    }
    await this.#save().catch(() => undefined);
    return value;
  }

  #summary(login: StoredLogin): VaultLogin {
    const username = this.#codec.open(login.username);
    return {
      id: login.id,
      origin: login.origin,
      label: login.label,
      usernameHint: username === null ? "" : usernameHint(username),
      // Sealed on another PC or Windows user: it is kept but cannot be used here.
      locked: username === null || this.#codec.open(login.password) === null,
      createdAt: login.createdAt,
      lastUsedAt: login.lastUsedAt,
    };
  }

  async #save(): Promise<void> {
    await this.#file.write({ v: 1, logins: this.#logins });
  }
}

function isStoredLogin(value: unknown): value is StoredLogin {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.origin === "string" &&
    typeof value.label === "string" &&
    typeof value.username === "string" &&
    typeof value.password === "string" &&
    typeof value.createdAt === "string"
  );
}

function isVaultFile(value: unknown): value is VaultFile {
  return isRecord(value) && value.v === 1 && Array.isArray(value.logins);
}
