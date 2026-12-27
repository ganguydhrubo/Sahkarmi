import {
  createEffect,
  createMemo,
  createSignal,
  For,
  on,
  onCleanup,
  onMount,
  Show,
} from "solid-js";
import {
  disagreeing,
  endsSoon,
  MEMORY_CATEGORIES,
  type MemoryAct,
  type MemoryMore,
} from "../../../shared/agent-memory";
import type { AgentMemory, AgentMemoryCategory } from "../../../shared/ipc";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { createLoad, Loaded } from "../load";
import { kindLabel, memoryWord } from "../memory-words";
import { speechLocale } from "../preferences";
import { pressFailed } from "../press-failed";
import { EmptyState } from "./EmptyState";
import { MemoryExtras, MemoryFields, today } from "./MemoryFields";
import { Dialog } from "./ui/Dialog";
import "./hub.css";
import "./memory.css";

type MemoryKind = AgentMemoryCategory;

const KINDS = MEMORY_CATEGORIES;
/** The four everybody knows stay in view; the others appear once there is one. */
const ALWAYS: readonly string[] = ["fact", "decision", "preference", "architecture"];

/** Long notes start folded so the grid stays even; the owner can open each one. */
const LONG_NOTE = 360;

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&apos;": "'",
};

/** Coworkers sometimes save "&amp;" for "&"; show what they meant. */
export function readableText(value: string): string {
  return value.replace(
    /&(?:amp|lt|gt|quot|#39|#x27|apos);/g,
    (entity) => ENTITIES[entity] ?? entity,
  );
}

function formatUpdated(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(speechLocale(), {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** Memories shown at first and added by each "Show more". */
const PAGE = 100;

export function MemoryView(props: {
  workspaceId: string;
  bots?: Array<{ id: string; name: string }>;
}) {
  const [memories, setMemories] = createSignal<AgentMemory[]>([]);
  const [total, setTotal] = createSignal(0);
  const [shown, setShown] = createSignal(PAGE);
  const [searchQuery, setSearchQuery] = createSignal("");
  const [editingId, setEditingId] = createSignal<string | null>(null);
  const [selectedKind, setSelectedKind] = createSignal<"all" | MemoryKind>("all");
  const [showAddModal, setShowAddModal] = createSignal(false);
  const [error, setError] = createSignal("");

  const [newKey, setNewKey] = createSignal("");
  const [newContent, setNewContent] = createSignal("");
  const [newKind, setNewKind] = createSignal<MemoryKind>("fact");
  const [newTags, setNewTags] = createSignal("");
  const [newMore, setNewMore] = createSignal<MemoryMore>({});
  const [soonOnly, setSoonOnly] = createSignal(false);
  const soon = (memory: AgentMemory) => endsSoon(memory, today());
  const against = createMemo(() => disagreeing(memories()));
  const act = async (memory: AgentMemory, what: MemoryAct) => {
    try {
      await window.sahkarmi.memory.act?.({
        id: memory.id,
        workspaceId: props.workspaceId,
        act: what,
      });
    } catch (err) {
      window.alert(t("memorySaveFailed", { error: errorText(err) }));
    }
    await loadMemories();
  };
  const [expanded, setExpanded] = createSignal<ReadonlySet<string>>(new Set());
  const toggleExpanded = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const countFor = (kind: "all" | MemoryKind) =>
    kind === "all" ? memories().length : memories().filter((m) => m.category === kind).length;
  const authorName = (botId: string | undefined) =>
    botId ? props.bots?.find((bot) => bot.id === botId)?.name : undefined;
  let opener: HTMLButtonElement | undefined;
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  let loadId = 0;

  /** This workspace's memories: the newest page, or the best matches for the search box. */
  const reading = createLoad(async () => {
    const id = ++loadId;
    if (!window.sahkarmi?.memory || !props.workspaceId) return;
    const result = await window.sahkarmi.memory.list({
      workspaceId: props.workspaceId,
      query: searchQuery().trim() || undefined,
      limit: shown(),
    });
    if (id !== loadId) return;
    setMemories(result.memories);
    setTotal(result.total);
  });
  const loadMemories = () => reading.run();

  createEffect(
    on(
      () => props.workspaceId,
      () => {
        setShown(PAGE);
        void loadMemories();
      },
      { defer: true },
    ),
  );

  const onSearch = (value: string) => {
    setSearchQuery(value);
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => void loadMemories(), 200);
  };

  onMount(() => {
    void loadMemories();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && showAddModal()) {
        event.preventDefault();
        closeDialog();
      }
    };
    window.addEventListener("keydown", onKey);
    onCleanup(() => {
      window.removeEventListener("keydown", onKey);
      if (searchTimer) clearTimeout(searchTimer);
    });
  });

  // The search runs in the memory database (word forms match); the kind filter is local.
  const filteredMemories = () =>
    memories()
      .filter((m) => selectedKind() === "all" || m.category === selectedKind())
      .filter((m) => !soonOnly() || soon(m))
      // What waits for the owner first, then what they pinned; the rest as it came.
      .sort((a, b) => rank(b) - rank(a));
  const rank = (m: AgentMemory) => (m.more?.waiting ? 2 : 0) + (m.more?.pinned ? 1 : 0);

  const openNew = () => {
    setEditingId(null);
    setNewKey("");
    setNewContent("");
    setNewKind("fact");
    setNewTags("");
    setNewMore({});
    setShowAddModal(true);
  };

  const openEdit = (memory: AgentMemory) => {
    setEditingId(memory.id);
    setNewKey(readableText(memory.key));
    setNewContent(readableText(memory.content));
    setNewKind(memory.category);
    const { party, validFrom, validUntil, source, reach, reachId, unsure } = memory.more ?? {};
    setNewMore(
      Object.fromEntries(
        Object.entries({ party, validFrom, validUntil, source, reach, reachId, unsure }).filter(
          ([, value]) => value !== undefined,
        ),
      ),
    );
    setNewTags(memory.tags.join(", "));
    setShowAddModal(true);
  };

  const closeDialog = () => {
    setShowAddModal(false);
    setEditingId(null);
    setError("");
    opener?.focus();
  };

  const handleSave = async (event: Event) => {
    event.preventDefault();
    if (!newKey().trim() || !newContent().trim()) {
      setError(t("memoryNeedBoth"));
      return;
    }
    if (!window.sahkarmi?.memory) return;
    try {
      await window.sahkarmi.memory.save({
        workspaceId: props.workspaceId,
        id: editingId() ?? undefined,
        key: newKey().trim(),
        content: newContent().trim(),
        category: newKind(),
        tags: newTags()
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        more: newMore(),
      });
    } catch (err) {
      setError(t("memorySaveFailed", { error: errorText(err) }));
      return;
    }
    setNewKey("");
    setNewContent("");
    setNewTags("");
    closeDialog();
    await loadMemories();
  };

  const handleDelete = async (memory: AgentMemory) => {
    if (!window.sahkarmi?.memory) return;
    if (!window.confirm(t("memoryDeleteConfirm", { name: readableText(memory.key) }))) return;
    try {
      await window.sahkarmi.memory.delete(memory.id, props.workspaceId);
    } catch (err) {
      window.alert(t("memoryDeleteFailed", { error: errorText(err) }));
    }
    await loadMemories();
  };

  return (
    <section class="center-view memory-view" aria-labelledby="memory-heading">
      <header class="center-view-header window-drag">
        <h1 id="memory-heading">{t("memoryTitle")}</h1>
        <span
          class="center-view-badge"
          data-count={searchQuery().trim() ? memories().length : total()}
        >
          {searchQuery().trim() ? memories().length : total()}
        </span>
        <div class="memory-header-actions no-drag">
          <input
            type="search"
            class="memory-search"
            placeholder={t("memorySearch")}
            aria-label={t("memorySearch")}
            value={searchQuery()}
            onInput={(event) => onSearch(event.currentTarget.value)}
          />
          <Show when={window.sahkarmi?.memory?.export && total() > 0}>
            <button
              type="button"
              class="memory-more"
              onClick={() =>
                void window.sahkarmi.memory.export?.(props.workspaceId).catch(pressFailed)
              }
            >
              {memoryWord("export")}
            </button>
          </Show>
          <button ref={opener} type="button" class="hub-new own-look" onClick={openNew}>
            <span aria-hidden="true">+</span> {t("memoryAdd")}
          </button>
        </div>
      </header>

      <div class="center-view-body">
        <p class="center-view-intro">{t("memorySubtitle")}</p>
        <p class="center-view-intro">{t("memoryScopeNote")}</p>
        <fieldset class="memory-filters">
          <legend class="sr-only">{t("memoryKind")}</legend>
          <For
            each={(["all", ...KINDS] as const).filter(
              (kind) => kind === "all" || ALWAYS.includes(kind) || countFor(kind) > 0,
            )}
          >
            {(kind) => (
              <button
                type="button"
                class="marketplace-filter"
                aria-pressed={selectedKind() === kind}
                onClick={() => setSelectedKind(kind)}
              >
                {kind === "all" ? t("memoryAll") : kindLabel(kind)}
                <span class="marketplace-filter-count">{countFor(kind)}</span>
              </button>
            )}
          </For>
          <Show when={soonOnly() || memories().some(soon)}>
            <button
              type="button"
              class="marketplace-filter"
              aria-pressed={soonOnly()}
              onClick={() => setSoonOnly((on) => !on)}
            >
              {memoryWord("soon")}
              <span class="marketplace-filter-count">{memories().filter(soon).length}</span>
            </button>
          </Show>
        </fieldset>

        <Show
          when={filteredMemories().length > 0}
          fallback={
            <Loaded load={reading}>
              <Show
                when={!searchQuery().trim() && memories().length === 0}
                fallback={
                  <p class="center-view-empty">
                    {searchQuery().trim() ? t("memoryNoMatch") : t("memoryEmpty")}
                  </p>
                }
              >
                <EmptyState
                  lead={t("emptyMemoryLead")}
                  promise={t("emptyMemoryPromise")}
                  body={t("memoryEmpty")}
                  action={
                    <button type="button" class="button-primary" onClick={openNew}>
                      {t("memoryAdd")}
                    </button>
                  }
                />
              </Show>
            </Loaded>
          }
        >
          <ul class="memory-grid">
            <For each={filteredMemories()}>
              {(memory) => {
                const long = () => memory.content.length > LONG_NOTE;
                const open = () => expanded().has(memory.id);
                return (
                  <li class={`memory-card memory-card-${memory.category}`}>
                    <span class="memory-row-icon" aria-hidden="true">
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M7 3h6l-1 5 3 3H5l3-3zM10 11v6" />
                      </svg>
                    </span>
                    <div class="memory-row-text">
                      <div class="memory-card-head">
                        <h2>{readableText(memory.key)}</h2>
                      </div>
                      <p
                        id={`memory-content-${memory.id}`}
                        class="memory-content"
                        classList={{ "memory-content-folded": long() && !open() }}
                      >
                        {readableText(memory.content)}
                      </p>
                      <Show when={long()}>
                        <button
                          type="button"
                          class="memory-more"
                          aria-expanded={open()}
                          aria-controls={`memory-content-${memory.id}`}
                          onClick={() => toggleExpanded(memory.id)}
                        >
                          {open() ? t("showLess") : t("showAll")}
                        </button>
                      </Show>
                      <MemoryExtras
                        memory={memory}
                        against={(against().get(memory.id) ?? []).map(
                          (id) => memories().find((one) => one.id === id)?.key ?? "",
                        )}
                        coworker={
                          memory.more?.reach === "coworker"
                            ? authorName(memory.more.reachId)
                            : undefined
                        }
                        onAct={(what) => void act(memory, what)}
                      />
                      <div class="memory-card-foot">
                        <span class={`memory-kind memory-kind-${memory.category}`}>
                          {kindLabel(memory.category)}
                        </span>
                        <time class="memory-updated" dateTime={memory.updatedAt}>
                          {formatUpdated(memory.updatedAt)}
                        </time>
                        <Show when={authorName(memory.authorBotId)}>
                          {(name) => (
                            <span class="memory-updated">
                              {t("memoryByCoworker", { name: name() })}
                            </span>
                          )}
                        </Show>
                        <Show when={memory.tags.length > 0}>
                          <span class="memory-tags">
                            <For each={memory.tags}>
                              {(tag) => <span>#{readableText(tag)}</span>}
                            </For>
                          </span>
                        </Show>
                      </div>
                    </div>
                    <div class="memory-row-actions">
                      <Show when={window.sahkarmi?.memory?.act}>
                        <button
                          type="button"
                          class="memory-more own-look"
                          onClick={() =>
                            void act(memory, { do: memory.more?.pinned ? "unpin" : "pin" })
                          }
                        >
                          {memoryWord(memory.more?.pinned ? "unpin" : "pin")}
                        </button>
                        <button
                          type="button"
                          class="memory-more own-look"
                          onClick={() => void act(memory, { do: memory.more?.off ? "on" : "off" })}
                        >
                          {memoryWord(memory.more?.off ? "on" : "off")}
                        </button>
                      </Show>
                      <button
                        type="button"
                        class="memory-more memory-edit own-look"
                        onClick={() => openEdit(memory)}
                      >
                        {t("memoryEdit")}
                      </button>
                      <button
                        type="button"
                        class="memory-delete own-look"
                        title={t("memoryDelete")}
                        aria-label={`${t("memoryDelete")}: ${readableText(memory.key)}`}
                        onClick={() => void handleDelete(memory)}
                      >
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10" />
                        </svg>
                      </button>
                    </div>
                  </li>
                );
              }}
            </For>
          </ul>
          <Show when={!searchQuery().trim() && total() > memories().length}>
            <p class="center-view-intro">
              {t("memoryShowing", { shown: String(memories().length), total: String(total()) })}{" "}
              <button
                type="button"
                class="memory-more"
                onClick={() => {
                  setShown((count) => count + PAGE);
                  void loadMemories();
                }}
              >
                {t("memoryLoadMore")}
              </button>
            </p>
          </Show>
        </Show>
      </div>

      <Show when={showAddModal()}>
        <Dialog
          inPlace
          class="memory-dialog"
          backdropClass="marketplace-detail-backdrop"
          titleId="memory-dialog-title"
          title={editingId() ? t("memoryEditTitle") : t("memoryNewTitle")}
          onClose={closeDialog}
          onSubmit={(event) => void handleSave(event)}
          foot={
            <>
              <button type="button" class="dlg-btn" onClick={closeDialog}>
                {t("cancel")}
              </button>
              <button type="submit" class="dlg-main">
                {t("memorySave")}
              </button>
            </>
          }
        >
          <label class="memory-field">
            <span>{t("memoryName")}</span>
            <input
              value={newKey()}
              placeholder={t("memoryNamePlaceholder")}
              onInput={(event) => setNewKey(event.currentTarget.value)}
            />
          </label>
          <label class="memory-field">
            <span>{t("memoryKind")}</span>
            <select
              value={newKind()}
              onChange={(event) => setNewKind(event.currentTarget.value as MemoryKind)}
            >
              <For each={KINDS}>{(kind) => <option value={kind}>{kindLabel(kind)}</option>}</For>
            </select>
          </label>
          <label class="memory-field">
            <span>{t("memoryDetails")}</span>
            <textarea
              rows={4}
              value={newContent()}
              placeholder={t("memoryDetailsPlaceholder")}
              onInput={(event) => setNewContent(event.currentTarget.value)}
            />
          </label>
          <label class="memory-field">
            <span>{t("memoryTags")}</span>
            <input
              value={newTags()}
              placeholder={t("memoryTagsPlaceholder")}
              onInput={(event) => setNewTags(event.currentTarget.value)}
            />
          </label>
          <MemoryFields more={newMore()} bots={props.bots ?? []} onChange={setNewMore} />
          <Show when={error()}>
            <p class="approval-error" role="alert">
              {error()}
            </p>
          </Show>
        </Dialog>
      </Show>
    </section>
  );
}
