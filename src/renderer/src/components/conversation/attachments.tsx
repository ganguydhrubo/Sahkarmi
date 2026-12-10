import { For, Show } from "solid-js";
import type { AttachmentSummary } from "../../../../shared/ipc";
import { t } from "../../i18n";

export type AttachmentAction = "open" | "reveal";

/** The short type label shown on a file card: "PDF", "TXT" or the extension. */
export function fileBadge(attachment: AttachmentSummary): string {
  if (attachment.previewKind === "pdf") return "PDF";
  if (attachment.previewKind === "text") return "TXT";
  const dot = attachment.name.lastIndexOf(".");
  const extension = dot >= 0 ? attachment.name.slice(dot + 1) : "";
  return extension ? extension.toUpperCase().slice(0, 4) : "FILE";
}

/** "Show in Finder" on a Mac, "Show in folder" on Windows and Linux. */
export function revealLabel(): string {
  return document.documentElement.dataset.platform === "darwin"
    ? t("attachmentShowInFinder")
    : t("attachmentShowInFolder");
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Files carried by a message: a preview button plus Open and Show in folder actions each. */
export function AttachmentCards(props: {
  attachments: AttachmentSummary[];
  onPreview: (attachment: AttachmentSummary) => void;
  onAction: (attachment: AttachmentSummary, action: AttachmentAction) => void;
}) {
  return (
    <div class="message-attachments">
      <For each={props.attachments}>
        {(attachment) => (
          <div class="message-attachment">
            <button
              type="button"
              class="attachment-preview-button"
              aria-label={t("attachmentPreview", { name: attachment.name })}
              disabled={attachment.previewKind === "none"}
              onClick={() => props.onPreview(attachment)}
            >
              <Show
                when={attachment.previewKind === "image"}
                fallback={<span class="file-type-badge">{fileBadge(attachment)}</span>}
              >
                <img src={attachment.previewUrl ?? ""} alt="" />
              </Show>
              <span>
                <strong>{attachment.name}</strong>
                <small>{formatFileSize(attachment.size)}</small>
              </span>
            </button>
            <div class="attachment-actions">
              <button type="button" onClick={() => props.onAction(attachment, "open")}>
                {t("attachmentOpen")}
              </button>
              <button type="button" onClick={() => props.onAction(attachment, "reveal")}>
                {revealLabel()}
              </button>
            </div>
          </div>
        )}
      </For>
    </div>
  );
}
