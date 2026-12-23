/**
 * Where the owner works, from the computer's own settings: Sahkarmi is used in many countries, so
 * a coworker's money, taxes, dates and times follow the PC and never one fixed country.
 */
export function workRegionRule(
  settings: { timeZone: string; locale: string } = Intl.DateTimeFormat().resolvedOptions(),
): string {
  const language =
    "Reply in the language the owner uses and write documents in the language asked for.";
  if (/^Asia\/(Kolkata|Calcutta)$/.test(settings.timeZone)) {
    return `Work in the Indian context: money in INR with lakh/crore grouping, times in IST, GST where taxes apply, dates as DD/MM/YYYY. ${language}`;
  }
  return `The owner's computer is set to the region ${settings.locale} and the time zone ${settings.timeZone}. Use the currency, tax names, number format, date format and local time of that region, unless the owner's own files or words show another one. ${language}`;
}
