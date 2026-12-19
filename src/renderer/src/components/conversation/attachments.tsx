import { createSignal, For, Show } from "solid-js";
import type { AttachmentSummary } from "../../../../shared/ipc";
import { previewKindOf } from "../../../../shared/preview";
import { t } from "../../i18n";
import { language } from "../../preferences";
import { MenuItem, MenuSurface } from "../ui/Menu";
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
  // Older Hands-on captures carry no tag: a picture and its words made together are named
  // screen-<n>.jpg and screen-text-<n>.txt with the same number. Only such a pair, both in the
  // same message, is grouped; both files stay inside the snapshot (nothing is hidden).
  const pairOf = (name: string) => name.match(/^screen(-text)?-(\d{10,})\.(jpe?g|png|txt)$/i);
  const numbers = new Map<string, number>();
  for (const attachment of attachments) {
    const match = attachment.origin ? null : pairOf(attachment.name);
    if (match) numbers.set(match[2] as string, (numbers.get(match[2] as string) ?? 0) + 1);
  }
  for (let attachment of attachments) {
    const legacy = attachment.origin ? null : pairOf(attachment.name);
    const origin =
      attachment.origin ??
      (legacy && numbers.get(legacy[2] as string) === 2
        ? {
            kind: legacy[1] ? ("screen-text" as const) : ("screen-image" as const),
            captureId: `legacy-${legacy[2]}`,
            capturedAt: new Date(Number(legacy[2])).toISOString(),
          }
        : undefined);
    if (!origin) {
      files.push(attachment);
      continue;
    }
    if (!attachment.origin) attachment = { ...attachment, origin };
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
    : new Intl.DateTimeFormat(language(), { timeStyle: "short" }).format(at);
}

/** A long name keeps its start and its ending (the type): "Quarterly sa…les.xlsx". */
export function middleName(name: string, max = 30): string {
  if (name.length <= max) return name;
  const keep = max - 1;
  const tail = Math.min(12, Math.floor(keep / 2));
  return `${name.slice(0, keep - tail)}…${name.slice(-tail)}`;
}

/**
 * One file card (owner, 18 Dec: cards resized and jumped while the pointer passed over them).
 * Its size never depends on hover: the whole card opens the file (in the Preview tab when it can
 * be shown there, else with its own app), and one ⋯ button that always keeps its place opens
 * the shared menu with Preview, Open and Show in folder.
 */
function AttachmentCard(props: {
  attachment: AttachmentSummary;
  onPreview: (attachment: AttachmentSummary) => void;
  onAction: (attachment: AttachmentSummary, action: AttachmentAction) => void;
  onOpenPreview?: (attachment: AttachmentSummary) => void;
}) {
  const attachment = () => props.attachment;
  const [menu, setMenu] = createSignal(false);
  let more: HTMLButtonElement | undefined;
  const canPreview = () =>
    Boolean(props.onOpenPreview) && previewKindOf(attachment().name) !== "other";
  const openMain = () => {
    if (canPreview()) props.onOpenPreview?.(attachment());
    else if (attachment().previewKind !== "none") props.onPreview(attachment());
    else props.onAction(attachment(), "open");
  };
  return (
    <div class="message-attachment">
      <button
        type="button"
        class="attachment-preview-button"
        aria-label={t("attachmentPreview", { name: attachment().name })}
        title={attachment().name}
        onClick={openMain}
      >
        <Show
          when={attachment().previewKind === "image"}
          fallback={<span class="file-type-badge">{fileBadge(attachment())}</span>}
        >
          <img src={attachment().previewUrl ?? ""} alt="" />
        </Show>
        <span class="attachment-copy">
          <strong>{middleName(attachment().name)}</strong>
          <small>{formatFileSize(attachment().size)}</small>
        </span>
      </button>
      <span class="attachment-more-anchor">
        <button
          type="button"
          class="attachment-more own-look"
          ref={more}
          aria-haspopup="menu"
          aria-expanded={menu()}
          aria-label={t("previewMore")}
          title={t("previewMore")}
          onClick={() => setMenu((open) => !open)}
        >
          ⋯
        </button>
        <Show when={menu()}>
          <MenuSurface
            class="attachment-file-menu"
            label={attachment().name}
            anchor={() => more}
            keep={() => more}
            onClose={() => {
              setMenu(false);
              more?.focus();
            }}
          >
            <Show when={canPreview()}>
              <MenuItem
                label={t("previewTab")}
                onSelect={() => {
                  setMenu(false);
                  props.onOpenPreview?.(attachment());
                }}
              />
            </Show>
            <MenuItem
              label={t("attachmentOpen")}
              onSelect={() => {
                setMenu(false);
                props.onAction(attachment(), "open");
              }}
            />
            <MenuItem
              label={revealLabel()}
              onSelect={() => {
                setMenu(false);
                props.onAction(attachment(), "reveal");
              }}
            />
          </MenuSurface>
        </Show>
      </span>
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
