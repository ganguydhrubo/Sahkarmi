import { createSignal } from "solid-js";
import { STEP_PLANS } from "../../shared/computer-step";

/**
 * The light way in the window: on the light step decorative motion stops (the rail ring, auras,
 * work badges, the Office's movement) and <html data-light> lets the stylesheets do the rest.
 * Status motion (thinking dots, a working step) stays: it tells the person something.
 */
const [lightLook, setLightLook] = createSignal(false);

export { lightLook };

/** Asks the main process for this computer's step; again after the owner changes it. */
export async function loadComputerStep(): Promise<void> {
  const verdict = await window.sahkarmi?.orchestrator?.computerStep?.().catch(() => null);
  const light = verdict ? STEP_PLANS[verdict.step].lightLook : false;
  setLightLook(light);
  document.documentElement.toggleAttribute("data-light", light);
}
