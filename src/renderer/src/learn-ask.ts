import { createSignal } from "solid-js";

/** The pop-up asked for "Learn this process": the Workflows page opens its card once. */
const [asked, setAsked] = createSignal(false);
export const learnAsked = asked;
export const askToLearn = () => void setAsked(true);
export const learnTaken = () => void setAsked(false);
