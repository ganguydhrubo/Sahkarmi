import { createResource, Show } from "solid-js";
import { GLIMMER_DOWNLOAD_GB, GLIMMER_PAGE, glimmerFit } from "../../../shared/muse-glimmer";
import { language } from "../preferences";
import { pressFailed } from "../press-failed";
import "./muse-glimmer.css";
import { GLIMMER_TEXT, type GlimmerText } from "./muse-glimmer-text";

/**
 * Meta Muse route 3 in Your own AI: Muse Glimmer, listed for everyone, with one honest line on
 * what it needs against what this computer has. "Get" only where it is known to fit.
 */
export function MuseGlimmerCard() {
  const say = (): GlimmerText => GLIMMER_TEXT[language()] ?? (GLIMMER_TEXT.en as GlimmerText);
  const fill = (text: string, values: Record<string, string>) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
  const [computer] = createResource(async () => {
    const [info, status] = await Promise.all([
      window.sahkarmi.getAppInfo().catch(() => null),
      window.sahkarmi.live?.status().catch(() => null),
    ]);
    // No reading (0 GB) says nothing about this computer: the line is left out.
    if (!info || !status || !(status.hardware.totalGb > 0)) return null;
    return {
      platform: info.platform,
      arch: info.arch,
      totalGb: status.hardware.totalGb,
      dedicatedGpu: status.hardware.dedicatedGpu,
    };
  });
  const fit = () => {
    const known = computer();
    return known ? glimmerFit(known) : "stronger";
  };
  const thisLine = () => {
    const known = computer();
    if (!known) return "";
    const gb = String(Math.round(known.totalGb));
    return known.platform === "darwin" && known.arch === "arm64"
      ? fill(say().thisMac, { gb })
      : fill(say().thisOther, { gb });
  };
  return (
    <div class="vault-item own-ai-glimmer">
      <span class="vault-item-text">
        <strong>{say().title}</strong>
        <small>{fill(say().needs, { size: String(GLIMMER_DOWNLOAD_GB) })}</small>
        <Show when={thisLine()}>
          <small>
            {thisLine()} <Show when={fit() === "can"}>{say().can}</Show>
          </small>
        </Show>
        <Show when={fit() === "can"}>
          <small>{say().after}</small>
        </Show>
      </span>
      <Show
        when={fit() === "can"}
        fallback={<span class="own-ai-glimmer-needs">{say().stronger}</span>}
      >
        <button
          type="button"
          onClick={() => void window.sahkarmi.openUrl(GLIMMER_PAGE).catch(pressFailed)}
        >
          {say().get}
        </button>
      </Show>
    </div>
  );
}

export default MuseGlimmerCard;
