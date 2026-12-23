import {
  createEffect,
  createMemo,
  createSignal,
  For,
  type JSX,
  lazy,
  Match,
  onCleanup,
  onMount,
  Show,
  Suspense,
  Switch,
} from "solid-js";
import type { ApprovalRequest, Weekday, WorkStep } from "../../../shared/ipc";
import {
  arrangeWorkflow,
  historyPush,
  historyRedo,
  historyStart,
  historyUndo,
  isNote,
  validateWorkflow,
  WORKFLOW_START_MODES,
  type WorkflowCadence,
  type WorkflowEdge,
  type WorkflowGraph,
  type WorkflowGraphsState,
  type WorkflowHistory,
  type WorkflowNode,
  type WorkflowNote,
  type WorkflowProblemCode,
  type WorkflowRun,
  type WorkflowRunStep,
  type WorkflowStart,
  type WorkflowVersion,
} from "../../../shared/workflow-graph";
import type { WorkflowBlank } from "../../../shared/workflow-rows";
import { WORKFLOW_TEMPLATES, workflowFromTemplate } from "../../../shared/workflow-templates";
import type { BotProfile } from "../data";
import { errorText } from "../failure-note";
import { type MessageKey, t } from "../i18n";
import { learnAsked, learnTaken } from "../learn-ask";
import { learnWord } from "../learn-words";
import { repairLines, repairWord } from "../repair-words";
import { BOX_KINDS, latestSteps, miniLayout, TONE_COLOR } from "../workflow/canvas-model";
import { BoxIcon } from "../workflow/icons";
import { BlanksSection, CorrectionOffer, EachRow } from "../workflow/WorkflowBlanks";
import { type CanvasGraph, START_TEXT, WorkflowCanvas } from "../workflow/WorkflowCanvas";
import {
  BOX_TEXT_ID,
  BOX_TITLE_ID,
  BoxExtras,
  ShortcutSheet,
  StartExtras,
  StepIO,
  VersionsSection,
  workflowFromText,
  workflowToText,
} from "../workflow/WorkflowExtras";
import { localeTag } from "./ScheduleControls";
import { WorkSwitch } from "./WorkSwitch";
import "./workflows.css";
import { TimeField } from "./TimeField";
import WorkNeeds from "./WorkNeeds";

export interface WorkflowsViewProps {
  bots: BotProfile[];
  onOpenCoworker: (botId: string) => void;
  onOpenApprovals: () => void;
  /** Pending approvals: an Ask me box that waits can be answered right on its card. */
  approvals?: ApprovalRequest[];
  onDecide?: (approvalId: string, decision: "approved" | "rejected", note: string) => void;
  /** The Office | Board | Workflow switch. */
  onOpenOffice?: () => void;
  onOpenBoard?: () => void;
}

const LearnCard = lazy(() => import("./LearnCard"));

interface Draft {
  id?: string;
  name: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  start: WorkflowStart;
  enabled: boolean;
  alertOnFail?: boolean;
  blanks?: WorkflowBlank[];
  fromRoutineId?: string;
}

const PROBLEM_TEXT: Record<WorkflowProblemCode, MessageKey> = {
  empty: "wfProbEmpty",
  "no-start": "wfProbNoStart",
  "two-starts": "wfProbTwoStarts",
  "start-alone": "wfProbStartAlone",
  "start-has-incoming": "wfProbStartIncoming",
  cycle: "wfProbCycle",
  unconnected: "wfProbUnconnected",
  "needs-coworker": "wfProbNeedsCoworker",
  "needs-text": "wfProbNeedsText",
  "no-way-out": "wfProbNoWayOut",
  "end-has-outgoing": "wfProbEndOutgoing",
  "needs-address": "wfProbNeedsAddress",
  "bad-token": "wfProbBadToken",
  "needs-routine": "wfProbNeedsRoutine",
};

const NOTE_TEXT: Record<WorkflowNote, MessageKey> = {
  approved: "wfNoteApproved",
  rejected: "wfNoteRejected",
  "no-answer": "wfNoteNoAnswer",
  unclear: "wfNoteUnclear",
  closed: "wfNoteClosed",
  stopped: "wfNoteStopped",
  "max-steps": "wfNoteMaxSteps",
  loop: "wfNoteLoop",
  "no-coworker": "wfNoteNoCoworker",
  "missing-box": "wfNoteMissingBox",
  "no-approvals": "wfNoteNoApprovals",
  waited: "wfNoteWaited",
  "note-sent": "wfNoteNoteSent",
  "sent-to-phone": "wfNoteSentToPhone",
  "no-phone": "wfNoteNoPhone",
  skipped: "wfNoteSkipped",
  disabled: "wfNoteDisabled",
  retried: "wfNoteRetried",
  "went-on": "wfNoteWentOn",
  pinned: "wfNotePinned",
  "test-not-sent": "wfNoteTestNotSent",
  "sent-email": "wfNoteSentEmail",
  "no-email": "wfNoteNoEmail",
  "not-sent": "wfNoteNotSent",
  "no-rows": "wfNoteNoRows",
};

const RUN_TEXT: Record<WorkflowRun["status"], MessageKey> = {
  running: "wfRunRunning",
  done: "wfRunDone",
  failed: "wfRunFailed",
  interrupted: "wfRunInterrupted",
  stopped: "wfRunStopped",
};

const BOX_STATUS_TEXT: Record<WorkflowRunStep["status"], MessageKey> = {
  waiting: "wfBoxWaiting",
  running: "wfBoxRunning",
  done: "wfBoxDone",
  failed: "wfBoxFailed",
};

const PAD = 40;

/** The boxes that do work, with their words, for the "still missing" line. */
function workSteps(nodes: WorkflowNode[]): WorkStep[] {
  return nodes
    .filter((node) => node.type === "coworker" && !node.disabled)
    .map((node) => ({ id: node.id, text: node.text ?? "", botId: node.botId }));
}

function blankDraft(): Draft {
  return {
    name: t("wfUntitled"),
    nodes: [{ id: "start", type: "start", x: PAD, y: PAD + 80 }],
    edges: [],
    start: { mode: "manual" },
    enabled: true,
  };
}

