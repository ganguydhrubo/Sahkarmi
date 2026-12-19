/**
 * Meta Muse Glimmer, Meta's open-weights model for local agents (route 3 of the Meta Muse brief).
 * Every number was read on dev.meta.ai on 19 Dec 2026:
 * - dev.meta.ai/docs/muse-glimmer: "a 30-billion-parameter dense model", Apache License 2.0.
 * - …/get-the-model: the 1.5 GGUF checkpoint is 19.2 GB.
 * - …/hardware-platforms: the Q4 file "fits under 24 GB VRAM".
 * Sahkarmi downloads nothing itself: the person gets it from Meta's page and adds it through
 * Ollama or LM Studio, like any local model. Nothing ships in the installer.
 */
export const GLIMMER_PAGE = "https://dev.meta.ai/docs/muse-glimmer/get-the-model";
export const GLIMMER_DOWNLOAD_GB = 19.2;
/** Memory a Mac with Apple silicon (shared with graphics) needs for the 24 GB model plus the system. */
const MAC_MEMORY_GB = 32;

export interface GlimmerComputer {
  platform: string;
  arch?: string;
  totalGb: number;
  dedicatedGpu: boolean;
}

/**
 * "can" only where it is known to fit: a Mac with Apple silicon and 32 GB or more. A separate
 * graphics card may have 24 GB of its own, but its memory cannot be read here, so it is never
 * promised (NOT_DONE: read the card's memory).
 */
export function glimmerFit(computer: GlimmerComputer): "can" | "stronger" {
  const appleSilicon = computer.platform === "darwin" && computer.arch === "arm64";
  return appleSilicon && computer.totalGb >= MAC_MEMORY_GB - 0.5 ? "can" : "stronger";
}
