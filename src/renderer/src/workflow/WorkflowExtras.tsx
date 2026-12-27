import { createResource, createSignal, For, type JSX, Show } from "solid-js";
import {
  canRetry,
  cleanWorkflowGraph,
  cleanWorkflowStart,
  upstreamOf,
  WORKFLOW_MAX_RETRIES,
  WORKFLOW_TITLE_LIMIT,
  type WorkflowEdge,
  type WorkflowNode,
  type WorkflowStart,
  type WorkflowVersion,
} from "../../../shared/workflow-graph";
import { copyText } from "../clipboard";
import { Dialog } from "../components/ui/Dialog";
import type { BotProfile } from "../data";
import { type MessageKey, t, tCount } from "../i18n";
import { learnWord } from "../learn-words";
import { speechLocale } from "../preferences";
import { pressFailed } from "../press-failed";
import { BOX_KINDS } from "./canvas-model";

const api = () => window.sahkarmi.workflows;

/** The text box of the chosen box: tokens go in where the cursor is. */
export const BOX_TEXT_ID = "wf-box-text";
/** F2 puts the cursor here. */
export const BOX_TITLE_ID = "wf-box-title";

/** A box's name as people see it: its own name, its coworker, or its kind. */
export function boxLabel(node: WorkflowNode, bots: BotProfile[]): string {
  const own = node.title?.trim();
  if (own) return own;
  if (node.type === "coworker") {
    const bot = bots.find((candidate) => candidate.id === node.botId);
    if (bot) return bot.name;
  }
  return t(BOX_KINDS[node.type].name as MessageKey);
}

const usesText = (type: WorkflowNode["type"]) =>
  type === "coworker" ||
  type === "if" ||
  type === "ask" ||
  type === "phone" ||
  type === "email" ||
  type === "end";

/** Puts a token where the cursor is in the box's text, as if it was typed. */
function insertToken(token: string, onText: (text: string) => void) {
  const field = document.getElementById(BOX_TEXT_ID) as HTMLTextAreaElement | null;
  if (!field) return;
  const from = field.selectionStart ?? field.value.length;
  const to = field.selectionEnd ?? from;
  const next = `${field.value.slice(0, from)}${token}${field.value.slice(to)}`;
  field.value = next;
  field.focus();
  field.setSelectionRange(from + token.length, from + token.length);
  onText(next);
}

/** "Use an earlier result": chips that click or drag into the text. */
function TokenChips(props: {
  node: WorkflowNode;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  bots: BotProfile[];
  onText: (text: string) => void;
}): JSX.Element {
  const earlier = () => {
    const ids = upstreamOf(props.node.id, props.edges);
    return props.nodes.filter(
      (node) => ids.has(node.id) && node.type !== "start" && node.type !== "note",
    );
  };
  const chips = () => [
    { token: "{{input}}", label: t("wfTokenInput") },
    { token: "{{start}}", label: t("wfTokenStart") },
    ...(props.node.each ? [{ token: "{{row}}", label: learnWord("row") }] : []),
    ...earlier().map((node) => ({
      token: `{{box:${node.id}}}`,
      label: boxLabel(node, props.bots),
    })),
  ];
  return (
    <div class="wf-tokens">
      <span class="wf-muted">{t("wfTokensLabel")}</span>
      <div class="wf-token-list">
        <For each={chips()}>
          {(chip) => (
            <button
              type="button"
              class="wf-token"
              draggable={true}
              title={chip.token}
              onDragStart={(event) => event.dataTransfer?.setData("text/plain", chip.token)}
              onClick={() => insertToken(chip.token, props.onText)}
            >
              {chip.label}
            </button>
          )}
        </For>
      </div>
    </div>
  );
}

/**
 * The parts every box shares: its own name, on/off, the Send email fields, earlier results,
 * what to do when it fails, a kept sample result and the test buttons.
 */
