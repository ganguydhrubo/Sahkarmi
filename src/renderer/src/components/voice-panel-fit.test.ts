import { describe, expect, it } from "vitest";
import { fitVoicePanel, voicePanelShift } from "./voice-panel-fit";

describe("voicePanelShift", () => {
  const box = { left: 0, right: 1186 };

  it("leaves a pop-up that already fits where it is", () => {
    expect(voicePanelShift({ left: 400, right: 740 }, box)).toBe(0);
  });

  it("moves a pop-up cut off on the right back inside, 8 px from the edge", () => {
    // Measured in the app: a 340 px pop-up centred on the mic ran from 932 to 1272.
    expect(voicePanelShift({ left: 932, right: 1272 }, box)).toBe(-94);
  });

  it("moves a pop-up cut off on the left back inside", () => {
    expect(voicePanelShift({ left: -30, right: 310 }, box)).toBe(38);
  });

  it("lines a pop-up wider than the box up with the box's left side", () => {
    expect(voicePanelShift({ left: 100, right: 500 }, { left: 120, right: 400 })).toBe(28);
  });
});

describe("fitVoicePanel", () => {
  it("sets the shift on the pop-up from its measured place", () => {
    const panel = document.createElement("div");
    document.body.append(panel);
    panel.getBoundingClientRect = () =>
      ({ left: window.innerWidth - 100, right: window.innerWidth + 240, width: 340 }) as DOMRect;
    fitVoicePanel(panel);
    expect(panel.style.getPropertyValue("--voice-panel-shift")).toBe("-248px");
    panel.remove();
  });
});
