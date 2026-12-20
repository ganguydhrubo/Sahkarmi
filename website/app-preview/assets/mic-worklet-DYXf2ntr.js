// Sahkarmi microphone capture on the audio thread: hands the page steady blocks of samples
// (processorOptions.size each) and never skips one, however busy the page is.
//
// It writes an inaudible signal (about -120 dB) instead of silence: Chromium moves an output
// that stays silent to a timer-driven stand-in, and on Windows that ran the capture at about two
// thirds of real time, so a third of the owner's speech never arrived.
const KEEP_AWAKE = 1e-6;

class SahkarmiMicCapture extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.size = Math.max(
      128,
      (options && options.processorOptions && options.processorOptions.size) || 1600,
    );
    this.block = new Float32Array(this.size);
    this.filled = 0;
  }

  process(inputs, outputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) {
      for (let i = 0; i < channel.length; i += 1) {
        this.block[this.filled] = channel[i];
        this.filled += 1;
        if (this.filled === this.size) {
          this.port.postMessage(this.block, [this.block.buffer]);
          this.block = new Float32Array(this.size);
          this.filled = 0;
        }
      }
    }
    const out = outputs[0] && outputs[0][0];
    if (out) out.fill(KEEP_AWAKE);
    return true;
  }
}

registerProcessor("sahkarmi-mic-capture", SahkarmiMicCapture);
