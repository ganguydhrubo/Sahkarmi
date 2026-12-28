/**
 * R1: the same request had three answers, because two AIs refused before Sahkarmi was asked. In the
 * instructions for a new chat, and below for an older one: ChatGPT keeps those it began with.
 */
export const OWNERS_PLACES_RULE =
  "When the owner names a file or folder elsewhere on this computer (Documents, Desktop, another drive), work there: read it, or create and change what they asked for, at exactly that place. Never decide yourself that it is not allowed. Try it: Sahkarmi checks every step and allows it, asks the owner, or tells you no. Only after such a no say that it was not allowed, and why.";

/**
 * Limits that older versions had and this one has not. A coworker still reads of them in its own
 * earlier answers, in team memory and in notes, and plans around them (it asked the owner to pick
 * a large file by hand). Nothing of the owner's is changed; the coworker is told what holds now.
 */
const GONE: Array<{ now: string; claim: RegExp }> = [
  {
    now: "Uploading a file on a page has no size limit in this browser (the 200 MB limit is gone): upload it yourself, whatever its size, and ask for no takeover because of it. A site may still have a limit of its own.",
    claim:
      /\b200(?:\.0+)?\s?(?:MB|MiB|megabytes?)\b[^\n]{0,120}\b(?:upload|picker|limit|takeover|browser)|\b(?:upload|picker|limit|takeover|browser|larger than|bigger than|over|under)[^\n]{0,120}\b200(?:\.0+)?\s?(?:MB|MiB|megabytes?)\b/i,
  },
  {
    now: "A file for a colleague may be larger than 100 MB when it lies in the Shared folder.",
    claim: /\bexceeds the 100 MB limit\b/i,
  },
  {
    now: OWNERS_PLACES_RULE,
    claim:
      /\b(?:can['’]?t|cannot|can not|not allowed to|unable to)\b[^\n.]{0,80}\boutside (?:of )?my (?:own |permitted |allowed )?(?:working )?(?:folders?|director(?:y|ies)|workspace)\b/i,
  },
];

export const CHANGED_LIMITS_NOTE = `[Sahkarmi: what holds now. ${GONE.map((limit) => limit.now).join(" ")} An older note or earlier answer that says otherwise is out of date.]`;

export function claimsOldLimit(text: string): boolean {
  return GONE.some((limit) => limit.claim.test(text));
}

/** Puts the note after a message: once in a chat from before, and wherever an old claim stands. */
export class ChangedLimits {
  readonly #told = new Set<string>();

  with(threadId: string, text: string, older: boolean): string {
    if (!claimsOldLimit(text) && (!older || this.#told.has(threadId))) return text;
    this.#told.add(threadId);
    return `${text}\n\n${CHANGED_LIMITS_NOTE}`;
  }

  forget(threadId: string): void {
    this.#told.delete(threadId);
  }
}
