import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * The keyboard shortcut that opens Hands-on from any app, and the stop key that works while
 * another app is in front. The shortcut can be changed or switched off; when another program
 * holds the keys, Sahkarmi says so instead of failing silently. The stop key is registered only
 * while Hands-on Live is on, and is never Esc on its own (that would take Esc from every app) nor
 * Cmd+Option+Esc (Force Quit on a Mac).
 */
export interface ShortcutSettings {
  accelerator: string;
  enabled: boolean;
}

export interface ShortcutState extends ShortcutSettings {
  /** The keys are held by Sahkarmi now. */
  registered: boolean;
  /** Plain words when the keys could not be taken. */
  problem: string | null;
  /** The stop key used while Live is on. */
  stopAccelerator: string;
}

export interface GlobalShortcutLike {
  register(accelerator: string, callback: () => void): boolean;
  unregister(accelerator: string): void;
  isRegistered(accelerator: string): boolean;
}

export function defaultShortcut(platform: NodeJS.Platform = process.platform): string {
  return platform === "darwin" ? "Command+Alt+Space" : "Control+Alt+Space";
}

export function stopShortcut(platform: NodeJS.Platform = process.platform): string {
  return platform === "darwin" ? "Command+Alt+." : "Control+Alt+.";
}

const MODIFIERS = new Set([
  "command",
  "cmd",
  "control",
  "ctrl",
  "commandorcontrol",
  "cmdorctrl",
  "alt",
  "option",
  "altgr",
  "shift",
  "super",
  "meta",
]);

/** A shortcut needs at least one modifier and exactly one other key. */
export function isUsableAccelerator(accelerator: string): boolean {
  const parts = accelerator.split("+").map((part) => part.trim().toLowerCase());
  if (parts.some((part) => !part)) return false;
  const keys = parts.filter((part) => !MODIFIERS.has(part));
  const modifiers = parts.filter((part) => MODIFIERS.has(part));
  return keys.length === 1 && modifiers.length >= 1 && new Set(parts).size === parts.length;
}

export class HandsOnShortcut {
  readonly #file: string;
  readonly #shortcuts: GlobalShortcutLike;
  readonly #platform: NodeJS.Platform;
  readonly #onOpen: () => void;
  readonly #onStop: () => void;
  #settings: ShortcutSettings;
  #registered: string | null = null;
  #problem: string | null = null;
  #stopOn = false;

  constructor(options: {
    userDataPath: string;
    globalShortcut: GlobalShortcutLike;
    platform?: NodeJS.Platform;
    onOpen: () => void;
    onStop: () => void;
  }) {
    this.#platform = options.platform ?? process.platform;
    this.#file = join(options.userDataPath, "handson-shortcut.json");
    this.#shortcuts = options.globalShortcut;
    this.#onOpen = options.onOpen;
    this.#onStop = options.onStop;
    this.#settings = { accelerator: defaultShortcut(this.#platform), enabled: true };
  }

  async load(): Promise<ShortcutState> {
    try {
      const saved = JSON.parse(await readFile(this.#file, "utf8")) as Partial<ShortcutSettings>;
      if (typeof saved.accelerator === "string" && isUsableAccelerator(saved.accelerator)) {
        this.#settings.accelerator = saved.accelerator;
      }
      if (typeof saved.enabled === "boolean") this.#settings.enabled = saved.enabled;
    } catch {
      // First run: the default shortcut, switched on.
    }
    this.#apply();
    return this.state();
  }

  state(): ShortcutState {
    return {
      ...this.#settings,
      registered: this.#registered !== null,
      problem: this.#problem,
      stopAccelerator: stopShortcut(this.#platform),
    };
  }

  async set(change: Partial<ShortcutSettings>): Promise<ShortcutState> {
    if (change.accelerator !== undefined && !isUsableAccelerator(change.accelerator)) {
      throw new Error("Use one key with Ctrl, Alt, Shift or Cmd, for example Ctrl+Alt+Space.");
    }
    this.#settings = { ...this.#settings, ...change };
    this.#apply();
    await writeFile(this.#file, JSON.stringify(this.#settings));
    return this.state();
  }

  #apply(): void {
    if (this.#registered) this.#shortcuts.unregister(this.#registered);
    this.#registered = null;
    this.#problem = null;
    if (!this.#settings.enabled) return;
    const accelerator = this.#settings.accelerator;
    let ok = false;
    try {
      ok = this.#shortcuts.register(accelerator, () => this.#onOpen());
    } catch {
      ok = false;
    }
    if (ok) this.#registered = accelerator;
    else {
      this.#problem = `Another program already uses ${accelerator}. Choose other keys for Hands-on.`;
    }
  }

  /** While Live is on, the stop key works from any app; off again when Live ends. */
  setLive(on: boolean): void {
    const stop = stopShortcut(this.#platform);
    if (on && !this.#stopOn) {
      try {
        this.#stopOn = this.#shortcuts.register(stop, () => this.#onStop());
      } catch {
        this.#stopOn = false;
      }
    } else if (!on && this.#stopOn) {
      this.#shortcuts.unregister(stop);
      this.#stopOn = false;
    }
  }

  dispose(): void {
    if (this.#registered) this.#shortcuts.unregister(this.#registered);
    this.setLive(false);
    this.#registered = null;
  }
}
