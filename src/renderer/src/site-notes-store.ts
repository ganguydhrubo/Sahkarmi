import { createSignal } from "solid-js";
import type { SiteNotesView } from "../../shared/ipc";

/**
 * The website's notes file as the main process serves it: questions due now, the Pro offer when
 * it is on, and a line for Home. One copy for the whole window; screens ask for a refresh when
 * they open. Nothing here is typed by the owner.
 */
const EMPTY: SiteNotesView = { questions: [], pro: null, notes: [] };
const [view, setView] = createSignal<SiteNotesView>(EMPTY);

export const siteNotesView = view;

/** True while the website file switches the Pro offer on (the Settings row shows then). */
export const proOfferOn = () => view().pro !== null;

export async function refreshSiteNotes(screen: string | null = null): Promise<SiteNotesView> {
  try {
    const next = (await window.sahkarmi?.siteNotes?.get(screen)) ?? EMPTY;
    setView(next);
    return next;
  } catch {
    return view();
  }
}

export function siteNotesApi() {
  return window.sahkarmi?.siteNotes ?? null;
}
