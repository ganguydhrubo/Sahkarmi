import { desktopCapturer, screen } from "electron";

/**
 * Hands-on Live's screen watcher. While Live is on it looks at the main display about once a
 * second (slower on modest computers), notes when the picture really changed, and keeps the
 * latest frame. When the owner speaks or types in Live, the frame goes to the coworker as an
 * image (models that read images see it; others get a file). Nothing is stored on disk and the
 * watcher stops completely when Live is off.
 */

/** A 32×18 grey thumbnail: cheap to compare, enough to tell a real change from a cursor blink. */
const SIGNATURE_WIDTH = 32;
const SIGNATURE_HEIGHT = 18;
/** Mean grey difference (0–255) above which the screen counts as changed. */
const CHANGE_THRESHOLD = 2.5;

export interface ScreenWatchOptions {
  intervalMs: number;
  /** The frame's width sent to the coworker; height follows the screen's shape. */
  frameWidth: number;
  /** Reads the words on screen after each real change (see screen-text.ts). */
  readText?: (jpeg: Buffer) => Promise<string[]>;
  capture?: (width: number, height: number) => Promise<Electron.NativeImage | null>;
  /** The main display's size; Electron's when left out (tests pass one). */
  displaySize?: () => { width: number; height: number };
  now?: () => number;
}

export interface ScreenWatchStatus {
  on: boolean;
  /** When the screen last changed (ms since epoch), or null before the first look. */
  changedAt: number | null;
  /** Frames looked at since Live started. */
  looks: number;
}

/** Grey levels of the first `pixels` pixels of a BGRA bitmap. */
export function signatureOf(bitmap: Buffer, pixels: number): Uint8Array {
  const grey = new Uint8Array(pixels);
  for (let i = 0; i < pixels; i += 1) {
    const o = i * 4;
    grey[i] = Math.round(
      0.114 * (bitmap[o] ?? 0) + 0.587 * (bitmap[o + 1] ?? 0) + 0.299 * (bitmap[o + 2] ?? 0),
    );
  }
  return grey;
}

export function signatureDistance(left: Uint8Array, right: Uint8Array): number {
  if (left.length !== right.length || left.length === 0) return Number.POSITIVE_INFINITY;
  let sum = 0;
  for (let i = 0; i < left.length; i += 1) sum += Math.abs((left[i] ?? 0) - (right[i] ?? 0));
  return sum / left.length;
}

async function captureMainDisplay(
  width: number,
  height: number,
): Promise<Electron.NativeImage | null> {
  const primary = screen.getPrimaryDisplay();
  const sources = await desktopCapturer.getSources({
    types: ["screen"],
    thumbnailSize: { width, height },
  });
  const source =
    sources.find((candidate) => candidate.display_id === String(primary.id)) ?? sources[0];
  return source && !source.thumbnail.isEmpty() ? source.thumbnail : null;
}

export class ScreenWatch {
  readonly #options: ScreenWatchOptions;
  readonly #now: () => number;
  #timer: NodeJS.Timeout | null = null;
  #busy = false;
  #frame: Electron.NativeImage | null = null;
  #signature: Uint8Array | null = null;
  #sentSignature: Uint8Array | null = null;
  #changedAt: number | null = null;
  #looks = 0;
  /** The screen's words as last read, and when; refreshed after changes, even in silence. */
  #text: { lines: string[]; at: number } | null = null;
  #sentTextAt = 0;
  #reading = false;
  #lastReadAt = Number.NEGATIVE_INFINITY;

  constructor(options: ScreenWatchOptions) {
    this.#options = options;
    this.#now = options.now ?? Date.now;
  }

  status(): ScreenWatchStatus {
    return { on: this.#timer !== null, changedAt: this.#changedAt, looks: this.#looks };
  }

  start(): ScreenWatchStatus {
    if (this.#timer) return this.status();
    this.#timer = setInterval(() => void this.look(), this.#options.intervalMs);
    void this.look();
    return this.status();
  }

  /** Stops looking and lets go of the last frame. */
  stop(): ScreenWatchStatus {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
    this.#frame = null;
    this.#signature = null;
    this.#sentSignature = null;
    this.#changedAt = null;
    this.#looks = 0;
    this.#text = null;
    this.#sentTextAt = 0;
    return this.status();
  }

  /** One look at the screen; a look still running is not doubled. */
  async look(): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    try {
      const { width, height } = this.#options.displaySize?.() ?? screen.getPrimaryDisplay().size;
      const frameWidth = Math.min(this.#options.frameWidth, width);
      const frameHeight = Math.max(1, Math.round((height / width) * frameWidth));
      const capture = this.#options.capture ?? captureMainDisplay;
      const image = await capture(frameWidth, frameHeight);
      if (!image) return;
      const small = image.resize({ width: SIGNATURE_WIDTH, height: SIGNATURE_HEIGHT });
      const signature = signatureOf(small.toBitmap(), SIGNATURE_WIDTH * SIGNATURE_HEIGHT);
      this.#looks += 1;
      if (!this.#signature || signatureDistance(signature, this.#signature) > CHANGE_THRESHOLD) {
        this.#changedAt = this.#now();
      }
      this.#signature = signature;
      this.#frame = image;
      this.#maybeReadText(image);
    } catch {
      // A failed look (screen locked, permission missing) just waits for the next one.
    } finally {
      this.#busy = false;
    }
  }

  /** Re-reads the screen's words after a change: never two at once, at most every 2.5 s. */
  #maybeReadText(image: Electron.NativeImage): void {
    const read = this.#options.readText;
    if (!read || this.#reading || !this.#timer) return;
    const changed = this.#changedAt ?? 0;
    if (this.#text && this.#text.at >= changed) return;
    if (this.#now() - this.#lastReadAt < 2_500) return;
    this.#reading = true;
    this.#lastReadAt = this.#now();
    const startedAt = this.#now();
    void read(image.toJPEG(85))
      .then((lines) => {
        if (this.#timer) this.#text = { lines, at: startedAt };
      })
      .catch(() => undefined)
      .finally(() => {
        this.#reading = false;
      });
  }

  /** The screen's words read since the last ones sent; null when unchanged or not read yet. */
  takeText(): { lines: string[]; at: number } | null {
    if (!this.#text || this.#text.lines.length === 0 || this.#text.at <= this.#sentTextAt)
      return null;
    this.#sentTextAt = this.#text.at;
    return this.#text;
  }

  /**
   * The latest frame as JPEG, unless it is the same picture the coworker already got
   * (`force` sends it anyway). Marks it as sent.
   */
  takeFrame(force = false): Buffer | null {
    if (!this.#frame || !this.#signature) return null;
    const same =
      this.#sentSignature !== null &&
      signatureDistance(this.#signature, this.#sentSignature) <= CHANGE_THRESHOLD;
    if (same && !force) return null;
    this.#sentSignature = this.#signature;
    return this.#frame.toJPEG(72);
  }
}
