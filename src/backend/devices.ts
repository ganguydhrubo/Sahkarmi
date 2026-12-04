import { execFile } from "node:child_process";
import { join } from "node:path";
import type { DeviceEvent, DeviceInfo, DeviceProblem, DevicesState } from "../shared/ipc";
import { JsonFile } from "./json-file";
import { isRecord } from "./protocol";

/**
 * Devices: what is plugged into this PC, which driver each one uses, and which ones are not
 * working. Read-only. It reads Windows' own device list (WMI: Win32_PnPEntity and
 * Win32_PnPSignedDriver) as the signed-in user, never as admin, and changes nothing.
 * Driver and firmware installs are not done here: Windows Update and the maker's own tools do
 * that, started by the owner.
 */

export const LIST_DEVICES_DESCRIPTION =
  "Read-only: list this PC's devices (printers, cameras, USB, Bluetooth, sound, display, network…) with their driver version and date, devices Windows reports as not working, and recent plug-ins and removals. Use it when the owner asks about a device or a device is not working. It changes nothing and never installs drivers.";
export const LIST_DEVICES_ALL_HELP =
  "true: include Windows' internal system devices too. Default: only the devices people know, and any with a problem.";

const HISTORY_FILE = "devices-history.json";
const MAX_EVENTS = 200;
const READ_TIMEOUT_MS = 45_000;

/** Classes the owner thinks of as "devices"; the rest (system plumbing) shows under "All". */
const MAIN_CLASSES = new Set(
  [
    "AudioEndpoint",
    "Battery",
    "Biometric",
    "Bluetooth",
    "Camera",
    "DiskDrive",
    "Display",
    "Image",
    "Keyboard",
    "Media",
    "Monitor",
    "Mouse",
    "Net",
    "Ports",
    "Printer",
    "PrintQueue",
    "SmartCardReader",
    "USB",
    "WPD",
  ].map((name) => name.toLowerCase()),
);

/** Windows' device problem codes (ConfigManagerErrorCode), in five plain groups. */
export function deviceProblem(code: number): DeviceProblem | null {
  if (!code) return null;
  if ([1, 18, 28, 39].includes(code)) return "no-driver";
  if ([22, 29].includes(code)) return "disabled";
  if ([14, 21].includes(code)) return "restart";
  if ([48, 52].includes(code)) return "blocked";
  return "not-working";
}

/** The quick reading for the background check: devices only, no drivers (about 1-2 s). */
export const DEVICE_QUICK_SCRIPT = [
  "$ErrorActionPreference = 'SilentlyContinue'",
  "$d = @(Get-CimInstance Win32_PnPEntity | Where-Object { $_.Present -ne $false } | Select-Object Name, PNPClass, Manufacturer, DeviceID, ConfigManagerErrorCode)",
  "[pscustomobject]@{ devices = $d; drivers = @() } | ConvertTo-Json -Depth 3 -Compress",
].join("; ");

/** The full reading, with drivers: plain JSON, dates as yyyy-MM-dd. */
export const DEVICE_SCRIPT = [
  "$ErrorActionPreference = 'SilentlyContinue'",
  "$d = @(Get-CimInstance Win32_PnPEntity | Where-Object { $_.Present -ne $false } | Select-Object Name, PNPClass, Manufacturer, DeviceID, ConfigManagerErrorCode)",
  "$s = @(Get-CimInstance Win32_PnPSignedDriver | Select-Object DeviceID, DriverVersion, @{n='DriverDate';e={ if ($_.DriverDate) { $_.DriverDate.ToString('yyyy-MM-dd') } }}, DriverProviderName, IsSigned, Signer)",
  "[pscustomobject]@{ devices = $d; drivers = $s } | ConvertTo-Json -Depth 3 -Compress",
].join("; ");

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** Joins the two lists into one entry per device. */
export function parseDeviceList(json: string): DeviceInfo[] {
  const raw = JSON.parse(json) as unknown;
  if (!isRecord(raw)) return [];
  const list = (value: unknown): unknown[] =>
    Array.isArray(value) ? value : value == null ? [] : [value];
  const drivers = new Map<string, Record<string, unknown>>();
  for (const driver of list(raw.drivers)) {
    if (isRecord(driver) && text(driver.DeviceID)) {
      drivers.set(text(driver.DeviceID).toUpperCase(), driver);
    }
  }
  const devices: DeviceInfo[] = [];
  for (const entry of list(raw.devices)) {
    if (!isRecord(entry)) continue;
    const id = text(entry.DeviceID);
    const name = text(entry.Name);
    if (!id || !name) continue;
    const className = text(entry.PNPClass);
    const code =
      typeof entry.ConfigManagerErrorCode === "number" ? entry.ConfigManagerErrorCode : 0;
    const driver = drivers.get(id.toUpperCase());
    devices.push({
      id,
      name,
      className,
      manufacturer: text(entry.Manufacturer) || null,
      main: MAIN_CLASSES.has(className.toLowerCase()),
      problem: deviceProblem(code),
      problemCode: code,
      driverVersion: text(driver?.DriverVersion) || null,
      driverDate: text(driver?.DriverDate) || null,
      driverProvider: text(driver?.DriverProviderName) || null,
      signed: typeof driver?.IsSigned === "boolean" ? driver.IsSigned : null,
      signer: text(driver?.Signer) || null,
    });
  }
  // Problems first, then the devices people know, then by name.
  return devices.sort(
    (a, b) =>
      Number(Boolean(b.problem)) - Number(Boolean(a.problem)) ||
      Number(b.main) - Number(a.main) ||
      a.name.localeCompare(b.name),
  );
}

