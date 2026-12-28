import { type MicCapture, startMicCapture } from "./mic-capture";

export const DICTATION_SAMPLE_RATE = 16_000;

export interface SegmenterOptions {
  /** Silence this long after speech ends a phrase. */
  pauseMs?: number;
  /** A phrase is cut here even without a pause, so text keeps appearing. */
  maxMs?: number;
  /** Phrases shorter than this are treated as a cough or click and dropped. */
  minSpeechMs?: number;
  /** Audio kept from before speech starts, so the first syllable is not clipped. */
  leadMs?: number;
}

/** Silence that ends a phrase whose words are already a whole command. */
const HURRY_SAMPLES = Math.round(0.45 * DICTATION_SAMPLE_RATE);
/** More speech than this after those words, and they were only the start of a sentence. */
const HURRY_SPEECH = Math.round(0.3 * DICTATION_SAMPLE_RATE);

/**
 * Splits microphone audio into spoken phrases using loudness. The quiet level adapts to the room,
 * so a fan or a busy street does not count as speech.
 */
export class SpeechSegmenter {
  readonly #pause: number;
  /** Speech heard since the start, over all phrases; and where this phrase and a command stand in it. */
  #heard = 0;
  #phraseFrom = 0;
  #hurryAt = -1;
  #endedAfterMs = 0;
  readonly #max: number;
  readonly #minSpeech: number;
  readonly #lead: number;
  #chunks: Float32Array[] = [];
  #length = 0;
  #speech = 0;
  #silence = 0;
  #inPhrase = false;
  #noise = 0.004;

  constructor(options: SegmenterOptions = {}) {
    const ms = (value: number) => Math.round((value / 1_000) * DICTATION_SAMPLE_RATE);
    this.#pause = ms(options.pauseMs ?? 700);
    this.#max = ms(options.maxMs ?? 20_000);
    this.#minSpeech = ms(options.minSpeechMs ?? 250);
    this.#lead = ms(options.leadMs ?? 300);
  }

