import type { spawn } from "node:child_process";
import { MuseConnection } from "./muse-connection";
import { getString, isRecord } from "./protocol";

/**
 * The person signs in to Muse Code themselves, on Meta's own page (RFC 8628 device code: Meta's
 * `account/loginStart` gives a link and a code, `account/loginCompleted` says how it ended). The
 * sign-in runs on its own host started with `--disable-shell --disable-write`, so nothing can act
 * while it is open. Sahkarmi only relays the link and the code; it never sees the account's token,
 * and the token is only ever used by Meta's own program (Meta's terms, section 3.2).
 */

export type MuseSignInOutcome =
  | { kind: "signed-in"; label: string | null }
  | { kind: "ended"; outcome: string };

export interface MuseSignInOptions {
  executable: string;
  cwd: string;
  env?: NodeJS.ProcessEnv;
  spawnImpl?: typeof spawn;
  /** Shown to the person: Meta's page and the code to enter there. */
  onCode: (verificationUrl: string, userCode: string) => void;
  /** A scrubbed stderr line, for the app log. */
  onDiagnostic?: (line: string) => void;
  version?: string;
  /** How long the person has to finish on Meta's page. */
  timeoutMs?: number;
}

export class MuseSignIn {
  readonly #options: MuseSignInOptions;
  readonly #connection: MuseConnection;
  #finish: ((outcome: MuseSignInOutcome) => void) | null = null;

  constructor(options: MuseSignInOptions) {
    this.#options = options;
    this.#connection = new MuseConnection({
      executable: options.executable,
      cwd: options.cwd,
      serve: { signInOnly: true },
      env: options.env,
      spawnImpl: options.spawnImpl,
    });
  }

  /** The arguments the sign-in host is started with. */
  get args(): string[] {
    return this.#connection.args;
  }

  /** Signed in already, or after the person finished on Meta's page; the host then stops. */
  async run(): Promise<MuseSignInOutcome> {
    const connection = this.#connection;
    if (this.#options.onDiagnostic) connection.on("diagnostic", this.#options.onDiagnostic);
    const ended = new Promise<MuseSignInOutcome>((resolve) => {
      this.#finish = resolve;
    });
    connection.on("notification", (method, params) => {
      if (method !== "account/loginCompleted") return;
      const outcome = getString(params, "outcome") ?? "failed";
      if (outcome !== "granted") this.#finish?.({ kind: "ended", outcome });
      else void this.#readLabel().then((label) => this.#finish?.({ kind: "signed-in", label }));
    });
    connection.once("exit", () => this.#finish?.({ kind: "ended", outcome: "failed" }));
    connection.start();
    try {
      await connection.call("initialize", {
        clientInfo: { name: "sahkarmi", title: "Sahkarmi", version: this.#options.version ?? "0" },
        capabilities: { experimentalApi: true, userInputDialogs: false },
      });
      connection.notify("initialized");
      const state = await connection.call<Record<string, unknown>>("account/read");
      if (getString(state, "state") === "accountLogin") {
        return { kind: "signed-in", label: getString(state, "label") };
      }
      const started = await connection.call<Record<string, unknown>>("account/loginStart", {
        type: "deviceCode",
      });
      const url = getString(started, "verificationUrl");
      const code = getString(started, "userCode");
      if (!url || !code || !/^https:\/\//i.test(url)) {
        throw new Error("Muse Code did not give a sign-in link. Try Connect again.");
      }
      this.#options.onCode(url, code);
      const timeout = new Promise<MuseSignInOutcome>((resolve) => {
        const timer = setTimeout(
          () => resolve({ kind: "ended", outcome: "expired" }),
          this.#options.timeoutMs ?? 10 * 60_000,
        );
        timer.unref?.();
      });
      const outcome = await Promise.race([ended, timeout]);
      if (outcome.kind === "ended" && outcome.outcome === "expired") {
        await connection.call("account/loginCancel").catch(() => undefined);
      }
      return outcome;
    } finally {
      await connection.stop().catch(() => undefined);
    }
  }

  /** Abandons the device code (Meta's account/loginCancel), then stops the host. */
  async cancel(): Promise<void> {
    if (this.#connection.running) {
      await this.#connection.call("account/loginCancel", undefined, 5_000).catch(() => undefined);
    }
    this.#finish?.({ kind: "ended", outcome: "cancelled" });
    await this.#connection.stop().catch(() => undefined);
  }

  async #readLabel(): Promise<string | null> {
    try {
      const state = await this.#connection.call<Record<string, unknown>>("account/read");
      return isRecord(state) ? getString(state, "label") : null;
    } catch {
      return null;
    }
  }
}

/** Plain words for how a sign-in ended without an account. */
export function museSignInEndedMessage(outcome: string): string {
  switch (outcome) {
    case "denied":
      return "The Muse Code sign-in was declined on Meta's page. Press Connect to try again.";
    case "expired":
      return "The Muse Code sign-in code expired. Press Connect to get a new one.";
    case "cancelled":
      return "The Muse Code sign-in was cancelled.";
    default:
      return "The Muse Code sign-in did not finish. Press Connect to try again.";
  }
}
