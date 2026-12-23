import { createEffect, createSignal, For, type JSX, Match, on, Show, Switch } from "solid-js";
import { Dynamic } from "solid-js/web";
import { isDashboardFile } from "../../../shared/dashboard";
import type { AttachmentSummary } from "../../../shared/ipc";
import type { PreviewDocument } from "../../../shared/preview";
import { t } from "../i18n";
import { language } from "../preferences";
import { formatFileSize, revealLabel } from "./conversation/attachments";
import { RichMarkdown } from "./RichMarkdown";
import { MenuItem, MenuSurface } from "./ui/Menu";
import "./preview-pane.css";

/**
 * The Preview tab of the chat's right pane (owner, 18 Dec): what a coworker made, shown beside
 * the chat. Web pages run in a sandboxed frame with their own opaque origin and a strict policy
 * (no network, no top navigation, no pop-ups, no downloads, no forms); Excel, Word and
 * PowerPoint are read in the main process into plain tables, text and slides.
 */
/** The file's own type, from its name: "HTML", "XLSX". */
function typeOf(name: string): string {
  return name.match(/\.([a-z0-9]+)$/i)?.[1]?.toUpperCase() ?? "FILE";
}

/** A long name keeps its start and its ending (the type): "Quarterly sa…les.xlsx". */
function middleName(name: string, max = 34): string {
  if (name.length <= max) return name;
  const keep = max - 1;
  const tail = Math.min(12, Math.floor(keep / 2));
  return `${name.slice(0, keep - tail)}…${name.slice(-tail)}`;
}

