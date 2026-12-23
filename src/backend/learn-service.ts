import { basename } from "node:path";
import type { LearnStart, LearnState, LearnStep, LearnWindow } from "../shared/learn";
import { addTeachStep, safeTypedValue, type TeachStep } from "../shared/teach";
import type { StopWatching, WatchFolder } from "./folder-watch";

export interface LearnPorts {
  /** Notes the owner's own steps in the app's browser pane; the answer ends it. */
  browser: (onStep: (step: TeachStep) => void) => () => void;
  /** The desktop helper; null where there is none. */
  desktop: () => {
    request(body: Record<string, unknown>): Promise<Record<string, unknown>>;
  } | null;
  watchFolder: WatchFolder;
  pollMs?: number;
}

/**
 * Other browsers cannot say in every language whether a window is private, and password keepers
 * hold nothing but secrets: neither can be picked, and neither is read if it is in front.
 */
const NEVER =
  /^(?:chrome|msedge|firefox|brave|opera|vivaldi|arc|safari|iexplore|tor|librewolf|waterfox|chromium|zen|keepass\w*|1password|bitwarden|lastpass|dashlane|enpass|nordpass|protonpass|credentialuibroker|consent|logonui|sahkarmi)$/i;
const SECRET =
  /pass(?:word|code|phrase)|passwort|kennwort|contrase|mot de passe|senha|wachtwoord|has[łl]o|парол|şifre|密码|パスワード|비밀번호|סיסמ|كلمة المرور|पासवर्ड|পাসওয়ার্ড|\b(?:otp|pin|cvv|cvc|2fa)\b|one.?time|sign.?in|log.?in|secret|token|card number/i;
const PRESSED = new Set([
  ...["Button", "MenuItem", "ListItem", "TabItem", "Hyperlink", "CheckBox", "RadioButton"],
  ...["SplitButton", "TreeItem"],
]);
const MAX_STEPS = 300;

interface Focus {
  pid: number;
  app: string;
  title: string;
  name: string;
  type: string;
  secret: boolean;
  value: string;
  first: string;
}

const short = (value: unknown, max = 80) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";

/** F8: one job shown once by the owner. It notes only between Start and Stop, never in a pause. */
export class LearnService {
  #session: {
    steps: LearnStep[];
    paused: boolean;
    pids: Map<number, string>;
    ends: StopWatching[];
    focus: Focus | null;
  } | null = null;

  constructor(private readonly ports: LearnPorts) {}

  async windows(): Promise<LearnWindow[]> {
    const reply = await this.ports.desktop()?.request({ op: "list_windows" });
    const seen = new Set<number>();
    return (Array.isArray(reply?.windows) ? reply.windows : []).flatMap((raw) => {
      const { pid, process, title, sahkarmi } = raw as Record<string, unknown>;
      const app = short(process);
      if (typeof pid !== "number" || !app || sahkarmi || NEVER.test(app) || seen.has(pid))
        return [];
      seen.add(pid);
      return [{ pid, app, title: short(title, 120) }];
    });
  }

  start({ windows, folder }: LearnStart): LearnState {
    this.stop();
    const session = {
      steps: [] as LearnStep[],
      paused: false,
      pids: new Map(
        windows.filter((window) => !NEVER.test(window.app)).map(({ pid, app }) => [pid, app]),
      ),
      ends: [] as StopWatching[],
      focus: null,
    };
    this.#session = session;
    session.ends.push(this.ports.browser((step) => this.#add(step)));
    if (folder) {
      session.ends.push(
        this.ports.watchFolder(folder, (paths) => {
          for (const path of paths) this.#add({ kind: "file", did: "saved", name: basename(path) });
        }),
      );
    }
    if (session.pids.size > 0) {
      let busy = false;
      const timer = setInterval(() => {
        if (busy) return;
        busy = true;
        void this.look()
          .catch(() => undefined)
          .finally(() => {
            busy = false;
          });
      }, this.ports.pollMs ?? 400);
      timer.unref?.();
      session.ends.push(() => clearInterval(timer));
    }
    return this.state();
  }

  state(): LearnState {
    const session = this.#session;
    return {
      on: session !== null,
      paused: session?.paused ?? false,
      count: session?.steps.length ?? 0,
      last: session?.steps.at(-1) ?? null,
    };
  }

  pause(paused: boolean): LearnState {
    if (this.#session) {
      if (paused) this.#leave();
      this.#session.paused = paused;
      this.#session.focus = null;
    }
    return this.state();
  }

  note(text: string): LearnState {
    const said = safeTypedValue(short(text, 120));
    if (said) this.#session?.steps.push({ kind: "note", text: said });
    return this.state();
  }

  stop(): LearnStep[] {
    const session = this.#session;
    if (!session) return [];
    if (!session.paused) this.#leave();
    this.#session = null;
    for (const end of session.ends) end();
    return session.steps;
  }

  #add(step: LearnStep): void {
    const session = this.#session;
    if (!session || session.paused || session.steps.length >= MAX_STEPS) return;
    addTeachStep(session.steps as TeachStep[], step as TeachStep);
  }

  /** What has the keyboard now, in the picked programs only; the helper says nothing of others. */
  async look(): Promise<void> {
    const session = this.#session;
    if (!session || session.paused) return;
    const reply = await this.ports
      .desktop()
      ?.request({ op: "focused", pids: [...session.pids.keys()] });
    if (this.#session !== session || session.paused || !reply) return;
    const pid = typeof reply.pid === "number" ? reply.pid : -1;
    const app = session.pids.get(pid);
    if (!app) return this.#leave();
    const name = short(reply.name);
    const title = short(reply.title, 120);
    const secret = reply.password === true || SECRET.test(`${name} ${title}`);
    const value = secret ? "" : short(reply.value, 200);
    const now = session.focus;
    if (now && now.pid === pid && now.name === name && now.title === title) {
      now.value = value;
      return;
    }
    this.#leave();
    if (title && title !== now?.title && !secret) {
      this.#add({ kind: "app", app, did: "window", name: title });
    }
    const type = short(reply.type, 30);
    session.focus = { pid, app, title, name, type, secret, value, first: value };
    if (name && !secret && PRESSED.has(type)) this.#add({ kind: "app", app, did: "press", name });
  }

  /** The field the owner leaves: what he put in it is one step. */
  #leave(): void {
    const session = this.#session;
    const left = session?.focus;
    if (!session || !left) return;
    session.focus = null;
    if (left.secret) {
      this.#add({ kind: "app", app: left.app, did: "type", name: left.name || "?", value: null });
    } else if (left.value !== left.first) {
      this.#add({
        kind: "app",
        app: left.app,
        did: "type",
        name: left.name || "?",
        value: safeTypedValue(left.value),
      });
    }
  }
}
