import { createEffect, createSignal, For, on, Show } from "solid-js";
import type { SharedFileEntry } from "../../../shared/ipc";
import { copyText } from "../clipboard";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { createLoad, Loaded } from "../load";
import { language, speechLocale } from "../preferences";
import { pressFailed } from "../press-failed";
import { wallWord } from "../wall-words";
import { EmptyAction } from "./EmptyState";
import "./hub.css";
import "./shared-files.css";

/** A long folder path keeps its drive and its last folders: "C:\Users\…\Sahkarmi\Shared". */
function middlePath(path: string, max = 42): string {
  if (path.length <= max) return path;
  const tail = Math.floor(max * 0.6);
  return `${path.slice(0, max - tail - 1)}…${path.slice(-tail)}`;
}

/** Library › Shared files; `compact` is the same list inside the chat Inspector's Files tab. */
export function SharedFilesView(props: { compact?: boolean } = {}) {
  const [directory, setDirectory] = createSignal("");
  const [error, setError] = createSignal<string | null>(null);
  const [copied, setCopied] = createSignal(false);
  type Listing = Awaited<ReturnType<typeof window.sahkarmi.files.list>>;
  const [listing, setListing] = createSignal<Listing | null>(null);
  // Not a resource: that would hide the whole page, title and all, until the folder is read.
  const reading = createLoad(async () => {
    const path = directory();
    const next = await window.sahkarmi.files.list(path).catch((cause) => {
      if (path === directory()) setListing(null);
      throw cause;
    });
    if (path === directory()) setListing(next);
  });
  createEffect(on(directory, () => void reading.run()));
  const crumbs = () => {
    const parts = (listing()?.directory ?? "").split("/").filter(Boolean);
    return parts.map((name, index) => ({ name, path: parts.slice(0, index + 1).join("/") }));
  };

  async function addFiles() {
    setError(null);
    try {
      setListing(await window.sahkarmi.files.add(directory()));
      reading.arrived();
    } catch (cause) {
      setError(errorText(cause));
    }
  }

  function act(entry: SharedFileEntry | null, action: "open" | "reveal" | "older") {
    setError(null);
    void window.sahkarmi.files
      .open({ path: entry?.path ?? directory(), action })
      .catch((cause) => setError(errorText(cause)));
  }

  return (
    <section
      class={props.compact ? "files-view files-compact" : "center-view files-view"}
      aria-labelledby={props.compact ? undefined : "files-heading"}
      aria-label={props.compact ? t("sharedFiles") : undefined}
    >
      <header class="center-view-header window-drag">
        <h1 id="files-heading">{t("sharedFiles")}</h1>
        <div class="center-view-actions no-drag">
          <button type="button" onClick={() => act(null, "reveal")}>
            {t("openFolder")}
          </button>
          <button
            type="button"
            class={props.compact ? "button-primary" : "hub-new own-look"}
            onClick={() => void addFiles()}
          >
            <Show when={!props.compact}>
              <span aria-hidden="true">+</span>{" "}
            </Show>
            {t("addFiles")}
          </button>
        </div>
      </header>
      <div class="center-view-body">
        <p class="center-view-intro">
          {t("sharedFilesIntro")}{" "}
          <Show when={props.compact} fallback={<code>{listing()?.root}</code>}>
            {/* One line, the middle shortened; the whole path on hover and in Copy. */}
            <span class="files-path" title={listing()?.root ?? ""}>
              <code>{middlePath(listing()?.root ?? "")}</code>
              <button
                type="button"
                class="files-path-copy own-look"
                disabled={!listing()?.root}
                aria-label={t(copied() ? "routineWebhookCopied" : "routineWebhookCopy")}
                title={t(copied() ? "routineWebhookCopied" : "routineWebhookCopy")}
                onClick={() =>
                  void copyText(listing()?.root ?? "")
                    .then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    })
                    .catch(pressFailed)
                }
              >
                {copied() ? "✓" : "⧉"}
              </button>
            </span>
          </Show>
        </p>
        <Show when={listing()?.older}>
          <p class="settings-meta">
            {wallWord("older")}{" "}
            <button type="button" class="link-button" onClick={() => act(null, "older")}>
              {t("openFolder")}
            </button>
          </p>
        </Show>
        <nav class="files-breadcrumbs" aria-label={t("mcpxFolder")}>
          {/* At the top folder the page title already says where you are (reviewer, 19 Dec). */}
          <Show when={props.compact || crumbs().length > 0}>
            <button
              type="button"
              class={props.compact ? undefined : "own-look"}
              aria-label={t("sharedFiles")}
              title={t("sharedFiles")}
              onClick={() => setDirectory("")}
            >
              {props.compact ? "⌂" : t("sharedFiles")}
            </button>
          </Show>
          <For each={crumbs()}>
            {(crumb) => (
              <>
                <span aria-hidden="true">/</span>
                <button
                  type="button"
                  class={props.compact ? undefined : "own-look"}
                  onClick={() => setDirectory(crumb.path)}
                >
                  {crumb.name}
                </button>
              </>
            )}
          </For>
          <button
            type="button"
            class="files-refresh"
            onClick={() => void reading.run()}
            aria-label={t("usageRefresh")}
          >
            ↻
          </button>
        </nav>
        <Show when={error()}>
          <p class="center-view-error" role="alert">
            {error()}
          </p>
        </Show>
        <Show
          when={(listing()?.entries.length ?? 0) > 0}
          fallback={
            <Loaded load={reading}>
              <EmptyAction
                text={t("emptyFolder")}
                label={t("openFolder")}
                onAction={() => act(null, "reveal")}
              />
            </Loaded>
          }
        >
          <Show
            when={!props.compact}
            fallback={
              <table class="files-table">
                <tbody>
                  <For each={listing()?.entries ?? []}>
                    {(entry) => (
                      <tr>
                        <td class="files-name">
                          <button
                            type="button"
                            title={entry.name}
                            onClick={() =>
                              entry.kind === "directory"
                                ? setDirectory(entry.path)
                                : act(entry, "open")
                            }
                          >
                            <span
                              class={`files-icon files-icon-${entry.kind}`}
                              aria-hidden="true"
                            />
                            {entry.name}
                          </button>
                        </td>
                        <td class="files-size">
                          {entry.kind === "file" ? formatSize(entry.size) : ""}
                        </td>
                        <td class="files-date">{formatDate(entry.modifiedAt)}</td>
                        <td class="files-actions">
                          <button type="button" onClick={() => act(entry, "reveal")}>
                            {t("openFolder")}
                          </button>
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            }
          >
            {/* The page (design files.png): one card, a row per file or folder. */}
            <ul class="files-list" aria-label={t("sharedFiles")}>
              <For each={listing()?.entries ?? []}>
                {(entry) => {
                  const open = () =>
                    entry.kind === "directory" ? setDirectory(entry.path) : act(entry, "open");
                  return (
                    <li class="files-row">
                      <span class={`files-tile files-tile-${fileKind(entry)}`} aria-hidden="true">
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d={FILE_ICON[fileKind(entry)]} />
                        </svg>
                      </span>
                      <span class="files-row-text">
                        {/* The folder is in the path above; the row shows the name only. */}
                        <strong title={entry.name}>{entry.name.split(/[\\/]/).pop()}</strong>
                        <span class="files-row-meta">
                          <Show when={entry.kind === "file"}>
                            <span>{formatSize(entry.size)}</span>
                          </Show>
                          <span>{formatDate(entry.modifiedAt)}</span>
                        </span>
                      </span>
                      <button
                        type="button"
                        class="files-row-reveal own-look"
                        title={t("openFolder")}
                        aria-label={`${t("openFolder")}: ${entry.name}`}
                        onClick={() => act(entry, "reveal")}
                      >
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M3 6h5l2 2h7v8H3z" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        class="files-row-open own-look"
                        aria-label={`${t("open")}: ${entry.name}`}
                        onClick={open}
                      >
                        {t("open")}
                      </button>
                    </li>
                  );
                }}
              </For>
            </ul>
          </Show>
        </Show>
      </div>
    </section>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatDate(value: string): string {
  // Written in the app's language, as everywhere else (not the computer's own locale).
  return new Intl.DateTimeFormat(speechLocale(language()), {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

type FileKind = "folder" | "sheet" | "doc" | "image" | "pdf" | "other";

/** What a row's tile shows, from the file's ending. */
function fileKind(entry: SharedFileEntry): FileKind {
  if (entry.kind === "directory") return "folder";
  const ending = entry.name.toLowerCase().split(".").pop() ?? "";
  if (["xlsx", "xls", "csv", "ods", "tsv"].includes(ending)) return "sheet";
  if (["docx", "doc", "md", "txt", "rtf", "odt", "pptx"].includes(ending)) return "doc";
  if (["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp"].includes(ending)) return "image";
  if (ending === "pdf") return "pdf";
  return "other";
}

const FILE_ICON: Record<FileKind, string> = {
  folder: "M3 6h5l2 2h7v8H3z",
  sheet: "M4 3h12v14H4zM4 8h12M4 12h12M9 3v14",
  doc: "M5 2h7l4 4v12H5zM12 2v4h4M8 10h5M8 13h5",
  image: "M3 4h14v12H3zM3 13l4-4 4 4 2-2 4 4M13 8.5a1 1 0 1 0 0-.1",
  pdf: "M5 2h7l4 4v12H5zM12 2v4h4M8 11h1.5a1.5 1.5 0 0 0 0-3H8v6",
  other: "M5 2h7l4 4v12H5zM12 2v4h4",
};