/** Bold and code inside a Markdown line (the file's own words, never HTML). */
function inlineMarkdown(line: string): JSX.Element {
  const parts: JSX.Element[] = [];
  let cursor = 0;
  for (const match of line.matchAll(/\*\*([^*]+)\*\*|`([^`]+)`/g)) {
    const index = match.index ?? 0;
    if (index > cursor) parts.push(line.slice(cursor, index));
    parts.push(match[1] !== undefined ? <strong>{match[1]}</strong> : <code>{match[2]}</code>);
    cursor = index + match[0].length;
  }
  if (cursor < line.length) parts.push(line.slice(cursor));
  return <>{parts}</>;
}

export default function PreviewPane(props: {
  /** The file on show, or null for the list. */
  file: AttachmentSummary | null;
  /** Viewable files in this chat, newest first. */
  files: AttachmentSummary[];
  /** A newer file with the same name arrived ("Updated"). */
  newer: AttachmentSummary | null;
  coworker: string;
  /** A link pressed inside the page, waiting for the owner's choice. */
  askedLink: string | null;
  onSelect: (file: AttachmentSummary) => void;
  onAction: (file: AttachmentSummary, action: "open" | "reveal") => void;
  onOpenLink: (url: string) => void;
  onDismissLink: () => void;
  /** Offers to update a dashboard by itself (a schedule the person confirms). */
  onKeepUpdated?: (file: AttachmentSummary) => void;
  onClose: () => void;
}) {
  const [doc, setDoc] = createSignal<PreviewDocument | null>(null);
  const [error, setError] = createSignal<string | null>(null);
  const [frameKey, setFrameKey] = createSignal(0);
  const [sheet, setSheet] = createSignal(0);
  const [zoom, setZoom] = createSignal(1);
  const [moreOpen, setMoreOpen] = createSignal(false);
  let moreButton: HTMLButtonElement | undefined;
  const [frameLoaded, setFrameLoaded] = createSignal(false);
  async function load(file: AttachmentSummary | null) {
    setDoc(null);
    setError(null);
    setSheet(0);
    setZoom(1);
    setMoreOpen(false);
    setFrameLoaded(false);
    if (!file) return;
    try {
      setDoc(await window.sahkarmi.agent.previewDocument(file.id));
    } catch {
      setError(t("previewFailed"));
    }
  }
  createEffect(
    on(
      () => props.file?.id,
      () => void load(props.file),
    ),
  );
  const reload = () => {
    setFrameLoaded(false);
    setFrameKey((value) => value + 1);
    void load(props.file);
  };

  return (
    <section class="preview-pane" aria-label={t("previewTab")}>
      <Show
        when={props.file}
        fallback={
          <div class="preview-list">
            <Show
              when={props.files.length > 0}
              fallback={<p class="settings-meta">{t("previewNone")}</p>}
            >
              <ul>
                <For each={props.files}>
                  {(file) => (
                    <li>
                      <button
                        type="button"
                        class="preview-list-item own-look"
                        onClick={() => props.onSelect(file)}
                      >
                        <strong>{file.name}</strong>
                        <small>{formatFileSize(file.size)}</small>
                      </button>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          </div>
        }
      >
        {(file) => (
          <>
            {/* One header: the name once (the picker when there are several files), a small
                type line, and icon buttons that never cover it. */}
            <header class="preview-head">
              <span class="preview-head-copy">
                <Show
                  when={props.files.length > 1}
                  fallback={
                    <strong class="preview-title" title={file().name}>
                      {middleName(file().name)}
                    </strong>
                  }
                >
                  <select
                    class="preview-title preview-title-select"
                    title={file().name}
                    aria-label={t("previewFiles")}
                    value={file().id}
                    onChange={(event) => {
                      const next = props.files.find(
                        (candidate) => candidate.id === event.currentTarget.value,
                      );
                      if (next) props.onSelect(next);
                    }}
                  >
                    <For each={props.files}>
                      {(candidate) => (
                        <option value={candidate.id}>{middleName(candidate.name)}</option>
                      )}
                    </For>
                  </select>
                </Show>
                <small>
                  {typeOf(file().name)} · {formatFileSize(file().size)} · {props.coworker}
                </small>
              </span>
              <button
                type="button"
                class="preview-icon own-look"
                onClick={reload}
                aria-label={t("previewReload")}
                title={t("previewReload")}
              >
                ↻
              </button>
              <div class="preview-more">
                <button
                  ref={moreButton}
                  type="button"
                  class="preview-icon own-look"
                  aria-haspopup="menu"
                  aria-expanded={moreOpen()}
                  aria-label={t("previewMore")}
                  title={t("previewMore")}
                  onClick={() => setMoreOpen((open) => !open)}
                >
                  ⋯
                </button>
                <Show when={moreOpen()}>
                  <MenuSurface
                    class="preview-more-menu"
                    anchor={() => moreButton}
                    keep={() => moreButton}
                    onClose={() => setMoreOpen(false)}
                  >
                    <Show
                      when={isDashboardFile(file().name)}
                      fallback={
                        <MenuItem
                          label={t("attachmentOpen")}
                          onSelect={() => {
                            setMoreOpen(false);
                            props.onAction(file(), "open");
                          }}
                        />
                      }
                    >
                      <MenuItem
                        label={t("dashboardPdf")}
                        onSelect={() => {
                          setMoreOpen(false);
                          void window.sahkarmi.agent
                            .dashboardPdf?.(file().id, language())
                            .catch(() => setError(t("previewFailed")));
                        }}
                      />
                      <Show when={props.onKeepUpdated}>
                        <MenuItem
                          label={t("dashboardKeep")}
                          onSelect={() => {
                            setMoreOpen(false);
                            props.onKeepUpdated?.(file());
                          }}
                        />
                      </Show>
                    </Show>
                    <MenuItem
                      label={revealLabel()}
                      onSelect={() => {
                        setMoreOpen(false);
                        props.onAction(file(), "reveal");
                      }}
                    />
                  </MenuSurface>
                </Show>
              </div>
              <button
                type="button"
                class="preview-icon own-look"
                onClick={props.onClose}
                aria-label={t("previewClose")}
                title={t("previewClose")}
              >
                ×
              </button>
            </header>
            <Show when={props.newer}>
              {(newer) => (
                <p class="preview-note" role="status">
                  {t("previewUpdated")}
                  <button
                    type="button"
                    class="preview-link own-look"
                    onClick={() => props.onSelect(newer())}
                  >
                    {t("previewReload")}
                  </button>
                </p>
              )}
            </Show>
            <Show when={props.askedLink}>
              {(url) => (
                <p class="preview-note" role="alert">
                  <span>{t("previewLinkAsk", { url: url() })}</span>
                  <button
                    type="button"
                    class="preview-link own-look"
                    onClick={() => props.onOpenLink(url())}
                  >
                    {t("previewLinkOpen")}
                  </button>
                  <button type="button" class="preview-link own-look" onClick={props.onDismissLink}>
                    {t("previewLinkNo")}
                  </button>
                </p>
              )}
            </Show>
            <div class="preview-body">
              <Show when={!error()} fallback={<p class="settings-meta">{error()}</p>}>
                <Show when={doc()} fallback={<p class="settings-meta">{t("previewLoading")}</p>}>
                  {(shown) => (
                    <Switch>
                      <Match when={shown().kind === "html" && shown()}>
                        {(page) => (
                          <Show when={frameKey() >= 0} keyed>
                            {/* Opaque origin: no allow-same-origin, no top navigation, pop-ups, downloads or forms. */}
                            <div class="preview-frame-wrap">
                              <Show when={!frameLoaded()}>
                                <p class="preview-frame-loading">{t("previewLoading")}</p>
                              </Show>
                              <iframe
                                class="preview-frame"
                                title={file().name}
                                sandbox={isDashboardFile(file().name) ? "" : "allow-scripts"}
                                referrerPolicy="no-referrer"
                                src={`${(page() as { url: string }).url}${isDashboardFile(file().name) ? `?lang=${language()}` : ""}`}
                                onLoad={() => setFrameLoaded(true)}
                              />
                            </div>
                          </Show>
                        )}
                      </Match>
                      <Match when={shown().kind === "image" && shown()}>
                        {(image) => (
                          <div class="preview-image">
                            <div class="preview-zoom">
                              <button
                                type="button"
                                class="preview-icon own-look"
                                aria-label={t("previewZoomOut")}
                                onClick={() => setZoom((value) => Math.max(0.25, value / 1.25))}
                              >
                                −
                              </button>
                              <span>{Math.round(zoom() * 100)}%</span>
                              <button
                                type="button"
                                class="preview-icon own-look"
                                aria-label={t("previewZoomIn")}
                                onClick={() => setZoom((value) => Math.min(8, value * 1.25))}
                              >
                                +
                              </button>
                            </div>
                            <img
                              src={(image() as { url: string }).url}
                              alt={file().name}
                              style={{ transform: `scale(${zoom()})` }}
                            />
                          </div>
                        )}
                      </Match>
                      <Match when={shown().kind === "pdf" && shown()}>
                        {(pdf) => (
                          <iframe
                            class="preview-frame"
                            title={file().name}
                            src={(pdf() as { url: string }).url}
                          />
                        )}
                      </Match>
                      <Match when={shown().kind === "text" && shown()}>
                        {(text) => (
                          <>
                            <pre class="preview-text">{(text() as { text: string }).text}</pre>
                            <Show when={(text() as { truncated: boolean }).truncated}>
                              <p class="preview-note">{t("previewCut")}</p>
                            </Show>
                          </>
                        )}
                      </Match>
                      <Match when={shown().kind === "markdown" && shown()}>
                        {(text) => (
                          <div class="preview-markdown message-rich">
                            <RichMarkdown
                              body={(text() as { text: string }).text}
                              inline={inlineMarkdown}
                            />
                          </div>
                        )}
                      </Match>
                      <Match when={shown().kind === "table" && shown()}>
                        {(table) => {
                          const sheets = () =>
                            (table() as Extract<PreviewDocument, { kind: "table" }>).sheets;
                          const current = () => sheets()[sheet()];
                          return (
                            <>
                              <Show when={sheets().length > 1}>
                                <div
                                  class="preview-sheets"
                                  role="tablist"
                                  aria-label={t("previewSheets")}
                                >
                                  <For each={sheets()}>
                                    {(entry, index) => (
                                      <button
                                        type="button"
                                        role="tab"
                                        class="preview-sheet own-look"
                                        aria-selected={sheet() === index()}
                                        onClick={() => setSheet(index())}
                                      >
                                        {entry.name}
                                      </button>
                                    )}
                                  </For>
                                </div>
                              </Show>
                              <div class="preview-table-wrap">
                                <table class="preview-table">
                                  <thead>
                                    <tr>
                                      <For each={current()?.rows[0] ?? []}>
                                        {(cell) => <th scope="col">{cell}</th>}
                                      </For>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    <For each={current()?.rows.slice(1) ?? []}>
                                      {(row) => (
                                        <tr>
                                          <For each={row}>{(cell) => <td>{cell}</td>}</For>
                                        </tr>
                                      )}
                                    </For>
                                  </tbody>
                                </table>
                              </div>
                              <Show when={current()?.truncated}>
                                <p class="preview-note">{t("previewCut")}</p>
                              </Show>
                            </>
                          );
                        }}
                      </Match>
                      <Match when={shown().kind === "document" && shown()}>
                        {(document) => (
                          <article class="preview-document">
                            <p class="preview-note">{t("previewSimplified")}</p>
                            <For
                              each={
                                (document() as Extract<PreviewDocument, { kind: "document" }>)
                                  .blocks
                              }
                            >
                              {(block) => (
                                <Switch>
                                  <Match when={block.type === "heading" && block}>
                                    {(heading) => {
                                      const level = () =>
                                        Math.min(
                                          4,
                                          Math.max(2, (heading() as { level: number }).level + 1),
                                        );
                                      return (
                                        <Dynamic
                                          component={`h${level()}`}
                                          class={`preview-heading preview-heading-${level()}`}
                                        >
                                          {(heading() as { text: string }).text}
                                        </Dynamic>
                                      );
                                    }}
                                  </Match>
                                  <Match when={block.type === "paragraph" && block}>
                                    {(paragraph) => <p>{(paragraph() as { text: string }).text}</p>}
                                  </Match>
                                  <Match when={block.type === "item" && block}>
                                    {(item) => (
                                      <p
                                        class="preview-item"
                                        style={{
                                          "margin-inline-start": `${(item() as { depth: number }).depth * 20 + 18}px`,
                                        }}
                                      >
                                        {(item() as { text: string }).text}
                                      </p>
                                    )}
                                  </Match>
                                  <Match when={block.type === "table" && block}>
                                    {(table) => (
                                      <div class="preview-table-wrap">
                                        <table class="preview-table">
                                          <tbody>
                                            <For each={(table() as { rows: string[][] }).rows}>
                                              {(row) => (
                                                <tr>
                                                  <For each={row}>{(cell) => <td>{cell}</td>}</For>
                                                </tr>
                                              )}
                                            </For>
                                          </tbody>
                                        </table>
                                      </div>
                                    )}
                                  </Match>
                                  <Match when={block.type === "image" && block}>
                                    {(image) => (
                                      <img
                                        class="preview-doc-image"
                                        src={(image() as { src: string }).src}
                                        alt=""
                                      />
                                    )}
                                  </Match>
                                </Switch>
                              )}
                            </For>
                          </article>
                        )}
                      </Match>
                      <Match when={shown().kind === "slides" && shown()}>
                        {(deck) => (
                          <div class="preview-slides">
                            {(() => {
                              const slides = deck() as Extract<PreviewDocument, { kind: "slides" }>;
                              const drawn = slides.slides.some((slide) => slide.boxes?.length);
                              const widthPt = slides.widthPt ?? 960;
                              return (
                                <>
                                  <p class="preview-note">
                                    {t(drawn ? "previewSlideDrawn" : "previewSlideText")}
                                  </p>
                                  <For each={slides.slides}>
                                    {(slide, index) => (
                                      <Show
                                        when={slide.boxes?.length}
                                        fallback={
                                          <section class="preview-slide">
                                            <small>
                                              {t("previewSlideNumber", {
                                                number: String(index() + 1),
                                              })}
                                            </small>
                                            <strong>{slide.title || " "}</strong>
                                            <For each={slide.lines}>{(line) => <p>{line}</p>}</For>
                                          </section>
                                        }
                                      >
                                        <figure class="preview-slide-drawn">
                                          <div
                                            class="preview-slide-card"
                                            role="img"
                                            aria-label={[slide.title, ...slide.lines].join(". ")}
                                            style={{
                                              "aspect-ratio": String(slides.ratio ?? 16 / 9),
                                              background: slide.background ?? "#ffffff",
                                            }}
                                          >
                                            <For each={slide.boxes}>
                                              {(box) => (
                                                <div
                                                  class="preview-slide-box"
                                                  classList={{ "preview-slide-title": box.title }}
                                                  style={{
                                                    left: `${box.x * 100}%`,
                                                    top: `${box.y * 100}%`,
                                                    width: `${box.w * 100}%`,
                                                    height: `${box.h * 100}%`,
                                                    background: box.fill,
                                                    color: box.color,
                                                    "text-align": box.align,
                                                    "font-weight":
                                                      box.bold || box.title ? 700 : undefined,
                                                    "font-size": `${((box.size ?? (box.title ? 36 : 18)) / widthPt) * 100}cqw`,
                                                  }}
                                                >
                                                  <Show
                                                    when={box.image}
                                                    fallback={
                                                      <For each={box.text}>
                                                        {(line) => <p>{line}</p>}
                                                      </For>
                                                    }
                                                  >
                                                    <img src={box.image} alt="" />
                                                  </Show>
                                                </div>
                                              )}
                                            </For>
                                          </div>
                                          <figcaption>
                                            {t("previewSlideNumber", {
                                              number: String(index() + 1),
                                            })}
                                          </figcaption>
                                        </figure>
                                      </Show>
                                    )}
                                  </For>
                                </>
                              );
                            })()}
                          </div>
                        )}
                      </Match>
                      <Match when={shown().kind === "other"}>
                        <div class="preview-other">
                          <strong>{file().name}</strong>
                          <p class="settings-meta">{t("previewOther")}</p>
                          <div class="preview-other-actions">
                            <button
                              type="button"
                              class="preview-action own-look"
                              onClick={() => props.onAction(file(), "open")}
                            >
                              {t("attachmentOpen")}
                            </button>
                            <button
                              type="button"
                              class="preview-action own-look"
                              onClick={() => props.onAction(file(), "reveal")}
                            >
                              {revealLabel()}
                            </button>
                          </div>
                        </div>
                      </Match>
                    </Switch>
                  )}
                </Show>
              </Show>
            </div>
          </>
        )}
      </Show>
    </section>
  );
}