export function BoxExtras(props: {
  node: WorkflowNode;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  start: WorkflowStart;
  bots: BotProfile[];
  disabled: boolean;
  /** The box's step in the run shown, to keep its result as a sample. */
  lastStep: { runId: string; index: number } | null;
  onChange: (patch: Partial<WorkflowNode>) => void;
  onTest: (mode: "box" | "until") => void;
}): JSX.Element {
  const [pinError, setPinError] = createSignal(false);
  const node = () => props.node;
  const keepSample = async () => {
    const step = props.lastStep;
    if (!step) return;
    const io = await api()
      .stepIO({ runId: step.runId, step: step.index })
      .catch(() => null);
    if (io?.output == null) {
      setPinError(true);
      return;
    }
    setPinError(false);
    props.onChange({ pinned: io.output });
  };
  return (
    <fieldset class="wf-fields wf-extras" disabled={props.disabled}>
      <legend class="sr-only">{t("wfMoreSettings")}</legend>
      <Show when={node().type !== "start" && node().type !== "note"}>
        <label>
          <span>{t("wfBoxName")}</span>
          <input
            id={BOX_TITLE_ID}
            maxLength={WORKFLOW_TITLE_LIMIT}
            value={node().title ?? ""}
            placeholder={boxLabel({ ...node(), title: undefined }, props.bots)}
            onChange={(event) =>
              props.onChange({ title: event.currentTarget.value.trim() || undefined })
            }
          />
        </label>
        <label class="wf-check">
          <input
            type="checkbox"
            checked={!!node().disabled}
            onChange={(event) =>
              props.onChange({ disabled: event.currentTarget.checked || undefined })
            }
          />
          {t("wfBoxOff")}
        </label>
      </Show>

      <Show when={node().type === "start"}>
        <label>
          <span>{t("wfStartSample")}</span>
          <textarea
            rows={4}
            value={node().pinned ?? ""}
            placeholder={t("wfStartSampleHint")}
            onChange={(event) =>
              props.onChange({
                pinned: event.currentTarget.value.trim() ? event.currentTarget.value : undefined,
              })
            }
          />
        </label>
      </Show>

      <Show when={node().type === "email"}>
        <label>
          <span>{t("wfEmailToLabel")}</span>
          <input
            type="text"
            value={node().to ?? ""}
            placeholder={props.start.mode === "email" ? t("wfEmailSender") : "name@example.com"}
            onChange={(event) => props.onChange({ to: event.currentTarget.value.trim() })}
          />
        </label>
        <label>
          <span>{t("wfEmailSubjectLabel")}</span>
          <input
            type="text"
            value={node().subject ?? ""}
            placeholder={props.start.mode === "email" ? t("wfEmailReSubject") : ""}
            onChange={(event) => props.onChange({ subject: event.currentTarget.value })}
          />
        </label>
        <p class="wf-muted">{t("wfEmailAlwaysAsks")}</p>
      </Show>

      <Show when={usesText(node().type)}>
        <TokenChips
          node={node()}
          nodes={props.nodes}
          edges={props.edges}
          bots={props.bots}
          onText={(text) => props.onChange({ text })}
        />
      </Show>

      <Show when={canRetry(node().type)}>
        <details class="wf-more">
          <summary>{t("wfWhenFails")}</summary>
          <label>
            <span>{t("wfRetries")}</span>
            <select
              value={String(node().retries ?? 0)}
              onChange={(event) => {
                const retries = Number(event.currentTarget.value);
                props.onChange({ retries: retries > 0 ? retries : undefined });
              }}
            >
              <For each={Array.from({ length: WORKFLOW_MAX_RETRIES + 1 }, (_, index) => index)}>
                {(count) => (
                  <option value={String(count)}>
                    {count === 0 ? t("wfRetryNone") : tCount("wfRetryTimes", count)}
                  </option>
                )}
              </For>
            </select>
          </label>
          <Show when={(node().retries ?? 0) > 0}>
            <label>
              <span>{t("wfRetryWait")}</span>
              <select
                value={String(node().retryWait ?? 30)}
                onChange={(event) =>
                  props.onChange({ retryWait: Number(event.currentTarget.value) })
                }
              >
                <For each={[5, 30, 60, 300]}>
                  {(seconds) => (
                    <option value={String(seconds)}>
                      {seconds < 60
                        ? t("wfSeconds", { count: String(seconds) })
                        : t("wfMinutesCount", { count: String(seconds / 60) })}
                    </option>
                  )}
                </For>
              </select>
            </label>
          </Show>
          <label>
            <span>{t("wfAfterFail")}</span>
            <select
              value={node().onError ?? "stop"}
              onChange={(event) =>
                props.onChange({
                  onError: event.currentTarget.value === "go-on" ? "go-on" : undefined,
                })
              }
            >
              <option value="stop">{t("wfFailStop")}</option>
              <option value="go-on">{t("wfFailGoOn")}</option>
            </select>
          </label>
        </details>
      </Show>

      <Show when={node().type === "coworker" || node().type === "if"}>
        <details class="wf-more" open={node().pinned !== undefined}>
          <summary>{t("wfSample")}</summary>
          <p class="wf-muted">{t("wfSampleHint")}</p>
          <Show
            when={node().pinned !== undefined}
            fallback={
              <>
                <button
                  type="button"
                  class="link-button"
                  disabled={!props.lastStep}
                  onClick={() => void keepSample()}
                >
                  {t("wfKeepSample")}
                </button>
                <Show when={pinError()}>
                  <p class="wf-muted">{t("wfReplyGone")}</p>
                </Show>
              </>
            }
          >
            <textarea
              rows={4}
              value={node().pinned ?? ""}
              aria-label={t("wfSample")}
              onChange={(event) => props.onChange({ pinned: event.currentTarget.value })}
            />
            <button
              type="button"
              class="link-button"
              onClick={() => props.onChange({ pinned: undefined })}
            >
              {t("wfRemoveSample")}
            </button>
          </Show>
        </details>
      </Show>

      <Show when={node().type !== "note" && node().type !== "start"}>
        <div class="wf-test-row">
          {/* One main action: test this box; running the flow up to here is the second. */}
          <button type="button" class="button-primary" onClick={() => props.onTest("box")}>
            {t("wfTestBox")}
          </button>
          <button type="button" class="link-button" onClick={() => props.onTest("until")}>
            {t("wfTestUntil")}
          </button>
        </div>
        <small class="wf-muted">{t("wfTestHint")}</small>
      </Show>
    </fieldset>
  );
}