function toDraft(graph: WorkflowGraph): Draft {
  return {
    id: graph.id,
    name: graph.name,
    nodes: structuredClone(graph.nodes),
    edges: structuredClone(graph.edges),
    start: structuredClone(graph.start),
    enabled: graph.enabled,
    ...(graph.alertOnFail ? { alertOnFail: true } : {}),
    ...(graph.blanks ? { blanks: structuredClone(graph.blanks) } : {}),
    ...(graph.fromRoutineId ? { fromRoutineId: graph.fromRoutineId } : {}),
  };
}

function weekdayLabel(day: number): string {
  // 4 Jan 1970 was a Sunday (day 0).
  return new Intl.DateTimeFormat(localeTag(), { weekday: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(1970, 0, 4 + day)),
  );
}

function whenText(iso: string): string {
  return new Intl.DateTimeFormat(localeTag(), { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(iso),
  );
}

/** A small drawing of a workflow for the gallery cards. */
function MiniPicture(props: {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  /** A coworker box shows its coworker's name when it fits (owner, 18 Dec: boxes were blank). */
  bots?: BotProfile[];
}) {
  const layout = () => miniLayout(props.nodes, props.edges, 260, 96);
  return (
    <svg class="wf-mini" viewBox="0 0 260 96" aria-hidden="true">
      <For each={layout().lines}>
        {(line) => (
          <path
            d={`M ${line.x1} ${line.y1} C ${line.x1 + 14} ${line.y1}, ${line.x2 - 14} ${line.y2}, ${line.x2} ${line.y2}`}
          />
        )}
      </For>
      <For each={layout().boxes}>
        {(box) => {
          // Each step says what it is (Start, Coworker, Ask you…), tinted in its own colour,
          // so a ready-made workflow reads at a glance. Short enough to fit; never wraps.
          const tone = TONE_COLOR[BOX_KINDS[box.type].tone];
          const botId = props.nodes.find((node) => node.id === box.id)?.botId;
          const who = botId ? props.bots?.find((bot) => bot.id === botId)?.name : undefined;
          const name = who ?? t(BOX_KINDS[box.type].name as MessageKey);
          // B-04: every box says what it is. The text shrinks to fit (down to 5 px) before a
          // box would be left blank; a cut word ("Coworke…") still never shows (owner, 18 Dec).
          const fit = (box.w - 6) / (Math.max(1, name.length) * 0.56);
          const size = Math.max(5, Math.min(9, box.h * 0.42, fit));
          const label = fit >= 5 ? name : "";
          return (
            <g>
              <rect
                x={box.x}
                y={box.y}
                width={box.w}
                height={box.h}
                rx={Math.min(6, box.h / 3)}
                style={{ stroke: tone, fill: `color-mix(in srgb, ${tone} 12%, #fff)` }}
              />
              <text
                x={box.x + box.w / 2}
                y={box.y + box.h / 2}
                text-anchor="middle"
                dominant-baseline="central"
                style={{
                  "font-size": `${size}px`,
                  fill: `color-mix(in srgb, ${tone} 70%, #1f2a44)`,
                }}
              >
                {label}
              </text>
            </g>
          );
        }}
      </For>
    </svg>
  );
}

/** The repeating choices for a workflow's schedule (no "once": a workflow repeats). */
function CadenceFields(props: {
  cadence: WorkflowCadence;
  onChange: (cadence: WorkflowCadence) => void;
}) {
  const time = () => ("time" in props.cadence ? props.cadence.time : "09:00");
  const day = () => (props.cadence.kind === "weekly" ? props.cadence.day : 1);
  const set = (kind: WorkflowCadence["kind"], nextTime = time(), nextDay = day()) => {
    if (kind === "hourly") props.onChange({ kind });
    else if (kind === "weekly") props.onChange({ kind, day: nextDay as Weekday, time: nextTime });
    else props.onChange({ kind, time: nextTime });
  };
  return (
    <div class="wf-cadence">
      <select
        aria-label={t("wfStartSchedule")}
        value={props.cadence.kind}
        onChange={(event) => set(event.currentTarget.value as WorkflowCadence["kind"])}
      >
        <option value="hourly">{t("scheduleHourly")}</option>
        <option value="daily">{t("scheduleDaily")}</option>
        <option value="weekdays">{t("scheduleWeekdays")}</option>
        <option value="weekly">{t("scheduleWeekly")}</option>
      </select>
      <Show when={props.cadence.kind === "weekly"}>
        <select
          aria-label={t("scheduleWeekly")}
          value={String(day())}
          onChange={(event) => set("weekly", time(), Number(event.currentTarget.value) as Weekday)}
        >
          <For each={[1, 2, 3, 4, 5, 6, 0]}>
            {(value) => <option value={String(value)}>{weekdayLabel(value)}</option>}
          </For>
        </select>
      </Show>
      <Show when={props.cadence.kind !== "hourly"}>
        <TimeField
          label={t("wfTime")}
          value={time()}
          onChange={(value) => set(props.cadence.kind, value)}
        />
      </Show>
    </div>
  );
}

/**
 * The Workflows page. With nothing open it is a gallery: your workflows and ready-made ones, each
 * with a small drawing. Opening one shows the canvas (boxes joined by arrows, zoom, minimap) with
 * a side panel for the chosen box, the start and the runs. Nothing runs until the owner presses
 * Run or switches a schedule on.
 */
export function WorkflowsView(props: WorkflowsViewProps) {
  const api = () => window.sahkarmi.workflows;
  const [state, setState] = createSignal<WorkflowGraphsState>({ workflows: [], runs: [] });
  const [loaded, setLoaded] = createSignal(false);
  const [history, setHistory] = createSignal<WorkflowHistory<Draft> | null>(null);
  const [openKey, setOpenKey] = createSignal("none");
  const [dirty, setDirty] = createSignal(false);
  const [learning, setLearning] = createSignal(false);
  // Asked for in the pop-up, or still noting from before: its Stop must be in view.
  createEffect(() => {
    if (!learnAsked()) return;
    learnTaken();
    setLearning(true);
  });
  onMount(() => {
    void window.sahkarmi.learn
      ?.state()
      .then((now) => now.on && setLearning(true))
      .catch(() => undefined);
  });
  const [selectedBox, setSelectedBox] = createSignal<string | null>(null);
  const [message, setMessage] = createSignal<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [confirmDelete, setConfirmDelete] = createSignal(false);
  const [keysOpen, setKeysOpen] = createSignal(false);
  const [fitRequest, setFitRequest] = createSignal(0);
  const [onlyFailed, setOnlyFailed] = createSignal(false);
  const [undoNote, setUndoNote] = createSignal<string | null>(null);
  const [addRequest, setAddRequest] = createSignal(0);
  const [panelOpen, setPanelOpen] = createSignal(true);
  const [offerAgain, setOfferAgain] = createSignal(false);
  /** A past run picked in the side panel: its outcome is painted on the canvas. */
  const [shownRunId, setShownRunId] = createSignal<string | null>(null);
  let undoTimer: ReturnType<typeof setTimeout> | undefined;

  const draft = () => history()?.present ?? null;
  const botIds = createMemo(() => new Set(props.bots.map((bot) => bot.id)));
  const problems = createMemo(() => {
    const current = draft();
    return current ? validateWorkflow(current, botIds()) : [];
  });
  const problemIds = createMemo(
    () => new Set(problems().flatMap((problem) => (problem.nodeId ? [problem.nodeId] : []))),
  );
  const runsOfThis = createMemo(() => {
    const id = draft()?.id;
    return id
      ? state()
          .runs.filter((run) => run.workflowId === id)
          .slice(0, 30)
      : [];
  });
  const shownRun = createMemo(() => {
    const picked = shownRunId();
    const list = runsOfThis();
    return (picked ? list.find((run) => run.id === picked) : null) ?? list[0] ?? null;
  });
  const latestRun = () => runsOfThis()[0] ?? null;
  const running = () => latestRun()?.status === "running";
  const steps = createMemo(() => latestSteps(shownRun()));
  const canvasGraph = createMemo<CanvasGraph>(() => ({
    nodes: draft()?.nodes ?? [],
    edges: draft()?.edges ?? [],
  }));

  onMount(() => {
    void api()
      ?.list()
      .then((next) => setState(next))
      .catch((error) => setMessage({ kind: "error", text: errorText(error) }))
      .finally(() => setLoaded(true));
    const stop = window.sahkarmi.agent?.onEvent?.((event) => {
      if (event.type !== "workflow-graphs-changed") return;
      setState(event.state);
      takeKeptWays(event.state);
    });
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        !!target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable);
      if (typing || !draft() || running()) return;
      // While the ? sheet is open it owns the keys (Tab moves inside it, Esc closes it).
      if (keysOpen() && event.key !== "?") return;
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (mod && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      } else if (mod && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save();
      } else if (!mod && !event.altKey && (event.key === "a" || event.key === "Tab")) {
        event.preventDefault();
        setAddRequest((count) => count + 1);
      } else if (!mod && event.key === "?") {
        event.preventDefault();
        setKeysOpen((open) => !open);
      } else if (!mod && event.key === "1") {
        event.preventDefault();
        setFitRequest((count) => count + 1);
      } else if (event.key === "F2") {
        event.preventDefault();
        setPanelOpen(true);
        requestAnimationFrame(() => {
          const field = document.getElementById(selectedBox() ? BOX_TITLE_ID : "wf-name-field");
          (field as HTMLInputElement | null)?.select();
        });
      } else if (!mod && !event.altKey && event.key === "d") {
        const node = selectedNode();
        if (node && node.type !== "start" && node.type !== "note") {
          event.preventDefault();
          updateBox(node.id, { disabled: node.disabled ? undefined : true });
        }
      }
    };
    window.addEventListener("keydown", onKey);
    onCleanup(() => {
      stop?.();
      window.removeEventListener("keydown", onKey);
      clearTimeout(undoTimer);
    });
  });

  function open(next: Draft, isDirty = false) {
    setHistory(historyStart(next));
    setOpenKey(`${next.id ?? "new"}:${Date.now()}`);
    setDirty(isDirty);
    setSelectedBox(null);
    setShownRunId(null);
    setMessage(null);
    setConfirmDelete(false);
  }

  /** A way kept by a run (F7) comes into the open drawing, so saving it does not lose the way. */
  function takeKeptWays(next: WorkflowGraphsState) {
    const nodes = next.workflows.find((entry) => entry.id === draft()?.id)?.nodes ?? [];
    const ways = new Map(nodes.flatMap((node) => (node.way ? [[node.id, node.way] as const] : [])));
    if (!draft()?.nodes.some((node) => ways.has(node.id) && ways.get(node.id) !== node.way)) return;
    setHistory((past) => {
      if (!past) return past;
      const present = structuredClone(past.present);
      for (const node of present.nodes) node.way = ways.get(node.id) ?? node.way;
      return { ...past, present };
    });
  }

  function close() {
    setHistory(null);
    setSelectedBox(null);
    setMessage(null);
  }

  function change(edit: (copy: Draft) => void) {
    const current = draft();
    if (!current) return;
    const copy = structuredClone(current);
    edit(copy);
    setHistory((past) => (past ? historyPush(past, copy) : historyStart(copy)));
    setDirty(true);
    setMessage(null);
  }

  function undo() {
    if (!history()?.past.length) return;
    setHistory((past) => (past ? historyUndo(past) : past));
    setDirty(true);
    setUndoNote(null);
  }

  function redo() {
    if (!history()?.future.length) return;
    setHistory((past) => (past ? historyRedo(past) : past));
    setDirty(true);
  }

  function tidy() {
    change((copy) => {
      const placed = arrangeWorkflow(copy.nodes, copy.edges);
      for (const node of copy.nodes) {
        const at = placed[node.id];
        if (at) {
          node.x = at.x;
          node.y = at.y;
        }
      }
    });
    setOpenKey(`${draft()?.id ?? "new"}:${Date.now()}`);
  }

  function updateBox(id: string, patch: Partial<WorkflowNode>) {
    change((copy) => {
      const node = copy.nodes.find((candidate) => candidate.id === id);
      if (!node) return;
      Object.assign(node, patch);
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined) delete (node as unknown as Record<string, unknown>)[key];
      }
    });
  }

  async function save(): Promise<string | null> {
    const current = draft();
    if (!current) return null;
    setBusy(true);
    try {
      const saved = await api().save({
        ...(current.id ? { id: current.id } : {}),
        name: current.name.trim() || t("wfUntitled"),
        nodes: current.nodes,
        edges: current.edges,
        start: current.start,
        enabled: current.enabled,
        alertOnFail: !!current.alertOnFail,
        ...(current.blanks ? { blanks: current.blanks } : {}),
        ...(current.fromRoutineId ? { fromRoutineId: current.fromRoutineId } : {}),
      });
      setHistory((past) =>
        past ? { ...past, present: { ...past.present, id: saved.id, name: saved.name } } : past,
      );
      setDirty(false);
      setState(await api().list());
      setMessage({ kind: "ok", text: t("wfSaved") });
      return saved.id;
    } catch (error) {
      setMessage({ kind: "error", text: t("wfFailed", { reason: errorText(error) }) });
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function run() {
    const id = dirty() || !draft()?.id ? await save() : (draft()?.id ?? null);
    if (!id) return;
    setBusy(true);
    try {
      setShownRunId(null);
      setState(await api().run(id));
      setMessage(null);
    } catch (error) {
      setMessage({ kind: "error", text: t("wfFailed", { reason: errorText(error) }) });
    } finally {
      setBusy(false);
    }
  }

  async function stopRun() {
    const runId = latestRun()?.id;
    if (!runId) return;
    try {
      setState(await api().stop(runId));
    } catch (error) {
      setMessage({ kind: "error", text: t("wfFailed", { reason: errorText(error) }) });
    }
  }

  async function remove() {
    const id = draft()?.id;
    setConfirmDelete(false);
    if (!id) {
      close();
      return;
    }
    try {
      setState(await api().delete(id));
      close();
    } catch (error) {
      setMessage({ kind: "error", text: t("wfFailed", { reason: errorText(error) }) });
    }
  }

  /** Test one box, or everything up to it: saved first, then a "test" run. */
  async function test(nodeId: string, mode: "box" | "until") {
    const id = dirty() || !draft()?.id ? await save() : (draft()?.id ?? null);
    if (!id) return;
    setBusy(true);
    try {
      setShownRunId(null);
      setState(await api().test({ workflowId: id, nodeId, mode }));
      setMessage(null);
    } catch (error) {
      setMessage({ kind: "error", text: t("wfFailed", { reason: errorText(error) }) });
    } finally {
      setBusy(false);
    }
  }

  async function copyAsText() {
    const current = draft();
    if (!current) return;
    try {
      await navigator.clipboard.writeText(workflowToText(current));
      setMessage({ kind: "ok", text: t("wfCopiedWorkflow") });
    } catch (error) {
      setMessage({ kind: "error", text: t("wfFailed", { reason: errorText(error) }) });
    }
  }

  async function pasteWorkflow() {
    try {
      // The main process reads the clipboard: the window itself may only write to it.
      const text = await (window.sahkarmi.readClipboardText?.() ?? navigator.clipboard.readText());
      const made = workflowFromText(text);
      if (!made) {
        setMessage({ kind: "error", text: t("wfPasteNone") });
        return;
      }
      open({ ...made, name: made.name || t("wfUntitled"), enabled: false }, true);
    } catch (error) {
      setMessage({ kind: "error", text: t("wfFailed", { reason: errorText(error) }) });
    }
  }

  function useTemplate(template: (typeof WORKFLOW_TEMPLATES)[number]) {
    const made = workflowFromTemplate(template, props.bots, (key) => t(key as MessageKey));
    // A ready-made flow opens already arranged: left to right, no loops (owner, 18 Dec).
    const placed = arrangeWorkflow(made.nodes, made.edges);
    const nodes = made.nodes.map((node) => {
      const at = placed[node.id];
      return at ? { ...node, x: at.x, y: at.y } : node;
    });
    open({ name: t(template.nameKey as MessageKey), ...made, nodes, enabled: false }, true);
  }

  const selectedNode = () => {
    const id = selectedBox();
    return id ? (draft()?.nodes.find((node) => node.id === id) ?? null) : null;
  };
  const selectedStep = () => {
    const id = selectedBox();
    return id ? (steps().get(id) ?? null) : null;
  };
  const doneCount = () => latestRun()?.steps.filter((step) => step.status === "done").length ?? 0;
  const boxCount = () => draft()?.nodes.filter((node) => !isNote(node.type)).length ?? 0;

  return (
    <section class="center-view workflows-view" aria-labelledby="workflows-heading">
      <header class="center-view-header window-drag">
        <h1 id="workflows-heading">{t("navWorkflows")}</h1>
        <WorkSwitch
          current="workflow"
          onOpenOffice={props.onOpenOffice}
          onOpenBoard={props.onOpenBoard}
        />
        <p class="board-tagline">{t("wfTagline")}</p>
      </header>

      <Show
        when={draft()}
        fallback={
          <div class="wf-gallery">
            <section aria-labelledby="wf-yours">
              {/* The title row: the list's name at the left, Paste (quiet) and New at the right. */}
              <div class="wf-gallery-head">
                <h2 id="wf-yours">{t("wfListLabel")}</h2>
                <span class="wf-gallery-actions">
                  <Show when={window.sahkarmi.learn && props.bots.length > 0}>
                    <button type="button" class="wf-paste" onClick={() => setLearning(true)}>
                      {learnWord("learn")}
                    </button>
                  </Show>
                  <button type="button" class="wf-paste" onClick={() => void pasteWorkflow()}>
                    {t("wfPaste")}
                  </button>
                  <button
                    type="button"
                    class="button-primary wf-new"
                    onClick={() => open(blankDraft(), true)}
                  >
                    + {t("wfNew")}
                  </button>
                </span>
              </div>
              <Show when={learning() && props.bots[0]}>
                {(bot) => (
                  <Suspense>
                    <LearnCard
                      botId={bot().id}
                      onClose={() => setLearning(false)}
                      onLearned={(input) => {
                        setLearning(false);
                        open(input, true);
                      }}
                    />
                  </Suspense>
                )}
              </Show>
              <Show when={message()?.kind === "error"}>
                <p class="wf-message wf-message-error" role="alert">
                  {message()?.text}
                </p>
              </Show>
              <Show
                when={state().workflows.length > 0}
                fallback={
                  <Show when={loaded()}>
                    {/* The ready-made ones are right below: one quiet line, no button. */}
                    <p class="wf-empty-line">{t("wfEmpty")}</p>
                  </Show>
                }
              >
                <ul class="wf-cards">
                  <For each={state().workflows}>
                    {(graph) => {
                      const last = () =>
                        state().runs.find((entry) => entry.workflowId === graph.id);
                      return (
                        <li>
                          <button
                            type="button"
                            class="wf-card"
                            onClick={() => open(toDraft(graph))}
                          >
                            <MiniPicture
                              nodes={graph.nodes}
                              edges={graph.edges}
                              bots={props.bots}
                            />
                            <span class="wf-card-text">
                              <strong>{graph.name}</strong>
                              <small>
                                {t("wfBoxCount", {
                                  count: String(
                                    graph.nodes.filter((node) => !isNote(node.type)).length,
                                  ),
                                })}
                                <Show when={last()}>
                                  {(entry) => (
                                    <>
                                      {" · "}
                                      <span class={`wf-run-word wf-run-${entry().status}`}>
                                        {t(RUN_TEXT[entry().status])}
                                      </span>
                                    </>
                                  )}
                                </Show>
                              </small>
                            </span>
                          </button>
                        </li>
                      );
                    }}
                  </For>
                </ul>
              </Show>
            </section>
            <section aria-labelledby="wf-ready">
              <h2 id="wf-ready">{t("wfTemplates")}</h2>
              <ul class="wf-cards">
                <For each={WORKFLOW_TEMPLATES}>
                  {(template) => {
                    const made = workflowFromTemplate(template, props.bots, (key) =>
                      t(key as MessageKey),
                    );
                    return (
                      <li class="wf-template">
                        <MiniPicture nodes={made.nodes} edges={made.edges} bots={props.bots} />
                        <span class="wf-card-text">
                          <strong>{t(template.nameKey as MessageKey)}</strong>
                          <small>{t(template.descriptionKey as MessageKey)}</small>
                        </span>
                        <button type="button" onClick={() => useTemplate(template)}>
                          {t("wfUseTemplate")}
                        </button>
                      </li>
                    );
                  }}
                </For>
              </ul>
            </section>
          </div>
        }
      >
        {(current) => (
          <div class="wf-editor">
            <div class="wf-toolbar">
              <button type="button" class="wf-back" onClick={close} title={t("wfListLabel")}>
                ← <span>{t("wfListLabel")}</span>
              </button>
              <input
                id="wf-name-field"
                class="wf-name"
                value={current().name}
                aria-label={t("wfName")}
                maxLength={80}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  change((copy) => {
                    copy.name = value;
                  });
                }}
              />
              <span class="wf-save-state" classList={{ "wf-save-dirty": dirty() }} role="status">
                {dirty() ? t("wfUnsaved") : message()?.kind === "ok" ? message()?.text : ""}
              </span>
              <span class="wf-toolbar-gap" />
              <fieldset class="wf-tool-group" aria-label={t("wfEditTools")}>
                <button
                  type="button"
                  class="wf-icon-button"
                  disabled={!history()?.past.length || running()}
                  onClick={undo}
                  title={`${t("wfUndo")} (Ctrl+Z)`}
                  aria-label={t("wfUndo")}
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M5.5 4.5L3 7l2.5 2.5M3 7h6.5a3.5 3.5 0 0 1 0 7H7" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="wf-icon-button"
                  disabled={!history()?.future.length || running()}
                  onClick={redo}
                  title={`${t("wfRedo")} (Ctrl+Y)`}
                  aria-label={t("wfRedo")}
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M10.5 4.5L13 7l-2.5 2.5M13 7H6.5a3.5 3.5 0 0 0 0 7H9" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="wf-icon-button"
                  disabled={running()}
                  onClick={tidy}
                  title={t("wfTidy")}
                  aria-label={t("wfTidy")}
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <rect x="2" y="3" width="4" height="3" rx="1" />
                    <rect x="10" y="3" width="4" height="3" rx="1" />
                    <rect x="10" y="10" width="4" height="3" rx="1" />
                    <path d="M6 4.5h4M8 4.5v7h2" />
                  </svg>
                </button>
              </fieldset>
              <button
                type="button"
                class="wf-add-button"
                disabled={running()}
                onClick={() => setAddRequest((count) => count + 1)}
                title={`${t("wfAddLabel")} (A)`}
              >
                + {t("wfAddShort")}
              </button>
              <button type="button" disabled={busy() || !dirty()} onClick={() => void save()}>
                {t("wfSave")}
              </button>
              <Show
                when={running()}
                fallback={
                  <button
                    type="button"
                    class="button-primary wf-run"
                    disabled={busy() || problems().length > 0}
                    title={problems().length > 0 ? t("wfProblems") : undefined}
                    onClick={() => void run()}
                  >
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M5 3.5v9l7-4.5z" />
                    </svg>
                    {t("wfRun")}
                  </button>
                }
              >
                <button type="button" class="wf-stop" onClick={() => void stopRun()}>
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <rect x="4" y="4" width="8" height="8" rx="1.5" />
                  </svg>
                  {t("wfStop")}
                </button>
              </Show>
              <button
                type="button"
                class="wf-icon-button"
                aria-pressed={panelOpen()}
                onClick={() => setPanelOpen((value) => !value)}
                title={t("wfPanelToggle")}
                aria-label={t("wfPanelToggle")}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <rect x="2" y="3" width="12" height="10" rx="2" />
                  <path d="M10 3v10" />
                </svg>
              </button>
            </div>

            <Show when={message()?.kind === "error"}>
              <p class="wf-message wf-message-error" role="alert">
                {message()?.text}
              </p>
            </Show>

            <WorkNeeds
              steps={workSteps(current().nodes)}
              onReady={() => {
                // The run that failed for it is offered once more, never started by itself.
                if (latestRun()?.status === "failed") setOfferAgain(true);
              }}
            />
            <Show when={offerAgain() && !running()}>
              <div class="suggestion-chip" role="status">
                <button
                  type="button"
                  class="button-secondary"
                  onClick={() => {
                    setOfferAgain(false);
                    void run();
                  }}
                >
                  {t("wfRunAgain")}
                </button>
              </div>
            </Show>

            <div class="wf-main">
              <div class="wf-stage">
                <WorkflowCanvas
                  graph={canvasGraph()}
                  graphKey={openKey()}
                  bots={props.bots}
                  start={current().start}
                  workflowName={current().name}
                  steps={steps()}
                  running={running()}
                  problemIds={problemIds()}
                  selectedId={selectedBox()}
                  approvals={props.approvals ?? []}
                  addRequest={addRequest()}
                  fitRequest={fitRequest()}
                  onChange={(next) =>
                    change((copy) => {
                      copy.nodes = next.nodes;
                      copy.edges = next.edges;
                    })
                  }
                  onSelect={(id) => {
                    setSelectedBox(id);
                    if (id) setPanelOpen(true);
                  }}
                  onDeleted={(count, name) => {
                    setUndoNote(
                      count > 1
                        ? t("wfDeletedMany", { count: String(count) })
                        : t("wfDeletedOne", { name }),
                    );
                    clearTimeout(undoTimer);
                    undoTimer = setTimeout(() => setUndoNote(null), 6000);
                  }}
                  onDecide={(approvalId, decision) => props.onDecide?.(approvalId, decision, "")}
                  onOpenReply={(nodeId) => {
                    setSelectedBox(nodeId);
                    setPanelOpen(true);
                  }}
                />
                <Show when={running()}>
                  <div class="wf-run-banner" role="status">
                    <span class="wf-run-dot" aria-hidden="true" />
                    {t("wfRunningCount", { done: String(doneCount()), count: String(boxCount()) })}
                    <button type="button" onClick={() => void stopRun()}>
                      {t("wfStop")}
                    </button>
                  </div>
                </Show>
                <Show when={!running() && current().nodes.length <= 1}>
                  <div class="wf-first-hint">
                    <p>{t("wfFirstHint")}</p>
                  </div>
                </Show>
                <Show when={undoNote()}>
                  <div class="wf-undo-toast" role="status">
                    <span>{undoNote()}</span>
                    <button type="button" onClick={undo}>
                      {t("wfUndo")}
                    </button>
                  </div>
                </Show>
              </div>

              <Show when={panelOpen()}>
                <aside class="wf-panel" aria-label={t("wfPanelLabel")}>
                  <Show
                    when={selectedNode()}
                    fallback={
                      <WorkflowSettings
                        draft={current()}
                        problems={problems()}
                        runs={runsOfThis()}
                        shownRunId={shownRun()?.id ?? null}
                        running={running()}
                        dirty={dirty()}
                        onlyFailed={onlyFailed()}
                        onOnlyFailed={setOnlyFailed}
                        onRunAgain={() => void run()}
                        onAlert={(on) =>
                          change((copy) => {
                            copy.alertOnFail = on || undefined;
                          })
                        }
                        onBlanks={(blanks) =>
                          change((copy) => {
                            copy.blanks = blanks;
                          })
                        }
                        onCorrection={(nodeId, text) =>
                          change((copy) => {
                            const node = copy.nodes.find((one) => one.id === nodeId);
                            if (node) node.text = `${node.text ?? ""}\n${text}`.trim();
                          })
                        }
                        onRestore={(version) =>
                          change((copy) => {
                            copy.name = version.name;
                            copy.nodes = structuredClone(version.nodes);
                            copy.edges = structuredClone(version.edges);
                            copy.start = structuredClone(version.start);
                          })
                        }
                        onCopy={() => void copyAsText()}
                        confirmDelete={confirmDelete()}
                        onStart={(start) =>
                          change((copy) => {
                            copy.start = start;
                          })
                        }
                        onEnabled={(enabled) =>
                          change((copy) => {
                            copy.enabled = enabled;
                          })
                        }
                        onShowBox={(id) => setSelectedBox(id)}
                        onShowRun={(id) => setShownRunId(id)}
                        onAskDelete={() => setConfirmDelete(true)}
                        onCancelDelete={() => setConfirmDelete(false)}
                        onDelete={() => void remove()}
                      />
                    }
                  >
                    {(node) => (
                      <>
                        {/* The pane header pattern: a back icon and the title. */}
                        <header class="wf-panel-head">
                          <button
                            type="button"
                            class="wf-panel-back"
                            aria-label={t("wfWorkflowSettings")}
                            title={t("wfWorkflowSettings")}
                            onClick={() => setSelectedBox(null)}
                          >
                            <svg viewBox="0 0 16 16" aria-hidden="true">
                              <path d="M10 3.5L5.5 8l4.5 4.5" />
                            </svg>
                          </button>
                          <strong>{t(BOX_KINDS[node().type].name as MessageKey)}</strong>
                        </header>
                        <BoxFields
                          node={node()}
                          bots={props.bots}
                          start={current().start}
                          enabled={current().enabled}
                          disabled={running()}
                          workflowId={current().id}
                          name={current().name}
                          dirty={dirty()}
                          onChange={(patch) => updateBox(node().id, patch)}
                          onStart={(start) =>
                            change((copy) => {
                              copy.start = start;
                            })
                          }
                          onEnabled={(enabled) =>
                            change((copy) => {
                              copy.enabled = enabled;
                            })
                          }
                          onOpenCoworker={props.onOpenCoworker}
                          blanks={current().blanks}
                        />
                        <BoxExtras
                          node={node()}
                          nodes={current().nodes}
                          edges={current().edges}
                          start={current().start}
                          bots={props.bots}
                          disabled={running() || busy()}
                          lastStep={(() => {
                            const shown = shownRun();
                            const step = selectedStep();
                            return shown && step?.hasReply
                              ? { runId: shown.id, index: step.index }
                              : null;
                          })()}
                          onChange={(patch) => updateBox(node().id, patch)}
                          onTest={(mode) => void test(node().id, mode)}
                        />
                        <Show when={selectedStep()}>
                          {(step) => {
                            return (
                              <section class="wf-box-run" aria-label={t("wfThisBoxLastRun")}>
                                <h3 class="wf-panel-heading">{t("wfThisBoxLastRun")}</h3>
                                <p class={`wf-status-line wf-status-${step().status}`}>
                                  {t(BOX_STATUS_TEXT[step().status])}
                                  <Show when={step().note}>
                                    {(note) => <> · {t(NOTE_TEXT[note()])}</>}
                                  </Show>
                                </p>
                                <Show when={step().tries}>
                                  {(tries) => (
                                    <p class="wf-muted">
                                      {t("wfTries", { count: String(tries()) })}
                                    </p>
                                  )}
                                </Show>
                                <Show when={step().rows}>
                                  {(rows) => <p class="wf-muted">{learnWord("done", rows())}</p>}
                                </Show>
                                <Show when={step().repair}>
                                  {(repair) => (
                                    <div class="wf-muted">
                                      <For each={repairLines(repair())}>
                                        {(line) => <p>{line}</p>}
                                      </For>
                                      <Show when={repair().kept && node().way}>
                                        <button
                                          type="button"
                                          class="wf-quiet-button"
                                          disabled={running() || busy()}
                                          onClick={() => {
                                            updateBox(node().id, { way: undefined });
                                            void save();
                                          }}
                                        >
                                          {repairWord("restore")}
                                        </button>
                                      </Show>
                                    </div>
                                  )}
                                </Show>
                                <Show when={shownRun()?.id}>
                                  {(runId) => <StepIO runId={runId()} index={step().index} />}
                                </Show>
                              </section>
                            );
                          }}
                        </Show>
                      </>
                    )}
                  </Show>
                </aside>
              </Show>
            </div>
          </div>
        )}
      </Show>
      <Show when={keysOpen()}>
        <ShortcutSheet onClose={() => setKeysOpen(false)} />
      </Show>
    </section>
  );
}

