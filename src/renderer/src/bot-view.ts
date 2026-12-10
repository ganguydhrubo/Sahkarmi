import { createEffect } from "solid-js";
import { createStore, reconcile } from "solid-js/store";
import type { CoworkerStatus } from "../../shared/ipc";
import type { TeamWork } from "./team-work";

/** What one coworker's row in the team list shows. */
export interface BotView {
  statuses: Record<string, CoworkerStatus>;
  unread: Record<string, number>;
  planLines: Record<string, string | null>;
  work: Record<string, TeamWork>;
}

/**
 * One store keyed by coworker id for the team list (P1-11). App still keeps its per-kind
 * records; this store is refreshed from them with reconcile, which changes only the values that
 * really changed. Each row reads its own path (statuses[botId], unread[botId]...), so a new
 * message or queue change for one coworker re-runs that coworker's row and no other.
 */
export function createBotView(source: () => BotView): BotView {
  const [view, setView] = createStore<BotView>({
    statuses: {},
    unread: {},
    planLines: {},
    work: {},
  });
  createEffect(() => setView(reconcile(source(), { merge: true })));
  return view;
}
