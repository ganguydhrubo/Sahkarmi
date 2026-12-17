import workletUrl from "./assets/audio/mic-worklet.js?url&no-inline";

/**
 * The microphone as steady blocks of float samples at `rate` Hz, for Live and voice typing.
 * Captured on the audio thread (AudioWorklet), so no block is skipped when the page is busy, and
 * kept at real time even after long silences (see mic-worklet.js). A browser without
 * AudioWorklet falls back to ScriptProcessor.
 */
export interface MicCapture {
  stop(): void;
}

export async function startMicCapture(
  stream: MediaStream,
  rate: number,
  blockSamples: number,
  onBlock: (samples: Float32Array) => void,
): Promise<MicCapture> {
  // Chromium resamples the microphone to the context's rate.
  const context = new AudioContext({ sampleRate: rate });
  const source = context.createMediaStreamSource(stream);
  if (context.audioWorklet) {
    await context.audioWorklet.addModule(workletUrl);
    const node = new AudioWorkletNode(context, "sahkarmi-mic-capture", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      processorOptions: { size: blockSamples },
    });
    node.port.onmessage = (event: MessageEvent<Float32Array>) => onBlock(event.data);
    source.connect(node);
    // Connected to the output (an inaudible signal) so the graph keeps running in real time.
    node.connect(context.destination);
    return {
      stop() {
        node.port.onmessage = null;
        source.disconnect();
        node.disconnect();
        void context.close().catch(() => undefined);
      },
    };
  }
  const processor = context.createScriptProcessor(2_048, 1, 1);
  processor.onaudioprocess = (event) =>
    onBlock(new Float32Array(event.inputBuffer.getChannelData(0)));
  source.connect(processor);
  // A ScriptProcessor only runs while connected to the output; it writes silence.
  processor.connect(context.destination);
  return {
    stop() {
      processor.onaudioprocess = null;
      source.disconnect();
      processor.disconnect();
      void context.close().catch(() => undefined);
    },
  };
}