/** What a box received and what it gave, for one run. */
export function StepIO(props: { runId: string; index: number }): JSX.Element {
  const [io] = createResource(
    () => ({ runId: props.runId, step: props.index }),
    (input) => api().stepIO(input),
  );
  return (
    <div class="wf-io">
      <details open>
        <summary>{t("wfInput")}</summary>
        <pre class="wf-reply">{io()?.input ?? t("wfNothing")}</pre>
      </details>
      <details open>
        <summary>{t("wfOutput")}</summary>
        <pre class="wf-reply">{io()?.output ?? t("wfNothing")}</pre>
      </details>
    </div>
  );
}

/** The extra start settings: the webhook address, the phone command, mail and routine filters. */
export function StartExtras(props: {
  start: WorkflowStart;
  workflowId?: string;
  name: string;
  enabled: boolean;
  dirty: boolean;
  onStart: (start: WorkflowStart) => void;
}): JSX.Element {
  const [copied, setCopied] = createSignal(false);
  const [hook] = createResource(
    () =>
      props.start.mode === "webhook" && props.workflowId && !props.dirty
        ? { id: props.workflowId, on: props.enabled }
        : null,
    (key) => api().webhook(key.id),
  );
  const [routines] = createResource(
    () => (props.start.mode === "routine" ? true : null),
    async () => (await window.sahkarmi.routines.list()).routines,
  );
  return (
    <>
      <Show when={props.start.mode === "webhook"}>
        <Show when={hook()?.url} fallback={<p class="wf-muted">{t("wfWebhookSaveFirst")}</p>}>
          {(url) => (
            <div class="wf-copy-line">
              <input readOnly value={url()} aria-label={t("wfWebhookAddress")} />
              <button
                type="button"
                onClick={() => {
                  void copyText(url())
                    .then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    })
                    .catch(pressFailed);
                }}
              >
                {copied() ? t("wfCopied") : t("wfCopy")}
              </button>
            </div>
          )}
        </Show>
        <small class="wf-muted">{t("wfWebhookHint")}</small>
      </Show>
      <Show when={props.start.mode === "telegram"}>
        <p class="wf-muted">{t("wfTelegramHint", { name: props.name })}</p>
      </Show>
      <Show when={props.start.mode === "email" ? props.start : null}>
        {(mail) => (
          <>
            <label>
              <span>{t("wfEmailFromFilter")}</span>
              <input
                type="text"
                value={mail().from ?? ""}
                onChange={(event) =>
                  props.onStart({
                    mode: "email",
                    ...(event.currentTarget.value.trim()
                      ? { from: event.currentTarget.value.trim() }
                      : {}),
                    ...(mail().subject ? { subject: mail().subject } : {}),
                  })
                }
              />
            </label>
            <label>
              <span>{t("wfEmailSubjectFilter")}</span>
              <input
                type="text"
                value={mail().subject ?? ""}
                onChange={(event) =>
                  props.onStart({
                    mode: "email",
                    ...(mail().from ? { from: mail().from } : {}),
                    ...(event.currentTarget.value.trim()
                      ? { subject: event.currentTarget.value.trim() }
                      : {}),
                  })
                }
              />
            </label>
            <small class="wf-muted">{t("wfEmailStartHint")}</small>
          </>
        )}
      </Show>
      <Show when={props.start.mode === "routine" ? props.start : null}>
        {(chosen) => (
          <label>
            <span>{t("wfRoutinePick")}</span>
            <select
              value={chosen().routineId}
              onChange={(event) =>
                props.onStart({ mode: "routine", routineId: event.currentTarget.value })
              }
            >
              <option value="">{t("wfChoose")}</option>
              <For each={routines() ?? []}>
                {(routine) => <option value={routine.id}>{routine.name}</option>}
              </For>
            </select>
          </label>
        )}
      </Show>
    </>
  );
}

