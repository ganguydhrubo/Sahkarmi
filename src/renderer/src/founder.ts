/**
 * The founder's signature, in one place. The name shows in five places only: About, What's new,
 * the welcome card, Help ("Write to Dhrubo") and the heart menu (scripts/founder-signature.test.ts checks).
 */
export const FOUNDER = {
  name: "Dhrubo",
  fullName: "Dhrubojyoti Gangopadhyay",
  email: "gangulydhrubo@gmail.com",
  /** His site: the one link the app shows for him. */
  site: "https://dhruboai.agency",
} as const;

/** "Write to Dhrubo": an email with the app version already in the subject. */
export async function writeToFounder(): Promise<void> {
  const info = await window.sahkarmi.getAppInfo?.().catch(() => null);
  const subject = encodeURIComponent(`Sahkarmi ${info?.version ? `v${info.version}` : ""}`.trim());
  await window.sahkarmi.openUrl?.(`mailto:${FOUNDER.email}?subject=${subject}`);
}
