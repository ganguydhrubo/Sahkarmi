/** Space kept between the voice pop-up and the edge of what can be seen. */
export const VOICE_PANEL_MARGIN = 8;

/**
 * How far (in px) to move the voice pop-up sideways so it stays inside the box that can be seen.
 * The pop-up is centred on its microphone button; near the right edge of the chat it ran out of
 * the window and was cut off. When it is wider than the box it lines up with the box's left side.
 */
export function voicePanelShift(
  panel: { left: number; right: number },
  box: { left: number; right: number },
  margin = VOICE_PANEL_MARGIN,
): number {
  let shift = 0;
  if (panel.right > box.right - margin) shift = box.right - margin - panel.right;
  if (panel.left + shift < box.left + margin) shift = box.left + margin - panel.left;
  return Math.round(shift);
}

/** The box that clips the pop-up: the nearest parent that hides overflow, or the window. */
export function voicePanelBox(panel: HTMLElement): { left: number; right: number } {
  let box = { left: 0, right: window.innerWidth };
  for (let parent = panel.parentElement; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (style.overflowX !== "visible") {
      const rect = parent.getBoundingClientRect();
      box = { left: Math.max(box.left, rect.left), right: Math.min(box.right, rect.right) };
      break;
    }
  }
  return box;
}

/** Moves an open voice pop-up back inside the visible box (call after it is shown). */
export function fitVoicePanel(panel: HTMLElement): void {
  panel.style.setProperty("--voice-panel-shift", "0px");
  const rect = panel.getBoundingClientRect();
  const shift = voicePanelShift(rect, voicePanelBox(panel));
  panel.style.setProperty("--voice-panel-shift", `${shift}px`);
}