/** The side panel when no box is chosen: how it starts, what to fix, and its runs. */
function WorkflowSettings(props: {
  draft: Draft;
  problems: Array<{ code: WorkflowProblemCode; nodeId?: string }>;
  runs: WorkflowRun[];
  shownRunId: string | null;
  running: boolean;
  dirty: boolean;
  onlyFailed: boolean;
  onOnlyFailed: (on: boolean) => void;
  onRunAgain: () => void;
  onAlert: (on: boolean) => void;
  onRestore: (version: WorkflowVersion) => void;
  onBlanks: (blanks: WorkflowBlank[]) => void;
  onCorrection: (nodeId: string, text: string) => void;
  onCopy: () => void;
  confirmDelete: boolean;
  onStart: (start: WorkflowStart) => void;
  onEnabled: (enabled: boolean) => void;
  onShowBox: (id: string) => void;
  onShowRun: (id: string) => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
}): JSX.Element {
  return (
    <>
      <section class="wf-fields" aria-labelledby="wf-start-heading">
        <h3 id="wf-start-heading" class="wf-panel-heading">
          {t("wfStartLabel")}
        </h3>
        <StartFields
          start={props.draft.start}
          enabled={props.draft.enabled}
          disabled={props.running}
          workflowId={props.draft.id}
          name={props.draft.name}
          dirty={props.dirty}
          onStart={props.onStart}
          onEnabled={props.onEnabled}
        />
        <label class="wf-check">
          <input
            type="checkbox"
            checked={!!props.draft.alertOnFail}
            disabled={props.running}
            onChange={(event) => props.onAlert(event.currentTarget.checked)}
          />
          {t("wfAlertOnFail")}
        </label>
      </section>
      <BlanksSection
        nodes={props.draft.nodes}
        blanks={props.draft.blanks}
        disabled={props.running}
        onChange={props.onBlanks}
      />
      <CorrectionOffer
        runs={props.runs}
        nodes={props.draft.nodes}
        edges={props.draft.edges}
        disabled={props.running}
        onTake={props.onCorrection}
      />

      <Show when={props.problems.length > 0} fallback={<p class="wf-ready">✓ {t("wfReady")}</p>}>
        <section class="wf-problems-box" aria-labelledby="wf-problems-heading">
          <h3 id="wf-problems-heading" class="wf-panel-heading">
            {t("wfProblems")}
          </h3>
          <ul class="wf-problems">
            <For each={props.problems}>
              {(problem) => (
                <li>
                  <span>{t(PROBLEM_TEXT[problem.code])}</span>
                  <Show when={problem.nodeId}>
                    {(nodeId) => (
                      <button
                        type="button"
                        class="link-button"
                        onClick={() => props.onShowBox(nodeId())}
                      >
                        {t("wfShowBox")}
                      </button>
                    )}
                  </Show>
                </li>
              )}
            </For>
          </ul>
        </section>
      </Show>

      <section aria-labelledby="wf-runs-heading">
        <h3 id="wf-runs-heading" class="wf-panel-heading">
          {t("wfRunsLabel")}
        </h3>
        <Show when={props.runs.length > 0} fallback={<p class="wf-muted">{t("wfNoRuns")}</p>}>
          <div class="wf-runs-tools">
            <label class="wf-check">
              <input
                type="checkbox"
                checked={props.onlyFailed}
                onChange={(event) => props.onOnlyFailed(event.currentTarget.checked)}
              />
              {t("wfOnlyFailed")}
            </label>
            <Show when={props.runs[0]?.status === "failed" && !props.running}>
              <button type="button" class="link-button" onClick={props.onRunAgain}>
                {t("wfRunAgain")}
              </button>
            </Show>
          </div>
          <ul class="wf-runs">
            <For
              each={
                props.onlyFailed
                  ? props.runs.filter((entry) => entry.status === "failed")
                  : props.runs
              }
            >
              {(entry) => (
                <li>
                  <button
                    type="button"
                    class="wf-run-row"
                    aria-pressed={props.shownRunId === entry.id}
                    onClick={() => props.onShowRun(entry.id)}
                  >
                    <span class={`wf-run-word wf-run-${entry.status}`}>
                      {t(RUN_TEXT[entry.status])}
                      <Show when={entry.note}>{(note) => <> · {t(NOTE_TEXT[note()])}</>}</Show>
                    </span>
                    <small>
                      {entry.trigger === "test" ? `${t("wfTestRun")} · ` : ""}
                      {whenText(entry.startedAt)}
                    </small>
                  </button>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </section>

      <VersionsSection
        workflowId={props.draft.id}
        disabled={props.running}
        onRestore={props.onRestore}
      />

      <section class="wf-share">
        <button type="button" class="wf-quiet-button" onClick={props.onCopy}>
          {t("wfCopyAsText")}
        </button>
      </section>

      <div class="wf-danger">
        <Show
          when={props.confirmDelete}
          fallback={
            <button
              type="button"
              class="wf-delete"
              disabled={props.running}
              onClick={props.onAskDelete}
            >
              {props.draft.id ? t("wfDelete") : t("wfDiscard")}
            </button>
          }
        >
          <p>{t("wfDeleteConfirm")}</p>
          <div class="wf-danger-actions">
            <button type="button" class="wf-delete" onClick={props.onDelete}>
              {props.draft.id ? t("wfDelete") : t("wfDiscard")}
            </button>
            <button type="button" onClick={props.onCancelDelete}>
              {t("cancel")}
            </button>
          </div>
        </Show>
      </div>
    </>
  );
}

function StartFields(props: {
  start: WorkflowStart;
  enabled: boolean;
  disabled: boolean;
  workflowId?: string;
  name: string;
  dirty: boolean;
  onStart: (start: WorkflowStart) => void;
  onEnabled: (enabled: boolean) => void;
}): JSX.Element {
  return (
    <fieldset class="wf-start-fields" disabled={props.disabled}>
      <legend class="sr-only">{t("wfStartLabel")}</legend>
      <select
        class="wf-start-pick"
        value={props.start.mode}
        aria-label={t("wfStartLabel")}
        onChange={(event) => {
          const mode = event.currentTarget.value as WorkflowStart["mode"];
          props.onStart(
            mode === "schedule"
              ? { mode, cadence: { kind: "daily", time: "09:00" } }
              : mode === "routine"
                ? { mode, routineId: "" }
                : { mode },
          );
        }}
      >
        <For each={WORKFLOW_START_MODES}>
          {(mode) => <option value={mode}>{t(START_TEXT[mode])}</option>}
        </For>
      </select>
      <Show when={props.start.mode === "schedule" ? props.start : null}>
        {(scheduled) => (
          <CadenceFields
            cadence={scheduled().cadence}
            onChange={(cadence) => props.onStart({ mode: "schedule", cadence })}
          />
        )}
      </Show>
      <StartExtras
        start={props.start}
        workflowId={props.workflowId}
        name={props.name}
        enabled={props.enabled}
        dirty={props.dirty}
        onStart={props.onStart}
      />
      <Show when={props.start.mode !== "manual"}>
        <label class="wf-check">
          <input
            type="checkbox"
            checked={props.enabled}
            onChange={(event) => props.onEnabled(event.currentTarget.checked)}
          />
          {t("wfEnabled")}
        </label>
        <small class="wf-muted">{t("wfEnabledHint")}</small>
      </Show>
    </fieldset>
  );
}

/** The chosen box's settings: who, what, how long. */
function BoxFields(props: {
  node: WorkflowNode;
  bots: BotProfile[];
  start: WorkflowStart;
  enabled: boolean;
  disabled: boolean;
  workflowId?: string;
  name: string;
  dirty: boolean;
  onChange: (patch: Partial<WorkflowNode>) => void;
  onStart: (start: WorkflowStart) => void;
  onEnabled: (enabled: boolean) => void;
  onOpenCoworker: (botId: string) => void;
  blanks: WorkflowBlank[] | undefined;
}): JSX.Element {
  const kind = () => BOX_KINDS[props.node.type];
  const textLabel = () => {
    switch (props.node.type) {
      case "end":
        return t("wfEndNote");
      case "coworker":
        return t("wfInstruction");
      case "phone":
        return t("wfPhoneLine");
      case "note":
        return t("wfNoteText");
      case "email":
        return t("wfEmailText");
      default:
        return t("wfQuestion");
    }
  };
  return (
    <fieldset class="wf-fields" disabled={props.disabled}>
      <legend class="wf-fields-legend" style={{ "--wfc-tone": TONE_COLOR[kind().tone] }}>
        <span class="wfc-chip" aria-hidden="true">
          <BoxIcon type={props.node.type} />
        </span>
        {t(kind().name as MessageKey)}
      </legend>
      <p class="wf-muted">{t(kind().hint as MessageKey)}</p>
      <Switch>
        <Match when={props.node.type === "start"}>
          <StartFields
            start={props.start}
            enabled={props.enabled}
            disabled={props.disabled}
            workflowId={props.workflowId}
            name={props.name}
            dirty={props.dirty}
            onStart={props.onStart}
            onEnabled={props.onEnabled}
          />
        </Match>
        <Match when={props.node.type === "coworker"}>
          <EachRow node={props.node} blanks={props.blanks} onChange={props.onChange} />
        </Match>
        <Match when={props.node.type === "wait"}>
          <label>
            <span>{t("wfWaitFor")}</span>
            <span class="wf-wait">
              <input
                type="number"
                min="1"
                max={props.node.unit === "hours" ? 168 : 10080}
                value={props.node.amount ?? 30}
                onChange={(event) => {
                  const amount = Math.max(1, Math.round(Number(event.currentTarget.value) || 1));
                  props.onChange({ amount });
                }}
              />
              <select
                value={props.node.unit ?? "minutes"}
                aria-label={t("wfWaitFor")}
                onChange={(event) =>
                  props.onChange({ unit: event.currentTarget.value as "minutes" | "hours" })
                }
              >
                <option value="minutes">{t("wfMinutes")}</option>
                <option value="hours">{t("wfHours")}</option>
              </select>
            </span>
          </label>
        </Match>
      </Switch>
      <Show when={props.node.type === "coworker" || props.node.type === "if"}>
        <label>
          <span>{props.node.type === "if" ? t("wfWhoDecides") : t("wfWho")}</span>
          <select
            value={props.node.botId ?? ""}
            onChange={(event) => props.onChange({ botId: event.currentTarget.value || undefined })}
          >
            <Show
              when={props.node.type === "if"}
              fallback={<option value="">{t("wfChoose")}</option>}
            >
              <option value="">{t("wfTeamLead")}</option>
            </Show>
            <For each={props.bots}>
              {(bot) => (
                <option value={bot.id}>
                  {bot.name}
                  {bot.role ? ` · ${bot.role}` : ""}
                </option>
              )}
            </For>
          </select>
        </label>
        <Show when={props.node.type === "coworker" ? props.node.botId : undefined}>
          {(botId) => (
            <button type="button" class="link-button" onClick={() => props.onOpenCoworker(botId())}>
              {t("wfOpenChat")}
            </button>
          )}
        </Show>
      </Show>
      <Show when={props.node.type !== "start" && props.node.type !== "wait" && !props.node.output}>
        <label>
          <span>{textLabel()}</span>
          <textarea
            id={BOX_TEXT_ID}
            rows={props.node.type === "note" ? 6 : 5}
            value={props.node.text ?? ""}
            placeholder={
              props.node.type === "coworker"
                ? t("wfInstructionHint")
                : props.node.type === "email"
                  ? t("wfEmailTextHint")
                  : undefined
            }
            onChange={(event) => props.onChange({ text: event.currentTarget.value })}
          />
        </label>
      </Show>
      <Show when={props.node.output}>
        {(output) => (
          <p class="wf-muted">{t(output() === "telegram" ? "wfOutputTelegram" : "wfOutputFile")}</p>
        )}
      </Show>
    </fieldset>
  );
}
