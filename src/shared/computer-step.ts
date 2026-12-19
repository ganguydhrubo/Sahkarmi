/**
 * The light way (owner, 19 Dec): at every start Sahkarmi picks a step for this computer from its
 * total memory, cores and free memory, and each step sets how much runs at once. Same screens and
 * features on every step; a lighter step only waits more and moves less.
 *
 * The numbers are a first setting, to be checked against the end-block measurements (start time,
 * idle memory and working memory per step) and changed there if they do not hold.
 */
export type ComputerStep = "light" | "standard" | "strong";
export type ComputerStepChoice = "auto" | ComputerStep;

export interface StepPlan {
  /** Coworkers whose AI program works at the same time (auto mode; never above the owner's own
   *  fixed number when that is chosen). More wait their turn in the queue, which never drops. */
  aiTools: number;
  /** Conversations reopened in the background after start so the first reply is quicker. */
  warmUp: boolean;
  /** Decorative motion cut, hidden views released sooner (the window's light look). */
  lightLook: boolean;
}

export const STEP_PLANS: Record<ComputerStep, StepPlan> = {
  light: { aiTools: 1, warmUp: false, lightLook: true },
  standard: { aiTools: 2, warmUp: true, lightLook: false },
  strong: { aiTools: 4, warmUp: true, lightLook: false },
};

export interface ComputerReading {
  totalGb: number;
  cores: number;
  freeGb: number;
}

/** Why this step was picked, for the one line in Settings. */
export type StepReason = "memory" | "cores" | "free" | "fits" | "chosen";

/** What Settings reads: the verdict plus how many may work at once right now. */
export interface StepStatus extends StepVerdict {
  capNow?: number;
}

export interface StepVerdict {
  step: ComputerStep;
  reason: StepReason;
  choice: ComputerStepChoice;
  reading: ComputerReading;
}

/**
 * About 4 GB (or 2 cores) is the light step; 16 GB with 8 cores is strong; the rest standard.
 * Very little free memory at start moves one step down for this run only. A step the owner chose
 * in Settings always wins.
 */
export function chooseStep(
  reading: ComputerReading,
  choice: ComputerStepChoice = "auto",
): StepVerdict {
  if (choice !== "auto") return { step: choice, reason: "chosen", choice, reading };
  let step: ComputerStep;
  let reason: StepReason;
  if (reading.totalGb <= 6) {
    step = "light";
    reason = "memory";
  } else if (reading.cores <= 2) {
    step = "light";
    reason = "cores";
  } else if (reading.totalGb >= 15.5 && reading.cores >= 8) {
    step = "strong";
    reason = "fits";
  } else {
    step = "standard";
    reason = "fits";
  }
  if (step !== "light" && reading.freeGb > 0 && reading.freeGb < 1.5) {
    step = step === "strong" ? "standard" : "light";
    reason = "free";
  }
  return { step, reason, choice, reading };
}

/** The level above (strong stays strong): Automatic may grow up to its number when memory is free. */
export function nextStep(step: ComputerStep): ComputerStep {
  return step === "light" ? "standard" : "strong";
}

export function isStepChoice(value: unknown): value is ComputerStepChoice {
  return value === "auto" || value === "light" || value === "standard" || value === "strong";
}
