import { describe, expect, it } from "vitest";
import {
  type Activity,
  activityOf,
  advance,
  type Machine,
  placeFor,
  restingState,
  START,
} from "./machine";

const want = (machine: Machine, activity: Activity, target: string | null = null) =>
  advance(machine, { type: "want", activity, target });
const arrive = (machine: Machine) => advance(machine, { type: "arrive" });

describe("app state to character activity", () => {
  it("maps the app's status and a message in progress to one activity", () => {
    expect(activityOf({ status: "working", visiting: false })).toBe("working");
    expect(activityOf({ status: "working", visiting: true })).toBe("messaging");
    expect(activityOf({ status: "idle", visiting: true })).toBe("messaging");
    expect(activityOf({ status: "waiting", visiting: false })).toBe("waiting");
    expect(activityOf({ status: "idle", visiting: false })).toBe("idle");
    expect(activityOf({ status: "error", visiting: false })).toBe("error");
    expect(activityOf({ status: undefined, visiting: false })).toBe("idle");
  });

  it("lets waiting for the owner win over a message", () => {
    expect(activityOf({ status: "waiting", visiting: true })).toBe("waiting");
  });

  it("knows where each activity happens and how the character rests there", () => {
    expect(placeFor("working")).toBe("desk");
    expect(placeFor("idle")).toBe("desk");
    expect(placeFor("error")).toBe("desk");
    expect(placeFor("waiting")).toBe("counter");
    expect(placeFor("messaging")).toBe("visit");
    expect(restingState("working")).toBe("type");
    expect(restingState("idle")).toBe("idle");
    expect(restingState("error")).toBe("error");
    expect(restingState("waiting")).toBe("wait");
    expect(restingState("messaging")).toBe("idle");
  });
});

describe("character state machine", () => {
  it("starts idle at the desk", () => {
    expect(START).toEqual({ state: "idle", place: "desk", target: null, next: "idle" });
  });

  it("idle to type and back without walking: both happen at the desk", () => {
    const typing = want(START, "working");
    expect(typing.state).toBe("type");
    expect(typing.place).toBe("desk");
    expect(want(typing, "idle").state).toBe("idle");
  });

  it("type to error and error to type at the desk", () => {
    const failed = want(want(START, "working"), "error");
    expect(failed.state).toBe("error");
    expect(want(failed, "working").state).toBe("type");
  });

  it("an approval: walk to the counter, wait there, walk back, type again", () => {
    const leaving = want(want(START, "working"), "waiting");
    expect(leaving).toMatchObject({ state: "walk", place: "counter", next: "wait" });
    const waiting = arrive(leaving);
    expect(waiting).toMatchObject({ state: "wait", place: "counter" });
    // Still waiting: nothing changes.
    expect(want(waiting, "waiting")).toEqual(waiting);
    const back = want(waiting, "working");
    expect(back).toMatchObject({ state: "walk", place: "desk", next: "type" });
    expect(arrive(back)).toMatchObject({ state: "type", place: "desk" });
  });

  it("a message: walk to the other desk, stand there, walk home", () => {
    const going = want(want(START, "working"), "messaging", "asha");
    expect(going).toMatchObject({ state: "walk", place: "visit", target: "asha", next: "idle" });
    const there = arrive(going);
    expect(there).toMatchObject({ state: "idle", place: "visit", target: "asha" });
    const home = want(there, "working");
    expect(home).toMatchObject({ state: "walk", place: "desk", target: null, next: "type" });
    expect(arrive(home).state).toBe("type");
  });

  it("a second message to someone else starts a new walk", () => {
    const there = arrive(want(START, "messaging", "asha"));
    expect(want(there, "messaging", "vikram")).toMatchObject({
      state: "walk",
      place: "visit",
      target: "vikram",
    });
  });

  it("keeps walking when only the reason changes, and rests in the newest state", () => {
    const walkingHome = want(arrive(want(START, "waiting")), "idle");
    expect(walkingHome).toMatchObject({ state: "walk", place: "desk", next: "idle" });
    const stillWalking = want(walkingHome, "error");
    expect(stillWalking).toMatchObject({ state: "walk", place: "desk", next: "error" });
    expect(arrive(stillWalking).state).toBe("error");
  });

  it("turns round mid-walk when the place changes", () => {
    const toCounter = want(START, "waiting");
    const turned = want(toCounter, "working");
    expect(turned).toMatchObject({ state: "walk", place: "desk", next: "type" });
  });

  it("ignores an arrival when nobody is walking", () => {
    const typing = want(START, "working");
    expect(arrive(typing)).toBe(typing);
  });

  it("reduced motion: never walks, every state is shown at the desk", () => {
    for (const activity of ["idle", "working", "messaging", "waiting", "error"] as const) {
      const next = advance(START, { type: "want", activity, target: "asha", reducedMotion: true });
      expect(next.state).not.toBe("walk");
      expect(next.place).toBe("desk");
      expect(next.state).toBe(restingState(activity));
    }
    // Someone who was walking when the setting changed stops walking too.
    const walking = want(START, "waiting");
    expect(
      advance(walking, { type: "want", activity: "waiting", reducedMotion: true }),
    ).toMatchObject({ state: "wait", place: "desk" });
  });
});
