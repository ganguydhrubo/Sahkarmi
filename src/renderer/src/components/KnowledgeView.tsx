import { createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { Portal } from "solid-js/web";
import type {
  KnowledgeBaseSummary,
  KnowledgeHit,
  KnowledgeProgress,
  KnowledgeSemanticStatus,
  KnowledgeSourceStatus,
  KnowledgeSourceSummary,
} from "../../../shared/ipc";
import { anchorBelow } from "../anchored-popover";
import type { BotProfile } from "../data";
import { errorText } from "../failure-note";
import { type MessageKey, t } from "../i18n";
import { createLoad, Loaded } from "../load";
import { speechLocale } from "../preferences";
import { pressFailed } from "../press-failed";
import { EmptyState } from "./EmptyState";
import { Tip } from "./Tip";
import { LineIcon, MenuItem, MenuSurface } from "./ui/Menu";
import "./hub.css";
import "./knowledge.css";
import "./memory.css";

const STATUS_LABELS: Record<KnowledgeSourceStatus, MessageKey> = {
  pending: "knowledgeStatusPending",
  indexing: "knowledgeStatusIndexing",
  ready: "knowledgeStatusReady",
  failed: "knowledgeStatusFailed",
  missing: "knowledgeStatusMissing",
};

/** "Tax_Rules.pdf, p. 14" for a search hit. */
export function hitLabel(hit: KnowledgeHit): string {
  const c = hit.citation;
  const where =
    c.page !== null
      ? `p. ${c.page}`
      : c.slide !== null
        ? `slide ${c.slide}`
        : c.sheet
          ? `sheet ${c.sheet}`
          : c.heading
            ? c.heading
            : "";
  return where ? `${c.fileName}, ${where}` : c.fileName;
}

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(speechLocale(), {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function KnowledgeView(props: { workspaceId: string; bots: BotProfile[] }) {
  const [bases, setBases] = createSignal<KnowledgeBaseSummary[]>([]);
  const [selectedId, setSelectedId] = createSignal<string | null>(null);
  const [newName, setNewName] = createSignal("");
  const [creating, setCreating] = createSignal(false);
  const [renaming, setRenaming] = createSignal(false);
  const [renameValue, setRenameValue] = createSignal("");
  const [error, setError] = createSignal("");
  const [progress, setProgress] = createSignal<KnowledgeProgress | null>(null);
  const [query, setQuery] = createSignal("");
  const [hits, setHits] = createSignal<KnowledgeHit[] | null>(null);
  const [searching, setSearching] = createSignal(false);
  const [dropActive, setDropActive] = createSignal(false);
  const [semantic, setSemantic] = createSignal<KnowledgeSemanticStatus | null>(null);
  const [semanticBusy, setSemanticBusy] = createSignal(false);
  /** "Ask": the search box opens inside the base's card (design: knowledge.png). */
  const [asking, setAsking] = createSignal(false);
  /** The base's ... menu (rename, add folder, check for changes, delete). */
  const [moreOpen, setMoreOpen] = createSignal(false);
  const [morePlace, setMorePlace] = createSignal<Record<string, string>>({});
  let moreButton: HTMLButtonElement | undefined;

  const dropFiles = (event: DragEvent, kbId: string) => {
    event.preventDefault();
    setDropActive(false);
    const files = Array.from(event.dataTransfer?.files ?? []);
    const paths = api()?.pathsForFiles(files) ?? [];
    if (paths.length === 0) return;
    void run(() => api()?.addFiles(kbId, paths));
  };

  const api = () => window.sahkarmi?.knowledge;
  const workspaceBases = createMemo(() =>
    bases().filter((base) => base.workspaceId === props.workspaceId),
  );
  const selected = createMemo(
    () => workspaceBases().find((base) => base.id === selectedId()) ?? workspaceBases()[0] ?? null,
  );
  const workspaceBots = createMemo(() =>
    props.bots.filter((bot) => bot.workspaceId === props.workspaceId),
  );

  const apply = (next: KnowledgeBaseSummary[]) => {
    setBases(next);
    setError("");
  };

  const run = async (work: () => Promise<KnowledgeBaseSummary[]> | undefined) => {
    try {
      const next = await work();
      if (next) apply(next);
    } catch (err) {
      setError(errorText(err));
    }
  };

  const first = createLoad(async () => {
    const next = await api()?.list();
    if (next) apply(next);
  });
  onMount(() => {
    void first.run();
    void api()
      ?.semanticStatus?.()
      .then((status) => setSemantic(status))
      .catch(() => undefined);
    const unsubscribe = window.sahkarmi?.agent?.onEvent?.((event) => {
      if (event.type === "knowledge-changed") setBases(event.bases);
      else if (event.type === "knowledge-progress") {
        setProgress(event.progress.status === "indexing" ? event.progress : null);
      } else if (event.type === "knowledge-semantic") setSemantic(event.status);
    });
    onCleanup(() => unsubscribe?.());
  });

  const semanticAction = async (work: () => Promise<KnowledgeSemanticStatus> | undefined) => {
    setSemanticBusy(true);
    try {
      const next = await work();
      if (next) setSemantic(next);
      setError("");
    } catch (err) {
      setError(errorText(err));
      void api()
        ?.semanticStatus?.()
        .then((status) => setSemantic(status))
        .catch(() => undefined);
    } finally {
      setSemanticBusy(false);
    }
  };

  const semanticLine = (status: KnowledgeSemanticStatus): string => {
    if (status.state === "downloading") {
      const percent = status.sizeBytes > 0 ? (status.received / status.sizeBytes) * 100 : 0;
      return t("knowledgeSemanticDownloading", {
        percent: String(Math.min(99, Math.floor(percent))),
      });
    }
    if (status.state === "ready") {
      return t("knowledgeSemanticReady", {
        vectors: String(status.vectors),
        chunks: String(status.chunks),
      });
    }
    return t("knowledgeSemanticOff", {
      model: status.modelName,
      license: status.license,
      source: status.source,
    });
  };

  const create = async (event: Event) => {
    event.preventDefault();
    const name = newName().trim();
    if (!name) return;
    await run(async () => {
      const next = await api()?.create({ name, workspaceId: props.workspaceId });
      if (next) {
        const made = next.find((base) => !bases().some((known) => known.id === base.id));
        if (made) setSelectedId(made.id);
      }
      setNewName("");
      setCreating(false);
      return next;
    });
  };

  const rename = async (event: Event) => {
    event.preventDefault();
    const base = selected();
    const name = renameValue().trim();
    if (!base || !name) return;
    await run(() => api()?.update({ id: base.id, name }));
    setRenaming(false);
  };

  const remove = async () => {
    const base = selected();
    if (!base) return;
    if (!window.confirm(t("knowledgeDeleteConfirm", { name: base.name }))) return;
    await run(() => api()?.delete(base.id));
    setSelectedId(null);
    setHits(null);
  };

  const setAccessAll = async (all: boolean) => {
    const base = selected();
    if (!base) return;
    await run(() =>
      api()?.update({
        id: base.id,
        botIds: all ? [] : workspaceBots().map((bot) => bot.id),
      }),
    );
  };

  const toggleBot = async (botId: string, on: boolean) => {
    const base = selected();
    if (!base) return;
    const current = base.botIds.length > 0 ? base.botIds : workspaceBots().map((bot) => bot.id);
    const next = on ? [...new Set([...current, botId])] : current.filter((id) => id !== botId);
    await run(() => api()?.update({ id: base.id, botIds: next }));
  };

  const setPrivate = async (hidden: boolean) => {
    const base = selected();
    if (!base) return;
    await run(() => api()?.update({ id: base.id, privacy: hidden ? "owner" : "coworkers" }));
  };

  const search = async (event: Event) => {
    event.preventDefault();
    const base = selected();
    const text = query().trim();
    if (!base || !text) return;
    setSearching(true);
    try {
      const result = await api()?.search({ query: text, kbIds: [base.id], limit: 8 });
      setHits(result?.hits ?? []);
      setError("");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSearching(false);
    }
  };

  const readyCount = (base: KnowledgeBaseSummary) =>
    base.sources.filter((source) => source.status === "ready").length;

  /** Who may search a base, in a few words for its card. */
  const accessLine = (base: KnowledgeBaseSummary): string =>
    base.privacy === "owner"
      ? t("knowledgeAccessOnlyYou")
      : base.botIds.length === 0
        ? t("knowledgeAccessAll")
        : t("knowledgeAccessCount", { count: String(base.botIds.length) });

  const sourceRow = (source: KnowledgeSourceSummary) => {
    const base = selected();
    if (!base) return null;
    return (
      <li class={`knowledge-source knowledge-source-${source.status}`}>
        <span class="knowledge-source-text">
          <strong class="knowledge-source-name" title={source.path}>
            {source.name}
          </strong>
          <span class="knowledge-source-meta">
            <span>{source.kind}</span>
            <span>{formatBytes(source.size)}</span>
            <Show when={source.chunkCount > 0}>
              <span>{t("knowledgePassagesCount", { count: String(source.chunkCount) })}</span>
            </Show>
            <Show when={source.indexedAt}>
              <span>{formatDate(source.indexedAt)}</span>
            </Show>
            <span class={`knowledge-status knowledge-status-${source.status}`}>
              {t(STATUS_LABELS[source.status])}
            </span>
          </span>
          <Show when={source.error}>
            <span class="knowledge-source-error">{errorText(source.error)}</span>
          </Show>
        </span>
        <label class="knowledge-source-use" title={t("knowledgeEnabled")}>
          <input
            type="checkbox"
            checked={source.enabled}
            aria-label={t("knowledgeEnabledFor", { name: source.name })}
            onChange={(event) =>
              void run(() =>
                api()?.setSourceEnabled(base.id, source.id, event.currentTarget.checked),
              )
            }
          />
        </label>
        <button
          type="button"
          class="knowledge-icon-button own-look"
          title={t("knowledgeOpenFile")}
          aria-label={t("knowledgeOpenFileNamed", { name: source.name })}
          onClick={() => void api()?.openSource(base.id, source.id).catch(pressFailed)}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M1.5 10S4.5 4 10 4s8.5 6 8.5 6-3 6-8.5 6S1.5 10 1.5 10Z" />
            <circle cx="10" cy="10" r="2.6" />
          </svg>
        </button>
        <button
          type="button"
          class="knowledge-icon-button knowledge-remove own-look"
          title={t("knowledgeRemove")}
          aria-label={t("knowledgeRemoveNamed", { name: source.name })}
          onClick={() => void run(() => api()?.removeSource(base.id, source.id))}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10" />
          </svg>
        </button>
      </li>
    );
  };

  return (
    <section class="center-view knowledge-view" aria-labelledby="knowledge-heading">
      <header class="center-view-header window-drag">
        <h1 id="knowledge-heading">{t("knowledgeTitle")}</h1>
        <span class="center-view-badge" data-count={workspaceBases().length}>
          {workspaceBases().length}
        </span>
        <button type="button" class="hub-new own-look no-drag" onClick={() => setCreating(true)}>
          <span aria-hidden="true">+</span> {t("knowledgeNew")}
        </button>
      </header>

      <div class="center-view-body">
        <p class="center-view-intro">{t("knowledgeSubtitle")}</p>
        <Tip id="tipKnowledge" text="tipKnowledge" />
        <Show when={error()}>
          <p class="approval-error" role="alert">
            {error()}
          </p>
        </Show>
        <Show when={creating()}>
          <form class="knowledge-create" onSubmit={(event) => void create(event)}>
            <input
              ref={(input) => requestAnimationFrame(() => input.focus())}
              value={newName()}
              placeholder={t("knowledgeNamePlaceholder")}
              aria-label={t("knowledgeNamePlaceholder")}
              maxLength={80}
              onInput={(event) => setNewName(event.currentTarget.value)}
            />
            <button type="submit" class="button-primary">
              {t("knowledgeCreate")}
            </button>
            <button type="button" onClick={() => setCreating(false)}>
              {t("cancel")}
            </button>
          </form>
        </Show>

        <Show
          when={workspaceBases().length > 0}
          fallback={
            <Show when={!creating()}>
              <Loaded load={first}>
                <EmptyState
                  lead={t("emptyKnowledgeLead")}
                  promise={t("emptyKnowledgePromise")}
                  body={t("knowledgeEmpty")}
                  action={
                    <button type="button" class="button-primary" onClick={() => setCreating(true)}>
                      {t("knowledgeNew")}
                    </button>
                  }
                />
              </Loaded>
            </Show>
          }
        >
          {/* More than one base: a row of names to switch between them. */}
          <Show when={workspaceBases().length > 1}>
            <nav class="knowledge-list" aria-label={t("knowledgeTitle")}>
              <For each={workspaceBases()}>
                {(base) => (
                  <button
                    type="button"
                    class="knowledge-list-item own-look"
                    classList={{ "knowledge-list-active": selected()?.id === base.id }}
                    aria-current={selected()?.id === base.id ? "true" : undefined}
                    onClick={() => {
                      setSelectedId(base.id);
                      setHits(null);
                      setRenaming(false);
                      setAsking(false);
                    }}
                  >
                    <span class="knowledge-list-name">{base.name}</span>
                    <span class="knowledge-list-meta">
                      {t("knowledgeFiles", { count: String(readyCount(base)) })}
                      <Show when={base.indexing}> · {t("knowledgeIndexing")}</Show>
                      <Show when={base.privacy === "owner"}> · {t("knowledgePrivate")}</Show>
                    </span>
                  </button>
                )}
              </For>
            </nav>
          </Show>

          <Show when={selected()}>
            {(base) => (
              // biome-ignore lint/a11y/noStaticElementInteractions: drop target for files; the "Add files" button is the keyboard path
              <section
                class="knowledge-card"
                classList={{ "knowledge-drop-active": dropActive() }}
                aria-labelledby="knowledge-card-title"
                onDragOver={(event) => {
                  if (event.dataTransfer?.types.includes("Files")) {
                    event.preventDefault();
                    setDropActive(true);
                  }
                }}
                onDragLeave={(event) => {
                  if (event.currentTarget === event.target) setDropActive(false);
                }}
                onDrop={(event) => dropFiles(event, base().id)}
              >
                <Show when={dropActive()}>
                  <div class="attachment-drop-overlay">{t("knowledgeDropHint")}</div>
                </Show>
                <header class="knowledge-card-head">
                  <span class="knowledge-card-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 4v16M9 4v16M14 4l5 16" />
                    </svg>
                  </span>
                  <Show
                    when={renaming()}
                    fallback={
                      <div class="knowledge-card-title">
                        <h2 id="knowledge-card-title">{base().name}</h2>
                        <span class="knowledge-list-meta">
                          {t("knowledgeFiles", { count: String(readyCount(base())) })} ·{" "}
                          {accessLine(base())}
                          <Show when={base().indexing}> · {t("knowledgeIndexing")}</Show>
                        </span>
                      </div>
                    }
                  >
                    <form
                      class="knowledge-create knowledge-rename"
                      onSubmit={(event) => void rename(event)}
                    >
                      <input
                        ref={(input) => requestAnimationFrame(() => input.focus())}
                        value={renameValue()}
                        maxLength={80}
                        aria-label={t("knowledgeRename")}
                        onInput={(event) => setRenameValue(event.currentTarget.value)}
                      />
                      <button type="submit" class="button-primary">
                        {t("knowledgeRename")}
                      </button>
                      <button type="button" onClick={() => setRenaming(false)}>
                        {t("cancel")}
                      </button>
                    </form>
                  </Show>
                  <div class="knowledge-card-actions">
                    <button
                      type="button"
                      class="knowledge-ask own-look"
                      aria-pressed={asking()}
                      onClick={() => setAsking(!asking())}
                    >
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M3 4h14v9H8l-4 3v-3H3z" />
                      </svg>
                      {t("knowledgeAsk")}
                    </button>
                    <button
                      type="button"
                      class="knowledge-add own-look"
                      onClick={() => void run(() => api()?.addFiles(base().id))}
                    >
                      {t("knowledgeAddFiles")}
                    </button>
                    <button
                      type="button"
                      class="knowledge-icon-button own-look"
                      ref={moreButton}
                      aria-label={t("knowledgeMore")}
                      title={t("knowledgeMore")}
                      aria-haspopup="menu"
                      aria-expanded={moreOpen()}
                      onClick={() => {
                        setMorePlace(anchorBelow(moreButton));
                        setMoreOpen(!moreOpen());
                      }}
                    >
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <circle cx="4.5" cy="10" r="1.3" />
                        <circle cx="10" cy="10" r="1.3" />
                        <circle cx="15.5" cy="10" r="1.3" />
                      </svg>
                    </button>
                    <Show when={moreOpen()}>
                      <Portal>
                        <MenuSurface
                          class="knowledge-more-menu no-drag"
                          style={morePlace()}
                          label={t("knowledgeMore")}
                          keep={() => moreButton}
                          onClose={() => setMoreOpen(false)}
                        >
                          <MenuItem
                            label={t("knowledgeRename")}
                            icon={<LineIcon d="M4 14l9-9 2 2-9 9H4z" />}
                            onSelect={() => {
                              setMoreOpen(false);
                              setRenameValue(base().name);
                              setRenaming(true);
                            }}
                          />
                          <MenuItem
                            label={t("knowledgeAddFolder")}
                            icon={<LineIcon d="M3 6h5l2 2h7v8H3z" />}
                            onSelect={() => {
                              setMoreOpen(false);
                              void run(() => api()?.addFolder(base().id));
                            }}
                          />
                          <MenuItem
                            label={t("knowledgeSync")}
                            icon={
                              <LineIcon d="M4 10a6 6 0 0 1 10-4.5L16 7M16 3v4h-4M16 10a6 6 0 0 1-10 4.5L4 13M4 17v-4h4" />
                            }
                            disabled={base().indexing}
                            onSelect={() => {
                              setMoreOpen(false);
                              void run(() => api()?.sync(base().id));
                            }}
                          />
                          <MenuItem
                            label={t("knowledgeDelete")}
                            icon={<LineIcon d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10" />}
                            danger
                            onSelect={() => {
                              setMoreOpen(false);
                              void remove();
                            }}
                          />
                        </MenuSurface>
                      </Portal>
                    </Show>
                  </div>
                </header>

                <Show when={progress()?.kbId === base().id && progress()}>
                  {(current) => (
                    <p class="knowledge-progress" aria-live="polite">
                      {t("knowledgeIndexingFile", {
                        name: current().name,
                        done: String(current().done + 1),
                        total: String(current().total),
                      })}
                    </p>
                  )}
                </Show>

                <Show when={asking()}>
                  <div class="knowledge-ask-panel">
                    <form class="knowledge-create" onSubmit={(event) => void search(event)}>
                      <input
                        ref={(input) => requestAnimationFrame(() => input.focus())}
                        type="search"
                        value={query()}
                        placeholder={t("knowledgeTryPlaceholder")}
                        aria-label={t("knowledgeTry")}
                        onInput={(event) => setQuery(event.currentTarget.value)}
                      />
                      <button type="submit" class="button-primary" disabled={searching()}>
                        {t("knowledgeSearch")}
                      </button>
                    </form>
                    <Show when={hits()}>
                      {(found) => (
                        <Show
                          when={found().length > 0}
                          fallback={<p class="center-view-empty">{t("knowledgeNoHits")}</p>}
                        >
                          <ol class="knowledge-hits">
                            <For each={found()}>
                              {(hit) => (
                                <li class="knowledge-hit">
                                  <button
                                    type="button"
                                    class="knowledge-hit-head"
                                    onClick={() =>
                                      void api()?.openSource(
                                        hit.citation.kbId,
                                        hit.citation.documentId,
                                      )
                                    }
                                  >
                                    <span class="citation-pill">{hit.citation.id}</span>
                                    <span>{hitLabel(hit)}</span>
                                  </button>
                                  <p>{hit.citation.excerpt}</p>
                                </li>
                              )}
                            </For>
                          </ol>
                        </Show>
                      )}
                    </Show>
                  </div>
                </Show>

                <Show
                  when={base().sources.length > 0}
                  fallback={<p class="knowledge-card-empty">{t("knowledgeNoSources")}</p>}
                >
                  <ul class="knowledge-files" aria-label={t("knowledgeSources")}>
                    <For each={base().sources}>{sourceRow}</For>
                  </ul>
                </Show>

                <Show when={base().folders.length > 0}>
                  <h3 class="knowledge-card-section">{t("knowledgeFolders")}</h3>
                  <ul class="knowledge-folders">
                    <For each={base().folders}>
                      {(folder) => (
                        <li>
                          <span title={folder.path}>{folder.path}</span>
                          <span class="knowledge-list-meta">
                            {t("knowledgeFiles", { count: String(folder.fileCount) })}
                          </span>
                          <button
                            type="button"
                            class="button-danger-quiet"
                            onClick={() =>
                              void run(() => api()?.removeFolder(base().id, folder.id))
                            }
                          >
                            {t("knowledgeRemove")}
                          </button>
                        </li>
                      )}
                    </For>
                  </ul>
                </Show>

                {/* Who may search it: folded away, its summary is in the card's head line. */}
                <details class="knowledge-access">
                  <summary>{t("knowledgeAccess")}</summary>
                  <fieldset class="knowledge-access-group">
                    <legend class="sr-only">{t("knowledgeAccess")}</legend>
                    <label class="knowledge-toggle">
                      <input
                        type="radio"
                        name={`access-${base().id}`}
                        checked={base().botIds.length === 0}
                        onChange={() => void setAccessAll(true)}
                      />
                      <span>{t("knowledgeAccessAll")}</span>
                    </label>
                    <label class="knowledge-toggle">
                      <input
                        type="radio"
                        name={`access-${base().id}`}
                        checked={base().botIds.length > 0}
                        onChange={() => void setAccessAll(false)}
                      />
                      <span>{t("knowledgeAccessSome")}</span>
                    </label>
                    <Show when={base().botIds.length > 0}>
                      <div class="knowledge-bots">
                        <For each={workspaceBots()}>
                          {(bot) => (
                            <label class="knowledge-toggle">
                              <input
                                type="checkbox"
                                checked={base().botIds.includes(bot.id)}
                                onChange={(event) =>
                                  void toggleBot(bot.id, event.currentTarget.checked)
                                }
                              />
                              <span>{bot.name}</span>
                            </label>
                          )}
                        </For>
                      </div>
                    </Show>
                  </fieldset>
                  <label class="knowledge-toggle knowledge-private">
                    <input
                      type="checkbox"
                      checked={base().privacy === "owner"}
                      onChange={(event) => void setPrivate(event.currentTarget.checked)}
                    />
                    <span>{t("knowledgePrivateHint")}</span>
                  </label>
                </details>
              </section>
            )}
          </Show>
        </Show>
        <Show when={semantic()}>
          {(status) => (
            <section class="knowledge-semantic" aria-labelledby="knowledge-semantic-heading">
              <div class="knowledge-semantic-text">
                <h3 id="knowledge-semantic-heading">{t("knowledgeSemanticTitle")}</h3>
                <p>{t("knowledgeSemanticHint", { size: formatBytes(status().sizeBytes) })}</p>
                <p class="knowledge-list-meta" aria-live="polite">
                  {semanticLine(status())}
                </p>
                <Show when={status().state === "downloading"}>
                  <progress
                    class="knowledge-semantic-progress"
                    max={Math.max(1, status().sizeBytes)}
                    value={status().received}
                  />
                </Show>
                <Show when={status().error}>
                  <p class="knowledge-source-error">
                    {t("knowledgeSemanticError", { error: errorText(status().error) })}
                  </p>
                </Show>
              </div>
              <div class="knowledge-actions">
                <Show
                  when={status().state !== "ready"}
                  fallback={
                    <button
                      type="button"
                      class="button-danger-quiet"
                      disabled={semanticBusy()}
                      onClick={() => void semanticAction(() => api()?.removeSemantic())}
                    >
                      {t("knowledgeSemanticRemove")}
                    </button>
                  }
                >
                  <button
                    type="button"
                    class="button-primary"
                    disabled={semanticBusy() || status().state === "downloading"}
                    onClick={() => void semanticAction(() => api()?.installSemantic())}
                  >
                    {t("knowledgeSemanticInstall")}
                  </button>
                </Show>
              </div>
            </section>
          )}
        </Show>
      </div>
    </section>
  );
}
