import type { AgentStatus } from "../../../shared/ipc";
import { t } from "../i18n";
import { firstRunCopy } from "./first-run-copy";
import { OwnAiSettings } from "./OwnAiSettings";
import { ProviderConnect } from "./ProviderConnect";
import { Dialog } from "./ui/Dialog";

/**
 * First run › "More AIs": the same lists Settings uses (Settings › AI & models "Add another AI",
 * and Your own AI), in the shared dialog, so any AI 0.41 offered can be connected here and the
 * person comes back to Continue. Loads only when opened.
 */
export function FirstRunMoreAis(props: { agentStatus: AgentStatus; onClose: () => void }) {
  return (
    <Dialog
      class="first-run-more-ais"
      size="xl"
      title={firstRunCopy().moreDialog}
      onClose={props.onClose}
    >
      <section aria-label={t("connectGroupOthers")}>
        <ProviderConnect agentStatus={props.agentStatus} />
      </section>
      <section class="first-run-more-own" aria-label={t("setOwnAi")}>
        <h3>{t("setOwnAi")}</h3>
        <OwnAiSettings />
      </section>
    </Dialog>
  );
}

export default FirstRunMoreAis;