/** What changed between two readings: plugged in, removed, broke, fixed. Main devices only. */
export function deviceChanges(
  before: readonly DeviceInfo[],
  after: readonly DeviceInfo[],
  at: string,
): DeviceEvent[] {
  const old = new Map(before.map((device) => [device.id, device]));
  const now = new Map(after.map((device) => [device.id, device]));
  const events: DeviceEvent[] = [];
  const event = (kind: DeviceEvent["kind"], device: DeviceInfo): DeviceEvent => ({
    at,
    kind,
    name: device.name,
    className: device.className,
    problem: device.problem,
  });
  for (const device of after) {
    const was = old.get(device.id);
    if (!was) {
      if (device.main) events.push(event("connected", device));
      if (device.problem) events.push(event("problem", device));
    } else if (device.problem && device.problem !== was.problem) {
      events.push(event("problem", device));
    } else if (!device.problem && was.problem) {
      events.push(event("fixed", device));
    }
  }
  for (const device of before) {
    if (!now.has(device.id) && device.main) events.push(event("removed", device));
  }
  return events;
}

/** quick: devices without drivers, for the background check. */
export type DeviceReader = (quick: boolean) => Promise<string>;

/** Windows: one PowerShell run, as the signed-in user, hidden, with a time limit. */
export function windowsDeviceReader(): DeviceReader {
  return (quick) =>
    new Promise((resolve, reject) => {
      const shell = join(
        process.env.SystemRoot ?? "C:\\Windows",
        "System32",
        "WindowsPowerShell",
        "v1.0",
        "powershell.exe",
      );
      execFile(
        shell,
        [
          "-NoProfile",
          "-NonInteractive",
          "-ExecutionPolicy",
          "Bypass",
          "-Command",
          quick ? DEVICE_QUICK_SCRIPT : DEVICE_SCRIPT,
        ],
        { windowsHide: true, timeout: READ_TIMEOUT_MS, maxBuffer: 32 * 1024 * 1024 },
        (error, stdout) => (error ? reject(error) : resolve(stdout)),
      );
    });
}

interface HistoryFile {
  v: 1;
  events: DeviceEvent[];
}

export class DeviceService {
  readonly #reader: DeviceReader | null;
  readonly #history: JsonFile<HistoryFile>;
  readonly #now: () => Date;
  #events: DeviceEvent[] = [];
  #last: DeviceInfo[] | null = null;
  #checkedAt: string | null = null;
  #reading: Promise<DeviceInfo[]> | null = null;
  #readingQuick = false;
  #onProblem: ((events: DeviceEvent[]) => void) | null = null;
  #timer: ReturnType<typeof setInterval> | null = null;

  /** reader null: this OS is not supported yet (the screen says so). */
  constructor(userDataPath: string, reader: DeviceReader | null, now = () => new Date()) {
    this.#reader = reader;
    this.#history = new JsonFile(join(userDataPath, HISTORY_FILE), { recoverCorrupt: true });
    this.#now = now;
  }

  get supported(): boolean {
    return this.#reader !== null;
  }