/** Earlier saved versions, newest first, each one a click from coming back. */
export function VersionsSection(props: {
  workflowId?: string;
  disabled: boolean;
  onRestore: (version: WorkflowVersion) => void;
}): JSX.Element {
  const [shown, setShown] = createSignal(false);
  const [versions] = createResource(
    () => (shown() && props.workflowId ? props.workflowId : null),
    (id) => api().versions(id),
  );
  return (
    <Show when={props.workflowId}>
      <section aria-labelledby="wf-versions-heading">
        <h3 id="wf-versions-heading" class="wf-panel-heading">
          {t("wfVersions")}
        </h3>
        <Show
          when={shown()}
          fallback={
            <button type="button" class="link-button" onClick={() => setShown(true)}>
              {t("wfShowVersions")}
            </button>
          }
        >
          <Show
            when={(versions() ?? []).length > 0}
            fallback={<p class="wf-muted">{t("wfNoVersions")}</p>}
          >
            <ul class="wf-runs">
              <For each={versions()}>
                {(version) => (
                  <li class="wf-version-row">
                    <span>
                      {version.name}
                      <small> · {new Date(version.savedAt).toLocaleString(speechLocale())}</small>
                    </span>
                    <button
                      type="button"
                      class="link-button"
                      disabled={props.disabled}
                      onClick={() => props.onRestore(version)}
                    >
                      {t("wfRestore")}
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </Show>
      </section>
    </Show>
  );
}

/** The ? sheet: every key the drawing knows. */
export function ShortcutSheet(props: { onClose: () => void }): JSX.Element {
  const rows: Array<[string, MessageKey]> = [
    ["A / Tab", "wfKeyAdd"],
    ["Ctrl+Z", "wfUndo"],
    ["Ctrl+Y", "wfRedo"],
    ["Ctrl+S", "wfSave"],
    ["Ctrl+C / Ctrl+V", "wfKeyCopyPaste"],
    ["Ctrl+D", "wfDuplicate"],
    ["Delete", "wfDeleteBox"],
    ["F2", "wfKeyRename"],
    ["D", "wfKeyOff"],
    ["1", "wfKeyFit"],
    ["?", "wfKeySheet"],
  ];
  return (
    <Dialog
      class="wf-sheet"
      size="sm"
      titleId="wf-keys-heading"
      title={t("wfKeysTitle")}
      onClose={props.onClose}
      returnFocus={() => document.querySelector<HTMLElement>(".wfc-host, .solid-flow")}
    >
      <dl class="wf-sheet-keys">
        <For each={rows}>
          {([keys, label]) => (
            <>
              <dt>
                <kbd>{keys}</kbd>
              </dt>
              <dd>{t(label)}</dd>
            </>
          )}
        </For>
      </dl>
    </Dialog>
  );
}

const EXPORT_KIND = "sahkarmi-workflow";

/** A workflow as text, to keep in a file or send to someone. */
export function workflowToText(draft: {
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  start: WorkflowStart;
}): string {
  // Sample results and the coworker chosen stay: they are the owner's own; pasting into
  // another computer simply asks to choose coworkers again.
  return JSON.stringify(
    {
      kind: EXPORT_KIND,
      v: 1,
      name: draft.name,
      nodes: draft.nodes,
      edges: draft.edges,
      start: draft.start,
    },
    null,
    2,
  );
}

/** Reads a pasted workflow; null when the text is not one. */
export function workflowFromText(text: string): {
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  start: WorkflowStart;
} | null {
  try {
    const value = JSON.parse(text) as Record<string, unknown>;
    if (!value || value.kind !== EXPORT_KIND) return null;
    const graph = cleanWorkflowGraph(value);
    if (graph.nodes.length === 0) return null;
    const name = typeof value.name === "string" ? value.name.trim().slice(0, 80) : "";
    return { name, ...graph, start: cleanWorkflowStart(value.start) };
  } catch {
    return null;
  }
}
