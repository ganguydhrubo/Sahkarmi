import { type ChildProcessWithoutNullStreams, execFile, spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

/**
 * Spoken replies with the computer's own voices: Windows speech (the voices that come with the
 * system and its language packs) and macOS `say`. Nothing to download, starts in a fraction of
 * a second, and the owner can add free voices for more languages in the system's settings.
 * Sahkarmi's downloaded model voices remain for languages the system cannot speak.
 */
export interface OsVoice {
  /** Language codes ("en", "hi", "de"…) the system has a voice for. */
  languages(): Promise<string[]>;
  /** A WAV file of the text in that language, or null when no system voice fits. */
  speak(text: string, language: string, speed: number): Promise<Uint8Array | null>;
  dispose(): Promise<void>;
}

const WINDOWS_SCRIPT = String.raw`
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
Add-Type -AssemblyName System.Web.Extensions
$json = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$voices = @($synth.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object { $_.VoiceInfo })
[Console]::Out.WriteLine($json.Serialize(@{ ready = $true; cultures = @($voices | ForEach-Object { $_.Culture.Name }) }))
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $request = $json.DeserializeObject($line)
  $reply = @{ id = $request.id; ok = $true }
  try {
    $wanted = [string]$request.language
    $voice = $voices | Where-Object { $_.Culture.Name -eq $wanted -or $_.Culture.TwoLetterISOLanguageName -eq $wanted } | Select-Object -First 1
    if ($null -eq $voice) { $reply.ok = $false; $reply.error = "no voice" }
    else {
      $synth.SelectVoice($voice.Name)
      $synth.Rate = [int][Math]::Max(-10, [Math]::Min(10, ([double]$request.speed - 1) * 10))
      $synth.SetOutputToWaveFile([string]$request.out)
      $synth.Speak([string]$request.text)
      $synth.SetOutputToNull()
    }
  } catch { $reply.ok = $false; $reply.error = $_.Exception.Message }
  [Console]::Out.WriteLine($json.Serialize($reply))
}
`;

const POWERSHELL = join(
  process.env.SystemRoot ?? "C:\\Windows",
  "System32",
  "WindowsPowerShell",
  "v1.0",
  "powershell.exe",
);

/** Windows: one hidden PowerShell process with the system synthesizer, started on first use. */
class WindowsOsVoice implements OsVoice {
  #child: ChildProcessWithoutNullStreams | null = null;
  #ready: Promise<string[]> | null = null;
  #pending = new Map<number, (reply: Record<string, unknown>) => void>();
  #nextId = 1;
  #queue: Promise<unknown> = Promise.resolve();

  #start(): Promise<string[]> {
    this.#ready ??= this.#launch().catch((error) => {
      this.#ready = null;
      throw error;
    });
    return this.#ready;
  }

  async #launch(): Promise<string[]> {
    // From a file, not on the command line: Windows checks a long command before it lets the
    // program start, and the whole window stood still for 1.8 seconds meanwhile.
    const folder = await mkdtemp(join(tmpdir(), "sahkarmi-voice-"));
    const script = join(folder, "voice.ps1");
    await writeFile(script, WINDOWS_SCRIPT, "utf8");
    return new Promise<string[]>((resolve, reject) => {
      const child = spawn(
        POWERSHELL,
        [
          "-NoLogo",
          "-NoProfile",
          "-NonInteractive",
          "-ExecutionPolicy",
          "Bypass",
          // Standard input carries only requests.
          "-File",
          script,
        ],
        { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] },
      ) as ChildProcessWithoutNullStreams;
      this.#child = child;
      let ready = false;
      // Read once at the start, so it can go as soon as the program answers.
      const drop = () => void rm(folder, { recursive: true, force: true }).catch(() => undefined);
      const timer = setTimeout(() => {
        if (!ready) reject(new Error("The system voice did not start."));
      }, 20_000);
      createInterface({ input: child.stdout }).on("line", (line) => {
        let message: Record<string, unknown>;
        try {
          message = JSON.parse(line.replace(/^\uFEFF/, ""));
        } catch {
          return;
        }
        if (!ready && message.ready === true) {
          ready = true;
          drop();
          clearTimeout(timer);
          resolve(Array.isArray(message.cultures) ? message.cultures.map(String) : []);
          return;
        }
        const reply = this.#pending.get(Number(message.id));
        this.#pending.delete(Number(message.id));
        reply?.(message);
      });
      child.on("exit", () => {
        drop();
        this.#child = null;
        this.#ready = null;
        for (const reply of this.#pending.values()) reply({ ok: false, error: "stopped" });
        this.#pending.clear();
        if (!ready) reject(new Error("The system voice stopped."));
      });
    });
  }

  async languages(): Promise<string[]> {
    const cultures = await this.#start().catch(() => [] as string[]);
    return [
      ...new Set(cultures.map((culture) => culture.toLowerCase().split("-")[0] ?? "")),
    ].filter(Boolean);
  }

  speak(text: string, language: string, speed: number): Promise<Uint8Array | null> {
    const run = this.#queue.then(() => this.#speak(text, language, speed));
    this.#queue = run.catch(() => undefined);
    return run;
  }

  async #speak(text: string, language: string, speed: number): Promise<Uint8Array | null> {
    const available = await this.languages();
    if (!available.includes(language)) return null;
    const child = this.#child;
    if (!child) return null;
    const dir = await mkdtemp(join(tmpdir(), "sahkarmi-say-"));
    const out = join(dir, "reply.wav");
    try {
      const id = this.#nextId++;
      const reply = await new Promise<Record<string, unknown>>((resolve) => {
        this.#pending.set(id, resolve);
        child.stdin.write(`${JSON.stringify({ id, text, language, speed, out })}\n`);
      });
      if (reply.ok !== true) return null;
      return new Uint8Array(await readFile(out));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  async dispose(): Promise<void> {
    this.#child?.stdin.end();
    this.#child?.kill();
    this.#child = null;
    this.#ready = null;
  }
}

