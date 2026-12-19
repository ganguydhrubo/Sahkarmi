import { cpus, freemem, totalmem } from "node:os";
import type { ComputerReading } from "../shared/computer-step";

/** Memory and cores now, for the light way's step (no graphics query: cheap at start). */
export function readComputer(): ComputerReading {
  const gb = (bytes: number) => Math.round((bytes / 1024 ** 3) * 10) / 10;
  return { totalGb: gb(totalmem()), cores: cpus().length, freeGb: gb(freemem()) };
}

/**
 * What this computer can comfortably run, so optional features pick light parts on ordinary
 * laptops and richer ones on strong machines. Measured once per start; cheap.
 */
export type HardwareTier = "light" | "standard" | "strong";

export interface HardwareProfile {
  tier: HardwareTier;
  cores: number;
  totalGb: number;
  freeGb: number;
  /** A dedicated graphics card was reported (not required by anything). */
  dedicatedGpu: boolean;
  /** How often Hands-on Live looks at the screen. */
  screenIntervalMs: number;
  /** Width of the screen frame sent to a coworker. */
  frameWidth: number;
}

export function profileFor(input: {
  cores: number;
  totalBytes: number;
  freeBytes: number;
  dedicatedGpu: boolean;
}): HardwareProfile {
  const totalGb = Math.round((input.totalBytes / 1024 ** 3) * 10) / 10;
  const freeGb = Math.round((input.freeBytes / 1024 ** 3) * 10) / 10;
  const tier: HardwareTier =
    input.cores >= 8 && totalGb >= 15.5
      ? "strong"
      : input.cores >= 4 && totalGb >= 7.5
        ? "standard"
        : "light";
  return {
    tier,
    cores: input.cores,
    totalGb,
    freeGb,
    dedicatedGpu: input.dedicatedGpu,
    screenIntervalMs: tier === "strong" ? 750 : tier === "standard" ? 1_000 : 2_000,
    frameWidth: tier === "light" ? 1_024 : 1_280,
  };
}

/** Graphics vendors that make dedicated cards (an integrated GPU is the common case). */
const DEDICATED_VENDORS = new Set([0x10de, 0x1002]);

export async function measureHardware(gpuInfo?: () => Promise<unknown>): Promise<HardwareProfile> {
  let dedicatedGpu = false;
  try {
    const info = (await gpuInfo?.()) as { gpuDevice?: Array<{ vendorId?: number }> } | undefined;
    dedicatedGpu = (info?.gpuDevice ?? []).some((device) =>
      DEDICATED_VENDORS.has(Number(device.vendorId)),
    );
  } catch {
    // Unknown graphics: treated as integrated.
  }
  return profileFor({
    cores: cpus().length,
    totalBytes: totalmem(),
    freeBytes: freemem(),
    dedicatedGpu,
  });
}
