import type { VoiceModelInfo } from "../../shared/ipc";

/**
 * Which local voice-typing model Hands-on Live should use. The one already chosen in Settings
 * wins when it is installed; otherwise a model made for the app language (smaller and faster),
 * else the many-language model. Nothing is downloaded until the owner presses Download.
 */
export function pickLiveDictation(
  models: VoiceModelInfo[],
  chosen: string | null,
  language: string,
): VoiceModelInfo | null {
  const dictation = models.filter((model) => model.type === "dictation");
  const current = dictation.find((model) => model.id === chosen && model.installed);
  if (current) return current;
  const code = language.toLowerCase().split("-")[0] ?? "";
  const own = dictation
    .filter((model) => model.languages.includes(code))
    .sort(
      (left, right) =>
        Number(right.installed) - Number(left.installed) || left.sizeBytes - right.sizeBytes,
    );
  if (own[0]) return own[0];
  const any = dictation.filter((model) => model.languages.includes("auto"));
  return any.find((model) => model.installed) ?? any[0] ?? null;
}

export function sizeLabel(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
}
