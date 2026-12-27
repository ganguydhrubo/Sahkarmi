import { createSignal } from "solid-js";
import type { Suggestion } from "../../backend/suggest/matcher";

/** "Connect Slack": what one coworker lacks, offered in its chat. */
export interface HelpOffer {
  botId: string;
  found: Suggestion;
  /** Connect or Add was pressed; the way there may lead out of the chat and back. */
  acted?: boolean;
  /** It is connected: only "Done, carry on" is left to press. */
  ready?: boolean;
}

export const [helpOffer, setHelpOffer] = createSignal<HelpOffer | null>(null);

const answered = new WeakSet<Suggestion>();
export const offerAnswered = (found: Suggestion): boolean => answered.has(found);

/** Carried on or put away: a sign-in that ends later says nothing more about it. */
export function closeOffer(found: Suggestion): void {
  answered.add(found);
  if (helpOffer()?.found === found) setHelpOffer(null);
}
