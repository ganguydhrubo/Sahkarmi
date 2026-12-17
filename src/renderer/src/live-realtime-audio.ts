/**
 * Audio for Hands-on Live with a provider's realtime model: the microphone as 16-bit mono PCM
 * chunks (base64) at the rate the provider wants, and the model's speech played back without
 * gaps. Talking over the model stops its audio at once (`interrupt`).
 */

/** Float samples (−1…1) as 16-bit little-endian PCM, base64. */
export function pcm16Base64(samples: Float32Array): string {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** 16-bit little-endian PCM (base64) as float samples. */
export function floatFromPcm16(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const samples = new Float32Array(Math.floor(binary.length / 2));
  for (let i = 0; i < samples.length; i += 1) {
    const value = binary.charCodeAt(i * 2) | (binary.charCodeAt(i * 2 + 1) << 8);
    samples[i] = (value >= 0x8000 ? value - 0x10000 : value) / 0x8000;
  }
  return samples;
}

export class RealtimeAudio {
  #mic: AudioContext | null = null;
  #stream: MediaStream | null = null;
  #processor: ScriptProcessorNode | null = null;
  #speaker: AudioContext | null = null;
  #playAt = 0;
  readonly #playing = new Set<AudioBufferSourceNode>();

  /** Streams the microphone: about 0.1 s chunks at `rate` Hz. */
  async startMic(
    rate: number,
    onChunk: (pcm16: string) => void,
    onLevel?: (level: number) => void,
  ): Promise<void> {
    this.#stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
    });
    // Chromium resamples the microphone to the context's rate.
    const context = new AudioContext({ sampleRate: rate });
    const source = context.createMediaStreamSource(this.#stream);
    const processor = context.createScriptProcessor(2_048, 1, 1);
    processor.onaudioprocess = (event) => {
      const samples = event.inputBuffer.getChannelData(0);
      if (onLevel) {
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        onLevel(Math.min(1, Math.sqrt(sum / Math.max(1, samples.length)) * 8));
      }
      onChunk(pcm16Base64(samples));
    };
    source.connect(processor);
    // A ScriptProcessor only runs while connected to the output; it writes silence.
    processor.connect(context.destination);
    this.#mic = context;
    this.#processor = processor;
  }

  /** Queues a piece of model speech right after the previous one. */
  play(pcm16: string, rate: number): void {
    const samples = floatFromPcm16(pcm16);
    if (samples.length === 0) return;
    this.#speaker ??= new AudioContext();
    const speaker = this.#speaker;
    const buffer = speaker.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples, 0);
    const node = speaker.createBufferSource();
    node.buffer = buffer;
    node.connect(speaker.destination);
    const at = Math.max(speaker.currentTime + 0.02, this.#playAt);
    node.start(at);
    this.#playAt = at + buffer.duration;
    this.#playing.add(node);
    node.onended = () => this.#playing.delete(node);
  }

  get playing(): boolean {
    return this.#playing.size > 0;
  }

  /** Stops the model's speech now (the owner talked over it, or said stop). */
  interrupt(): void {
    for (const node of this.#playing) {
      try {
        node.stop();
      } catch {
        // Already ended.
      }
    }
    this.#playing.clear();
    this.#playAt = 0;
  }

  stop(): void {
    this.interrupt();
    if (this.#processor) this.#processor.onaudioprocess = null;
    this.#processor?.disconnect();
    this.#processor = null;
    for (const track of this.#stream?.getTracks() ?? []) track.stop();
    this.#stream = null;
    void this.#mic?.close().catch(() => undefined);
    this.#mic = null;
    void this.#speaker?.close().catch(() => undefined);
    this.#speaker = null;
  }
}
