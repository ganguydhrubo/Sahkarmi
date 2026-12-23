import { t } from "../i18n";
import "./first-home.css";

/**
 * After the first result (the sample file job), the one next step: the owner's own file. Shown
 * once, in the same dock as the routine offer, never next to it.
 */
export default function FirstResultCard(props: {
  /** After a ready job: its own line instead of the "first result" one. */
  line?: string | null;
  onChooseFile: () => void;
  onClose: () => void;
}) {
  return (
    <section
      class="routine-offer first-result-card"
      classList={{
        "first-result-still":
          Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4,
      }}
      aria-labelledby="first-result-title"
    >
      <p id="first-result-title">
        <strong>{props.line ?? t("firstNextTitle")}</strong>
      </p>
      <div class="routine-offer-actions">
        <button type="button" class="button-primary" onClick={() => props.onChooseFile()}>
          {t("firstNextAttach")}
        </button>
        <button type="button" onClick={() => props.onClose()}>
          {t("welcomeNotNow")}
        </button>
      </div>
    </section>
  );
}