  /** Feed 16 kHz samples; returns the phrases that just finished. */
  push(samples: Float32Array): Float32Array[] {
    const phrases: Float32Array[] = [];
    let sum = 0;
    for (const sample of samples) sum += sample * sample;
    const level = Math.sqrt(sum / Math.max(1, samples.length));
    const loud = level > Math.max(0.012, this.#noise * 3);
    if (!loud) this.#noise = this.#noise * 0.95 + level * 0.05;

    this.#chunks.push(samples);
    this.#length += samples.length;

    if (loud) {
      this.#inPhrase = true;
      this.#speech += samples.length;
      this.#heard += samples.length;
      this.#silence = 0;
    } else if (this.#inPhrase) {
      this.#silence += samples.length;
    } else {
      this.#trimLead();
    }

    const hurry = this.#hurryAt >= 0 && this.#heard - this.#hurryAt <= HURRY_SPEECH;
    const pause = hurry ? Math.min(this.#pause, HURRY_SAMPLES) : this.#pause;
    if (this.#inPhrase && (this.#silence >= pause || this.#length >= this.#max)) {
      const phrase = this.#take();
      if (phrase) phrases.push(phrase);
    }
    return phrases;
  }

  /**
   * The words up to `heard` are a whole command: a short pause is enough to end this phrase, unless
   * the person spoke on ("Yes" … "make a list for the meeting").
   */
  hurry(heard = this.#heard): void {
    if (this.#inPhrase && heard > this.#phraseFrom) this.#hurryAt = heard;
  }

  /** How much speech was heard so far: a mark for `hurry`. */
  get heard(): number {
    return this.#heard;
  }

  /** How long the silence was that ended the last phrase. */
  get endedAfterMs(): number {
    return this.#endedAfterMs;
  }

  /** True while a phrase is being spoken (its pause has not come yet). */
  get speaking(): boolean {
    return this.#inPhrase;
  }

  /** The phrase so far, without ending it (for text that appears while the owner speaks). */
  current(): Float32Array | null {
    if (!this.#inPhrase) return null;
    const audio = new Float32Array(this.#length);
    let offset = 0;
    for (const chunk of this.#chunks) {
      audio.set(chunk, offset);
      offset += chunk.length;
    }
    return audio;
  }

  /** Ends the recording; returns the last phrase if one was being spoken. */
  flush(): Float32Array | null {
    return this.#inPhrase ? this.#take() : null;
  }

  #trimLead(): void {
    while (this.#chunks.length > 1 && this.#length - (this.#chunks[0]?.length ?? 0) >= this.#lead) {
      this.#length -= this.#chunks.shift()?.length ?? 0;
    }
  }

  #take(): Float32Array | null {
    const enough = this.#speech >= this.#minSpeech;
    const phrase = new Float32Array(this.#length);
    let offset = 0;
    for (const chunk of this.#chunks) {
      phrase.set(chunk, offset);
      offset += chunk.length;
    }
    this.#chunks = [];
    this.#length = 0;
    this.#speech = 0;
    this.#endedAfterMs = (this.#silence / DICTATION_SAMPLE_RATE) * 1_000;
    this.#silence = 0;
    this.#hurryAt = -1;
    this.#phraseFrom = this.#heard;
    this.#inPhrase = false;
    return enough ? phrase : null;
  }
}

export interface LocalDictationCallbacks {
  /** `endedAt` (performance.now) is when the speech ended, before the pause that closed it. */
  onText: (text: string, endedAt: number) => void;
  onError: (message: string) => void;
  /** True while a phrase is being turned into text. */
  onBusy?: (busy: boolean) => void;
  /** The owner just started speaking (Live: a spoken reply stops at once). */
  onSpeechStart?: () => void;
  /**
   * Text of the phrase so far, while the owner is still speaking (Live). True when the words are
   * already a whole command: then a short pause ends the phrase instead of the usual one.
   */
  onPartial?: (text: string) => boolean | undefined;
  /** Microphone loudness 0–1, about ten times a second. */
  onLevel?: (level: number) => void;
}

export interface LocalDictationOptions extends SegmenterOptions {
  /** How often the phrase so far is turned into text while the owner speaks; 0 = never. */
  partialEveryMs?: number;
}

/**
 * Starts the voice engine and loads its model the moment the microphone is pressed. From cold
 * that takes 5 to 9 seconds; waiting for the first phrase made voice typing stand still that long.
 * A moment of silence does it, so nothing is loaded while voice is not used.
 */
export async function warmDictation(): Promise<void> {
  try {
    await window.sahkarmi.voice.transcribe(new Float32Array(DICTATION_SAMPLE_RATE / 5));
  } catch {
    // The first real phrase says what is wrong.
  }
}

/**
 * Live dictation on this PC: the microphone is read at 16 kHz, cut into phrases at each pause,
 * and every phrase is turned into text by the downloaded model, in order.
 */
export class LocalDictation {
  #capture: MicCapture | null = null;
  #ownStream: MediaStream | null = null;
  #segmenter: SpeechSegmenter;
  readonly #options: LocalDictationOptions;
  #queue: Promise<void> = Promise.resolve();
  #pending = 0;
  #paused = false;
  #callbacks: LocalDictationCallbacks;
  #wasSpeaking = false;
  #lastPartialAt = 0;
  #partialBusy = false;

  constructor(callbacks: LocalDictationCallbacks, options: LocalDictationOptions = {}) {
    this.#callbacks = callbacks;
    this.#options = options;
    this.#segmenter = new SpeechSegmenter(options);
  }

  /** Uses the given microphone stream, or asks for one. */
  async start(stream?: MediaStream | null): Promise<void> {
    if (!stream) {
      this.#ownStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
      });
    }
    const input = stream ?? this.#ownStream;
    if (!input) throw new Error("No microphone.");
    // Captured on the audio thread in 0.128 s blocks, so no audio is lost (mic-capture.ts).
    this.#capture = await startMicCapture(input, DICTATION_SAMPLE_RATE, 2_048, (samples) => {
      if (!this.#paused) this.#handle(samples);
    });
  }

  /** One block of 16 kHz microphone audio (public for tests). */
  handle(samples: Float32Array): void {
    this.#handle(samples);
  }

  #handle(samples: Float32Array): void {
    if (this.#callbacks.onLevel) {
      let sum = 0;
      for (const sample of samples) sum += sample * sample;
      this.#callbacks.onLevel(Math.min(1, Math.sqrt(sum / Math.max(1, samples.length)) * 8));
    }
    for (const phrase of this.#segmenter.push(samples)) {
      // The phrase is cut after a pause: the speech itself ended that long ago.
      this.#transcribe(phrase, performance.now() - this.#segmenter.endedAfterMs);
    }
    const speaking = this.#segmenter.speaking;
    if (speaking && !this.#wasSpeaking) this.#callbacks.onSpeechStart?.();
    this.#wasSpeaking = speaking;
    this.#partial();
  }

  /** While the owner speaks, the phrase so far becomes text now and then; never two at once. */
  #partial(): void {
    const every = this.#options.partialEveryMs ?? 0;
    if (!every || !this.#callbacks.onPartial || this.#partialBusy) return;
    const now = performance.now();
    if (now - this.#lastPartialAt < every) return;
    const audio = this.#segmenter.current();
    if (!audio || audio.length < DICTATION_SAMPLE_RATE / 2) return;
    this.#lastPartialAt = now;
    this.#partialBusy = true;
    const segmenter = this.#segmenter;
    const heard = segmenter.heard;
    void window.sahkarmi.voice
      .transcribe(audio)
      .then((result) => {
        if (result.text && this.#segmenter.speaking && this.#callbacks.onPartial?.(result.text)) {
          segmenter.hurry(heard);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        this.#partialBusy = false;
      });
  }

  pause(): void {
    this.#paused = true;
  }

  resume(): void {
    this.#paused = false;
  }

  /** Stops listening; resolves once the last phrase has become text. */
  async stop(): Promise<void> {
    const last = this.#segmenter.flush();
    if (last) this.#transcribe(last, performance.now());
    this.#release();
    await this.#queue;
  }

  /** Stops at once and drops anything not yet turned into text. */
  cancel(): void {
    this.#release();
    this.#callbacks = { onText: () => undefined, onError: () => undefined };
  }

  #release(): void {
    this.#capture?.stop();
    this.#capture = null;
    for (const track of this.#ownStream?.getTracks() ?? []) track.stop();
    this.#ownStream = null;
    this.#segmenter = new SpeechSegmenter(this.#options);
    this.#wasSpeaking = false;
  }

  #transcribe(phrase: Float32Array, endedAt: number): void {
    this.#pending += 1;
    this.#callbacks.onBusy?.(true);
    this.#queue = this.#queue.then(async () => {
      try {
        const result = await window.sahkarmi.voice.transcribe(phrase);
        if (result.text) this.#callbacks.onText(result.text, endedAt);
      } catch (error) {
        this.#callbacks.onError(error instanceof Error ? error.message : String(error));
      } finally {
        this.#pending -= 1;
        if (this.#pending === 0) this.#callbacks.onBusy?.(false);
      }
    });
  }
}
