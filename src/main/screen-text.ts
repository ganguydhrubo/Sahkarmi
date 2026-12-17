import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { join } from "node:path";
import { createInterface } from "node:readline";

/**
 * Reads the words on a screen picture with the text recognition built into Windows
 * (Windows.Media.Ocr: no download, no cost, about 0.1 s a picture). Hands-on Live re-reads the
 * screen whenever it changes, even while the owner is silent, so every coworker — including
 * models that cannot look at images — knows what is on screen. One hidden PowerShell process,
 * started on first use and closed when Live stops. Other systems return no text (macOS reading
 * is not wired yet).
 */
export interface ScreenTextReader {
  read(imagePath: string): Promise<string[]>;
  dispose(): Promise<void>;
}

const WINDOWS_SCRIPT = String.raw`
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Web.Extensions
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$json = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*'
} | Select-Object -First 1
function Await($operation, [Type]$type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
  $task.Wait() | Out-Null
  $task.Result
}
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
[Console]::Out.WriteLine($json.Serialize(@{ ready = ($null -ne $engine) }))
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $request = $json.DeserializeObject($line)
  $reply = @{ id = $request.id; lines = @() }
  try {
    $file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync([string]$request.path)) ([Windows.Storage.StorageFile])
    $stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    $decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
    $reply.lines = @($result.Lines | ForEach-Object { $_.Text })
    $stream.Dispose()
  } catch { $reply.error = $_.Exception.Message }
  [Console]::Out.WriteLine($json.Serialize($reply))
}
`;

class WindowsScreenText implements ScreenTextReader {
  #child: ChildProcessWithoutNullStreams | null = null;
  #ready: Promise<boolean> | null = null;
  readonly #pending = new Map<number, (lines: string[]) => void>();
  #nextId = 1;

  #start(): Promise<boolean> {
    this.#ready ??= new Promise<boolean>((resolve) => {
      const system = process.env.SystemRoot ?? "C:\\Windows";
      const child = spawn(
        join(system, "System32", "WindowsPowerShell", "v1.0", "powershell.exe"),
        ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", "-"],
        { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] },
      ) as ChildProcessWithoutNullStreams;
      this.#child = child;
      let started = false;
      const timer = setTimeout(() => {
        if (!started) resolve(false);
      }, 20_000);
      createInterface({ input: child.stdout }).on("line", (line) => {
        let message: Record<string, unknown>;
        try {
          message = JSON.parse(line.replace(/^\uFEFF/, ""));
        } catch {
          return;
        }
        if (!started && "ready" in message) {
          started = true;
          clearTimeout(timer);
          resolve(message.ready === true);
          return;
        }
        const done = this.#pending.get(Number(message.id));
        this.#pending.delete(Number(message.id));
        done?.(Array.isArray(message.lines) ? message.lines.map(String) : []);
      });
      child.on("exit", () => {
        this.#child = null;
        this.#ready = null;
        for (const done of this.#pending.values()) done([]);
        this.#pending.clear();
        if (!started) resolve(false);
      });
      child.stdin.write(`${WINDOWS_SCRIPT}\n`);
    });
    return this.#ready;
  }

  async read(imagePath: string): Promise<string[]> {
    if (!(await this.#start())) return [];
    const child = this.#child;
    if (!child) return [];
    const id = this.#nextId++;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.#pending.delete(id);
        resolve([]);
      }, 15_000);
      this.#pending.set(id, (lines) => {
        clearTimeout(timer);
        resolve(lines);
      });
      child.stdin.write(`${JSON.stringify({ id, path: imagePath })}\n`);
    });
  }

  async dispose(): Promise<void> {
    this.#child?.stdin.end();
    this.#child?.kill();
    this.#child = null;
    this.#ready = null;
  }
}

class NoScreenText implements ScreenTextReader {
  async read(): Promise<string[]> {
    return [];
  }
  async dispose(): Promise<void> {}
}

export function createScreenTextReader(
  platform: NodeJS.Platform = process.platform,
): ScreenTextReader {
  return platform === "win32" ? new WindowsScreenText() : new NoScreenText();
}

/** The text file sent with a Live phrase: what the screen said, read on this computer. */
export function screenTextNote(lines: string[], at: Date): string {
  const time = at.toTimeString().slice(0, 8);
  return [
    `Text on the owner's screen at ${time}, read on their computer (may be incomplete):`,
    "",
    ...lines.slice(0, 400),
  ].join("\n");
}
