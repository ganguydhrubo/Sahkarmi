import { createResource, createSignal, For, Show } from "solid-js";
import type { SharedFileEntry } from "../../../shared/ipc";
import { t } from "../i18n";
import { EmptyAction } from "./EmptyState";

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
  const [listing, { mutate, refetch }] = createResource(directory, (path) =>
    window.sahkarmi.files.list(path).catch((cause) => {
      setError(cause instanceof Error ? cause.message : String(cause));
      return null;
    }),
  );
  const crumbs = () => {
    const parts = (listing()?.directory ?? "").split("/").filter(Boolean);
    return parts.map((name, index) => ({ name, path: parts.slice(0, index + 1).join("/") }));
  };

  async function addFiles() {
    setError(null);
    try {
      mutate(await window.sahkarmi.files.add(directory()));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  }

  function act(entry: SharedFileEntry | null, action: "open" | "reveal") {
    setError(null);
    void window.sahkarmi.files
      .open({ path: entry?.path ?? directory(), action })
      .catch((cause) => setError(cause instanceof Error ? cause.message : String(cause)));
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
          <button type="button" class="button-primary" onClick={() => void addFiles()}>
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
                aria-label={t("routineWebhookCopy")}
                title={t("routineWebhookCopy")}
                onClick={() => void navigator.clipboard?.writeText(listing()?.root ?? "")}
              >
                ⧉
              </button>
            </span>
          </Show>
        </p>
        <nav class="files-breadcrumbs" aria-label="Folder">
          <button
            type="button"
            aria-label={t("sharedFiles")}
            title={t("sharedFiles")}
            onClick={() => setDirectory("")}
          >
            {props.compact ? "⌂" : t("sharedFiles")}
          </button>
          <For each={crumbs()}>
            {(crumb) => (
              <>
                <span aria-hidden="true">/</span>
                <button type="button" onClick={() => setDirectory(crumb.path)}>
                  {crumb.name}
                </button>
              </>
            )}
          </For>
          <button
            type="button"
            class="files-refresh"
            onClick={() => void refetch()}
            aria-label="Refresh"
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
            <Show when={!listing.loading} fallback={<p class="center-view-empty">…</p>}>
              <EmptyAction
                text={t("emptyFolder")}
                label={t("openFolder")}
                onAction={() => act(null, "reveal")}
              />
            </Show>
          }
        >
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
                          entry.kind === "directory" ? setDirectory(entry.path) : act(entry, "open")
                        }
                      >
                        <span class={`files-icon files-icon-${entry.kind}`} aria-hidden="true" />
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
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}
