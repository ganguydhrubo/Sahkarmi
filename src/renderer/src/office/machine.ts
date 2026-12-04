/**
 * The small state machine behind every office character, and the mapping from what the app
 * knows about a coworker to what the character does. Pure functions: nothing here draws, and
 * nothing here can change how a coworker runs.
 */

/** What a character is doing on screen. */
export type CharState = "idle" | "walk" | "type" | "wait" | "error";

/** What the coworker is doing in the app, in the Office's words. */
export type Activity = "idle" | "working" | "messaging" | "waiting" | "error";

/** The app's own status of a coworker (the same four the sidebar shows). */
export type AppStatus = "idle" | "working" | "waiting" | "error";

/** Where a character is, or is walking to. */
export type Place = "desk" | "counter" | "visit";

export interface Machine {
  state: CharState;
  place: Place;
  /** For a visit: whose desk. */
  target: string | null;
  /** The state to take when the walk ends. */
  next: CharState;
}

export type MachineEvent =
  | { type: "want"; activity: Activity; target?: string | null; reducedMotion?: boolean }
  | { type: "arrive" };

export const START: Machine = { state: "idle", place: "desk", target: null, next: "idle" };

/**
 * App state to Office activity. Waiting for the owner wins (the character must be findable at
 * the counter); a message to another coworker comes next; then the app's own status.
 */
export function activityOf(input: { status: AppStatus | undefined; visiting: boolean }): Activity {
  if (input.status === "waiting") return "waiting";
  if (input.visiting) return "messaging";
  if (input.status === "working") return "working";
  if (input.status === "error") return "error";
  return "idle";
}

export function placeFor(activity: Activity): Place {
  if (activity === "waiting") return "counter";
  if (activity === "messaging") return "visit";
  return "desk";
}

/** The state a character rests in once it is where the activity wants it. */
export function restingState(activity: Activity): CharState {
  switch (activity) {
    case "working":
      return "type";
    case "waiting":
      return "wait";
    case "error":
      return "error";
    default:
      // Idle sleeps at the desk; a messaging character stands and talks at the other desk.
      return "idle";
  }
}

export function advance(machine: Machine, event: MachineEvent): Machine {
  if (event.type === "arrive") {
    return machine.state === "walk" ? { ...machine, state: machine.next } : machine;
  }
  const rest = restingState(event.activity);
  // Reduced motion: nobody walks. Everyone stays at the desk and a small icon shows the state.
  if (event.reducedMotion) return { state: rest, place: "desk", target: null, next: rest };
  const place = placeFor(event.activity);
  const target = place === "visit" ? (event.target ?? null) : null;
  if (machine.place === place && machine.target === target) {
    return machine.state === "walk"
      ? { ...machine, next: rest }
      : { ...machine, state: rest, next: rest };
  }
  return { state: "walk", place, target, next: rest };
}