/** macOS: the built-in `say` command, one call per reply. */
class MacOsVoice implements OsVoice {
  #voices: Promise<Map<string, string>> | null = null;

  #list(): Promise<Map<string, string>> {
    this.#voices ??= new Promise((resolve) => {
      execFile("/usr/bin/say", ["-v", "?"], { timeout: 10_000 }, (error, stdout) => {
        const byLanguage = new Map<string, string>();
        if (!error) {
          for (const line of stdout.split("\n")) {
            const match = line.match(/^(.+?)\s{2,}([a-z]{2})[_-][A-Z]{2}/);
            const name = match?.[1]?.trim();
            const code = match?.[2];
            if (name && code && !byLanguage.has(code)) byLanguage.set(code, name);
          }
        }
        resolve(byLanguage);
      });
    });
    return this.#voices;
  }

  async languages(): Promise<string[]> {
    return [...(await this.#list()).keys()];
  }

  async speak(text: string, language: string, speed: number): Promise<Uint8Array | null> {
    const voice = (await this.#list()).get(language);
    if (!voice) return null;
    const dir = await mkdtemp(join(tmpdir(), "sahkarmi-say-"));
    const out = join(dir, "reply.wav");
    try {
      await new Promise<void>((resolve, reject) => {
        execFile(
          "/usr/bin/say",
          [
            "-v",
            voice,
            "-r",
            String(Math.round(180 * speed)),
            "-o",
            out,
            "--file-format=WAVE",
            "--data-format=LEI16@22050",
            "--",
            text,
          ],
          { timeout: 60_000 },
          (error) => (error ? reject(error) : resolve()),
        );
      });
      return new Uint8Array(await readFile(out));
    } catch {
      return null;
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  async dispose(): Promise<void> {}
}

class NoOsVoice implements OsVoice {
  async languages(): Promise<string[]> {
    return [];
  }
  async speak(): Promise<Uint8Array | null> {
    return null;
  }
  async dispose(): Promise<void> {}
}

export function createOsVoice(platform: NodeJS.Platform = process.platform): OsVoice {
  if (platform === "win32") return new WindowsOsVoice();
  if (platform === "darwin") return new MacOsVoice();
  return new NoOsVoice();
}
