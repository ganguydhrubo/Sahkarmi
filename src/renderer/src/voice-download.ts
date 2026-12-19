import { t } from "./i18n";

/** A model this big (about 1 GB) is never fetched on one click: the owner presses again. */
export const LARGE_DOWNLOAD_BYTES = 700 * 1024 ** 2;
const CONFIRM_FOR_MS = 15_000;
let armed: { id: string; at: number } | null = null;

/**
 * Downloads a voice model on the owner's click. A large one needs a second press within 15
 * seconds; the first press returns the line to show ("1.1 GB: press again to download").
 */
export async function installVoiceModel(
  id: string,
  sizeBytes: number,
  now = Date.now(),
): Promise<string | null> {
  if (sizeBytes >= LARGE_DOWNLOAD_BYTES && !(armed?.id === id && now - armed.at < CONFIRM_FOR_MS)) {
    armed = { id, at: now };
    const size =
      sizeBytes >= 1024 ** 3
        ? `${(sizeBytes / 1024 ** 3).toFixed(1)} GB`
        : `${Math.round(sizeBytes / 1024 ** 2)} MB`;
    return t("voiceLargeDownload", { size });
  }
  armed = null;
  await window.sahkarmi.voice.install(id);
  return null;
}
