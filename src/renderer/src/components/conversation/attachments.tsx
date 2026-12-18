import { For, Show } from "solid-js";
import type { AttachmentSummary } from "../../../../shared/ipc";
import { previewKindOf } from "../../../../shared/preview";
import { t } from "../../i18n";
import "./attachments.css";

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

/**
 * Splits a message's files: Hands-on screen captures (marked by the app with an origin and a
 * shared captureId, never guessed from a file name) become one group per capture; every other
 * file stays on its own, in its original order.
 */
export function groupAttachments(attachments: readonly AttachmentSummary[]): {
  snapshots: { captureId: string; capturedAt: string; files: AttachmentSummary[] }[];
  files: AttachmentSummary[];
} {
  const snapshots = new Map<
    string,
    { captureId: string; capturedAt: string; files: AttachmentSummary[] }
  >();
  const files: AttachmentSummary[] = [];
  for (const attachment of attachments) {
    const origin = attachment.origin;
    if (!origin) {
      files.push(attachment);
      continue;
    }
    const group = snapshots.get(origin.captureId) ?? {
      captureId: origin.captureId,
      capturedAt: origin.capturedAt,
      files: [],
    };
    group.files.push(attachment);
    snapshots.set(origin.captureId, group);
  }
  // The picture first, then its words.
  for (const group of snapshots.values()) {
    group.files.sort((a, b) =>
      a.origin?.kind === b.origin?.kind ? 0 : a.origin?.kind === "screen-image" ? -1 : 1,
    );
  }
  return { snapshots: [...snapshots.values()], files };
}

function snapshotTime(iso: string): string {
  const at = new Date(iso);
  return Number.isNaN(at.getTime())
    ? ""
    : new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(at);
}

/** One file card: preview, name and size, then Open and Show in folder. */
function AttachmentCard(props: {
  attachment: AttachmentSummary;
  onPreview: (attachment: AttachmentSummary) => void;
  onAction: (attachment: AttachmentSummary, action: AttachmentAction) => void;
  onOpenPreview?: (attachment: AttachmentSummary) => void;
}) {
  const attachment = () => props.attachment;
  return (
    <div class="message-attachment">
      <button
        type="button"
        class="attachment-preview-button"
        aria-label={t("attachmentPreview", { name: attachment().name })}
        disabled={attachment().previewKind === "none"}
        onClick={() => props.onPreview(attachment())}
      >
        <Show
          when={attachment().previewKind === "image"}
          fallback={<span class="file-type-badge">{fileBadge(attachment())}</span>}
        >
          <img src={attachment().previewUrl ?? ""} alt="" />
        </Show>
        <span>
          <strong>{attachment().name}</strong>
          <small>{formatFileSize(attachment().size)}</small>
        </span>
      </button>
      <div class="attachment-actions">
        <Show when={props.onOpenPreview && previewKindOf(attachment().name) !== "other"}>
          <button type="button" onClick={() => props.onOpenPreview?.(attachment())}>
            {t("previewTab")}
          </button>
        </Show>
        <button type="button" onClick={() => props.onAction(attachment(), "open")}>
          {t("attachmentOpen")}
        </button>
        <button type="button" onClick={() => props.onAction(attachment(), "reveal")}>
          {revealLabel()}
        </button>
      </div>
    </div>
  );
}

/**
 * Files carried by a message. A Hands-on screen capture (picture and screen text) shows as one
 * "Screen snapshot" that opens to both files; every other file is its own card.
 */
export function AttachmentCards(props: {
  attachments: AttachmentSummary[];
  onPreview: (attachment: AttachmentSummary) => void;
  onAction: (attachment: AttachmentSummary, action: AttachmentAction) => void;
  /** The Preview pane; with `offer`, the newest viewable file gets one quiet line. */
  onOpenPreview?: (attachment: AttachmentSummary) => void;
  offer?: boolean;
}) {
  const grouped = () => groupAttachments(props.attachments);
  const offered = () =>
    props.offer && props.onOpenPreview
      ? [...grouped().files]
          .reverse()
          .find((file) => !["other", "image"].includes(previewKindOf(file.name)))
      : undefined;
  return (
    <div class="message-attachments">
      <Show when={offered()}>
        {(file) => (
          <button type="button" class="preview-offer" onClick={() => props.onOpenPreview?.(file())}>
            <span aria-hidden="true">◧</span>
            {t("previewOpen")}
            <small>{file().name}</small>
          </button>
        )}
      </Show>
      <For each={grouped().snapshots}>
        {(snapshot) => {
          const picture = () => snapshot.files.find((file) => file.previewKind === "image");
          return (
            <details class="screen-snapshot">
              <summary>
                <Show when={picture()}>
                  {(image) => <img src={image().previewUrl ?? ""} alt="" />}
                </Show>
                <span>
                  <strong>{t("screenSnapshot")}</strong>
                  <small>
                    {t("screenSnapshotLine", {
                      time: snapshotTime(snapshot.capturedAt),
                      count: String(snapshot.files.length),
                    })}
                  </small>
                </span>
              </summary>
              <For each={snapshot.files}>
                {(attachment) => (
                  <AttachmentCard
                    attachment={attachment}
                    onPreview={props.onPreview}
                    onAction={props.onAction}
                    onOpenPreview={props.onOpenPreview}
                  />
                )}
              </For>
            </details>
          );
        }}
      </For>
      <For each={grouped().files}>
        {(attachment) => (
          <AttachmentCard
            attachment={attachment}
            onPreview={props.onPreview}
            onAction={props.onAction}
            onOpenPreview={props.onOpenPreview}
          />
        )}
      </For>
    </div>
  );
}
