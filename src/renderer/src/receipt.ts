import { t } from "./i18n";

/** "Done in 2 min · 6 steps · 2 files · 1 approval": only the parts that are not zero. */
export function receiptText(done: {
  steps: number;
  files: number;
  approvals: number;
  ms: number;
}): string {
  const seconds = Math.max(1, Math.round(done.ms / 1000));
  const time =
    seconds < 60
      ? t("receiptSeconds", { count: String(seconds) })
      : t("receiptMinutes", { count: String(Math.round(seconds / 60)) });
  const parts = [t("receiptDone", { time })];
  parts.push(t(done.steps === 1 ? "receiptStep" : "receiptSteps", { count: String(done.steps) }));
  if (done.files > 0)
    parts.push(t(done.files === 1 ? "receiptFile" : "receiptFiles", { count: String(done.files) }));
  if (done.approvals > 0)
    parts.push(
      t(done.approvals === 1 ? "receiptApproval" : "receiptApprovals", {
        count: String(done.approvals),
      }),
    );
  return parts.join(" · ");
}