  async initialize(): Promise<void> {
    const saved = await this.#history.read(
      () => ({ v: 1, events: [] }),
      (value): value is HistoryFile =>
        isRecord(value) && value.v === 1 && Array.isArray(value.events),
    );
    this.#events = saved.events.filter(isDeviceEvent).slice(-MAX_EVENTS);
  }

  /** Called with new problems found by a check (not the first reading). */
  onProblem(listener: ((events: DeviceEvent[]) => void) | null): void {
    this.#onProblem = listener;
  }

  /** The current list, read now (one reading at a time; callers share it). */
  async refresh(quick = false): Promise<DevicesState> {
    if (!this.#reader) return this.state();
    // A full reading asked while a quick one runs waits for it, then reads fully: the quick
    // one has no driver details.
    while (this.#reading && this.#readingQuick && !quick) {
      await this.#reading.catch(() => undefined);
    }
    if (!this.#reading) {
      this.#readingQuick = quick;
      this.#reading = this.#read(quick).finally(() => {
        this.#reading = null;
      });
    }
    await this.#reading;
    return this.state();
  }

  /**
   * Background check: a quick reading now and then, so plug-ins, removals and new problems
   * are noticed. Off when the Devices feature is off. Never overlaps a reading.
   */
  startWatching(firstAfterMs: number, everyMs: number, enabled: () => boolean = () => true): void {
    if (!this.#reader || this.#timer) return;
    const check = () => {
      if (enabled()) void this.refresh(true).catch(() => undefined);
    };
    const first = setTimeout(() => {
      check();
      this.#timer = setInterval(check, everyMs);
      this.#timer.unref?.();
    }, firstAfterMs);
    first.unref?.();
    this.#timer = first as unknown as ReturnType<typeof setInterval>;
  }

  stopWatching(): void {
    if (this.#timer) {
      clearTimeout(this.#timer as unknown as ReturnType<typeof setTimeout>);
      clearInterval(this.#timer);
    }
    this.#timer = null;
  }

  /** The last reading without reading again; null devices before the first one. */
  state(): DevicesState {
    return {
      supported: this.supported,
      checkedAt: this.#checkedAt,
      devices: this.#last ? [...this.#last] : null,
      history: [...this.#events].reverse(),
    };
  }

  async #read(quick: boolean): Promise<DeviceInfo[]> {
    const reader = this.#reader;
    if (!reader) return [];
    let devices = parseDeviceList(await reader(quick));
    if (quick && this.#last) {
      // A quick reading has no drivers: keep the ones already known.
      const known = new Map(this.#last.map((device) => [device.id, device]));
      devices = devices.map((device) => {
        const was = known.get(device.id);
        return was
          ? {
              ...device,
              driverVersion: was.driverVersion,
              driverDate: was.driverDate,
              driverProvider: was.driverProvider,
              signed: was.signed,
              signer: was.signer,
            }
          : device;
      });
    }
    const at = this.#now().toISOString();
    if (this.#last) {
      const changes = deviceChanges(this.#last, devices, at);
      if (changes.length) {
        this.#events = [...this.#events, ...changes].slice(-MAX_EVENTS);
        await this.#history.write({ v: 1, events: this.#events });
        const problems = changes.filter((change) => change.kind === "problem");
        if (problems.length) this.#onProblem?.(problems);
      }
    }
    this.#last = devices;
    this.#checkedAt = at;
    return devices;
  }
}

function isDeviceEvent(value: unknown): value is DeviceEvent {
  return (
    isRecord(value) &&
    typeof value.at === "string" &&
    typeof value.kind === "string" &&
    typeof value.name === "string"
  );
}

/** The short summary a coworker gets: problems and main devices, never the whole plumbing. */
export function devicesForCoworker(state: DevicesState, includeAll: boolean): string {
  if (!state.supported) return "Device reading is available on Windows only for now.";
  const devices = state.devices ?? [];
  const shown = devices.filter((device) => includeAll || device.main || device.problem);
  const problems = devices.filter((device) => device.problem);
  return JSON.stringify({
    checkedAt: state.checkedAt,
    problemCount: problems.length,
    devices: shown.slice(0, 150).map((device) => ({
      name: device.name,
      kind: device.className,
      maker: device.manufacturer,
      problem: device.problem,
      windowsProblemCode: device.problemCode || undefined,
      driver: device.driverVersion
        ? `${device.driverVersion}${device.driverDate ? ` (${device.driverDate})` : ""}${device.driverProvider ? ` by ${device.driverProvider}` : ""}`
        : null,
      signed: device.signed,
    })),
    recentChanges: state.history.slice(0, 20),
    note: "Read-only. To fix a driver, tell the owner what to do (Windows Update, Device Manager or the maker's website); never install drivers yourself.",
  });
}
