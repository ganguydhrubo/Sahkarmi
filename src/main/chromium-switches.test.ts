import { describe, expect, it } from "vitest";
import { applyChromiumSwitches } from "./chromium-switches";

function fakeApp(existing = "") {
  const switches = new Map<string, string>([["disable-features", existing]]);
  return {
    switches,
    commandLine: {
      appendSwitch: (name: string, value = "") => switches.set(name, value),
      getSwitchValue: (name: string) => switches.get(name) ?? "",
    },
  };
}

describe("Chromium switches", () => {
  it("turns off the accessibility line iterator that crashed the window page", () => {
    const app = fakeApp();
    applyChromiumSwitches(app);
    expect(app.switches.get("disable-features")).toBe("AccessibilityBlockFlowIterator");
  });

  it("keeps features someone else already switched off, once each", () => {
    const app = fakeApp("Foo, AccessibilityBlockFlowIterator");
    applyChromiumSwitches(app);
    expect(app.switches.get("disable-features")).toBe("Foo,AccessibilityBlockFlowIterator");
  });
});
