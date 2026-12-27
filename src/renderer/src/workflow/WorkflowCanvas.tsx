import {
  Background,
  BaseEdge,
  Controls,
  createEdgeStore,
  createNodeStore,
  type Edge,
  EdgeLabelRenderer,
  type EdgeProps,
  getBezierPath,
  Handle,
  MiniMap,
  type Node,
  type NodeProps,
  SolidFlow,
  SolidFlowProvider,
  useNodesInitialized,
  useSolidFlow,
} from "@dschz/solid-flow";
import "@dschz/solid-flow/styles";
import {
  createContext,
  createEffect,
  createMemo,
  createSignal,
  For,
  type JSX,
  on,
  onCleanup,
  onMount,
  Show,
  useContext,
} from "solid-js";
import { produce, type SetStoreFunction } from "solid-js/store";
import { Portal } from "solid-js/web";
import type { ApprovalRequest } from "../../../shared/ipc";
import {
  isBranching,
  type WorkflowBranch,
  type WorkflowEdge,
  type WorkflowNode,
  type WorkflowRunStep,
  type WorkflowStart,
} from "../../../shared/workflow-graph";
import { AgentAvatar } from "../components/AgentAvatar";
import { useDismiss } from "../components/ui/floating";
import type { BotProfile } from "../data";
import { type MessageKey, t } from "../i18n";
import {
  ADD_ORDER,
  type AddableType,
  arrowState,
  BOX_KINDS,
  cloneBoxes,
  freshId,
  hasInput,
  hasOutput,
  type LinkProblem,
  linkProblem,
  TONE_COLOR,
} from "./canvas-model";
import { BoxIcon } from "./icons";
import "./workflow-canvas.css";

export interface CanvasGraph {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface WorkflowCanvasProps {
  graph: CanvasGraph;
  /** Changes the key to start fresh (another workflow was opened): the view fits again. */
  graphKey: string;
  bots: BotProfile[];
  start: WorkflowStart;
  workflowName: string;
  steps: Map<string, WorkflowRunStep & { index: number }>;
  running: boolean;
  problemIds: ReadonlySet<string>;
  selectedId: string | null;
  approvals: ApprovalRequest[];
  onChange: (next: CanvasGraph) => void;
  onSelect: (nodeId: string | null) => void;
  onDeleted: (count: number, name: string) => void;
  onDecide?: (approvalId: string, decision: "approved" | "rejected") => void;
  onOpenReply?: (nodeId: string) => void;
}

type BoxData = { box: WorkflowNode };
type FlowNode = Node<BoxData, "wf">;
type FlowEdge = Edge<{ label?: WorkflowBranch }, "wf">;

interface CanvasContext {
  props: WorkflowCanvasProps;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
}

const Ctx = createContext<CanvasContext>();
const useCanvas = () => useContext(Ctx) as CanvasContext;

const LINK_TEXT: Record<LinkProblem, MessageKey> = {
  self: "wfLinkSelf",
  "into-start": "wfLinkIntoStart",
  "out-of-end": "wfLinkOutOfEnd",
  note: "wfLinkNote",
  twice: "wfLinkTwice",
  loop: "wfLinkLoop",
};

const STATUS_TEXT: Record<WorkflowRunStep["status"], MessageKey> = {
  waiting: "wfBoxWaiting",
  running: "wfBoxRunning",
  done: "wfBoxDone",
  failed: "wfBoxFailed",
};

function toFlowNode(box: WorkflowNode, keep?: FlowNode): FlowNode {
  return {
    ...(keep ?? {}),
    id: box.id,
    type: "wf",
    position: { x: box.x, y: box.y },
    data: { box },
    deletable: box.type !== "start",
    ...(keep?.selected ? { selected: true } : {}),
  } as FlowNode;
}

function toFlowEdge(edge: WorkflowEdge, keep?: FlowEdge): FlowEdge {
  return {
    ...(keep ?? {}),
    id: edge.id,
    type: "wf",
    source: edge.from,
    target: edge.to,
    sourceHandle: edge.label ?? "out",
    targetHandle: "in",
    data: edge.label ? { label: edge.label } : {},
  } as FlowEdge;
}

function waitLine(box: WorkflowNode): string {
  return `${box.amount ?? 0} ${t(box.unit === "hours" ? "wfHours" : "wfMinutes")}`;
}

export const START_TEXT: Record<WorkflowStart["mode"], MessageKey> = {
  manual: "wfStartManual",
  schedule: "wfStartSchedule",
  board: "wfStartBoard",
  webhook: "wfStartWebhook",
  telegram: "wfStartTelegram",
  email: "wfStartEmail",
  routine: "wfStartRoutine",
};

function startLine(start: WorkflowStart): string {
  return t(START_TEXT[start.mode]);
}

/**
 * Where the camera starts, from the boxes' saved places, so the drawing is on screen at once
 * (the exact fit follows when the boxes are measured). Card size and panel width are estimates.
 */
function firstView(boxes: WorkflowNode[]): { x: number; y: number; zoom: number } {
  if (boxes.length === 0) return { x: 0, y: 0, zoom: 1 };
  const xs = boxes.map((box) => box.x);
  const ys = boxes.map((box) => box.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left + 256;
  const height = Math.max(...ys) - top + 130;
  const viewW = Math.max(400, window.innerWidth - 640);
  const viewH = Math.max(300, window.innerHeight - 200);
  const zoom = Math.max(0.72, Math.min(1, (viewW * 0.85) / width, (viewH * 0.85) / height));
  const x = width * zoom < viewW ? (viewW - width * zoom) / 2 - left * zoom : 48 - left * zoom;
  return { x, y: (viewH - height * zoom) / 2 - top * zoom, zoom };
}

/** The ring in a card's corner: empty, turning, ticked or crossed. */
function StatusRing(props: { status?: WorkflowRunStep["status"] }) {
  return (
    <span
      class={`wfc-ring wfc-ring-${props.status ?? "none"}`}
      role="img"
      aria-label={props.status ? t(STATUS_TEXT[props.status]) : t("wfNotRunYet")}
    >
      <Show when={props.status === "done"}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4.2 8.4l2.4 2.3 5-5.2" />
        </svg>
      </Show>
      <Show when={props.status === "failed"}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M5.2 5.2l5.6 5.6M10.8 5.2l-5.6 5.6" />
        </svg>
      </Show>
    </span>
  );
}

/** One box on the canvas: a small card with who or what, the words, and how it went. */
function BoxCard(props: NodeProps<BoxData, "wf">) {
  const canvas = useCanvas();
  const box = () => props.data.box;
  const kind = () => BOX_KINDS[box().type];
  const bot = () => canvas.props.bots.find((candidate) => candidate.id === box().botId);
  const step = () => canvas.props.steps.get(box().id);
  const problem = () => canvas.props.problemIds.has(box().id);
  const approval = () => {
    if (box().type !== "ask" || step()?.status !== "waiting") return null;
    const question = (box().text ?? "").trim().slice(0, 200);
    return (
      canvas.props.approvals.find(
        (request) =>
          request.status === "pending" &&
          request.provenance?.kind === "routine" &&
          request.provenance.label === canvas.props.workflowName.slice(0, 80) &&
          request.title === question,
      ) ?? null
    );
  };
  const title = () => {
    const own = box().title?.trim();
    if (own) return own;
    if (box().type === "coworker") return bot()?.name ?? t("wfChoose");
    if (box().type === "if") {
      const decider = bot()?.name ?? t("wfTeamLead");
      return `${t(kind().name as MessageKey)} · ${decider}`;
    }
    return t(kind().name as MessageKey);
  };
  const body = () => {
    if (box().type === "start") return startLine(canvas.props.start);
    if (box().type === "wait") return waitLine(box());
    if (box().type === "email") {
      const to =
        box().to?.trim() || (canvas.props.start.mode === "email" ? t("wfEmailSender") : "");
      return to ? `${t("wfEmailTo")} ${to}` : "";
    }
    return box().text?.trim() ?? "";
  };
  const empty = () =>
    !body() && box().type !== "end" && box().type !== "phone" && box().type !== "note";

  return (
    <div
      class={`wfc-card wfc-${box().type} wfc-tone-${kind().tone}`}
      classList={{
        "wfc-selected": props.selected,
        "wfc-problem": problem(),
        "wfc-off": !!box().disabled,
        [`wfc-status-${step()?.status ?? "none"}`]: !!step(),
        "wfc-skipped": !step() && canvas.props.steps.size > 0 && !canvas.props.running,
      }}
      style={{ "--wfc-tone": TONE_COLOR[kind().tone] }}
    >
      <Show when={props.selected && box().type !== "start" && !canvas.props.running}>
        <div class="wfc-toolbar nodrag" role="toolbar" aria-label={t("wfBoxTools")}>
          <button
            type="button"
            title={t("wfDuplicate")}
            aria-label={t("wfDuplicate")}
            onClick={() => canvas.duplicate(box().id)}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <rect x="5" y="5" width="8" height="8" rx="2" />
              <path d="M3 10.5V4.5A1.5 1.5 0 0 1 4.5 3h6" />
            </svg>
          </button>
          <button
            type="button"
            class="wfc-danger"
            title={t("wfDeleteBox")}
            aria-label={t("wfDeleteBox")}
            onClick={(event) => {
              // The box is gone after this: the click must not go on to select it (57).
              event.stopPropagation();
              canvas.remove(box().id);
            }}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3.5 4.5h9M6.5 4.5V3h3v1.5M5 4.5l.6 8.5h4.8l.6-8.5" />
            </svg>
          </button>
        </div>
      </Show>

      <Show when={hasInput(box().type)}>
        <Handle type="target" position="left" id="in" class="wfc-port wfc-port-in" />
      </Show>

      <div class="wfc-head">
        <Show
          when={box().type === "coworker" && bot()}
          fallback={
            <span class="wfc-chip" aria-hidden="true">
              <BoxIcon type={box().type} />
            </span>
          }
        >
          {(member) => <AgentAvatar bot={member()} class="wfc-avatar" />}
        </Show>
        <span class="wfc-title">
          <strong>{title()}</strong>
          <Show when={box().type === "coworker" && bot()?.role}>
            <small>{bot()?.role}</small>
          </Show>
        </span>
        <Show when={box().disabled}>
          <span class="wfc-off-tag">{t("wfOffTag")}</span>
        </Show>
        <Show when={box().pinned !== undefined && !box().disabled}>
          <span class="wfc-pin-tag" title={t("wfPinnedTitle")}>
            {t("wfPinnedTag")}
          </span>
        </Show>
        <Show when={box().type !== "note"}>
          <StatusRing status={step()?.status} />
        </Show>
      </div>

      <Show when={!empty()} fallback={<p class="wfc-body wfc-placeholder">{t("wfWriteHere")}</p>}>
        <p class="wfc-body">{body()}</p>
      </Show>

      <Show when={approval()}>
        {(request) => (
          <div class="wfc-approve nodrag">
            <button
              type="button"
              class="wfc-yes"
              onClick={() => canvas.props.onDecide?.(request().id, "approved")}
            >
              {t("wfYes")}
            </button>
            <button
              type="button"
              class="wfc-no"
              onClick={() => canvas.props.onDecide?.(request().id, "rejected")}
            >
              {t("wfNo")}
            </button>
          </div>
        )}
      </Show>

      <Show when={step()?.result && box().type !== "start"}>
        <button
          type="button"
          class="wfc-result nodrag"
          disabled={!step()?.hasReply}
          onClick={() => canvas.props.onOpenReply?.(box().id)}
        >
          <span class="sr-only">{t("wfResultLabel")}: </span>
          {step()?.result}
        </button>
      </Show>

      <Show when={problem() && !step()}>
        <span class="wfc-flag" role="img" aria-label={t("wfNeedsFix")}>
          !
        </span>
      </Show>

      <Show when={hasOutput(box().type)}>
        <Show
          when={isBranching(box().type)}
          fallback={
            <Handle type="source" position="right" id="out" class="wfc-port wfc-port-out" />
          }
        >
          <Handle type="source" position="right" id="yes" class="wfc-port wfc-port-yes">
            <span class="wfc-port-label">{t("wfYes")}</span>
          </Handle>
          <Handle type="source" position="right" id="no" class="wfc-port wfc-port-no">
            <span class="wfc-port-label">{t("wfNo")}</span>
          </Handle>
        </Show>
      </Show>
    </div>
  );
}

/** An arrow: dashed while idle, moving while work flows along it, solid once delivered. */
function Arrow(props: EdgeProps<{ label?: WorkflowBranch }, "wf">) {
  const canvas = useCanvas();
  const geometry = createMemo(() =>
    getBezierPath({
      sourceX: props.sourceX,
      sourceY: props.sourceY,
      targetX: props.targetX,
      targetY: props.targetY,
      sourcePosition: props.sourcePosition,
      targetPosition: props.targetPosition,
    }),
  );
  const state = () =>
    arrowState(
      { id: props.id, from: props.source, to: props.target, label: props.data?.label },
      canvas.props.steps,
      canvas.props.running,
    );
  const removeArrow = (event: MouseEvent) => {
    // The arrow is gone after this: the click must not go on to select it (74, as 57 for boxes).
    event.stopPropagation();
    const graph = canvas.props.graph;
    canvas.props.onChange({ ...graph, edges: graph.edges.filter((edge) => edge.id !== props.id) });
  };
  return (
    <>
      <BaseEdge
        path={geometry()[0]}
        class={`wfc-arrow wfc-arrow-${state()} ${props.data?.label ? `wfc-arrow-${props.data.label}` : ""} ${props.selected ? "wfc-arrow-selected" : ""}`}
        interactionWidth={18}
      />
      <EdgeLabelRenderer>
        <div
          class="wfc-arrow-tag nodrag nopan"
          style={{
            transform: `translate(-50%, -50%) translate(${geometry()[1]}px, ${geometry()[2]}px)`,
          }}
        >
          <Show when={props.selected && !canvas.props.running}>
            <button
              type="button"
              class="wfc-arrow-delete"
              aria-label={t("wfDeleteArrow")}
              title={t("wfDeleteArrow")}
              onClick={removeArrow}
            >
              ×
            </button>
          </Show>
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

interface AddRequest {
  /** Where on screen the menu opens. */
  clientX: number;
  clientY: number;
  /** Where in the drawing the new box goes. */
  flowX: number;
  flowY: number;
  /** An arrow drawn to empty paper: the new box is joined to it. */
  link?: { from: string; label?: WorkflowBranch };
}

/** The Add menu: every kind of box with what it does, filtered as you type. */
function AddMenu(props: {
  at: AddRequest;
  host: HTMLElement | undefined;
  onPick: (type: AddableType) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = createSignal("");
  const [active, setActive] = createSignal(0);
  let input: HTMLInputElement | undefined;
  const choices = createMemo(() => {
    const words = query().trim().toLowerCase();
    return ADD_ORDER.filter((type) => {
      if (props.at.link && type === "note") return false;
      if (!words) return true;
      const kind = BOX_KINDS[type];
      return `${t(kind.name as MessageKey)} ${t(kind.hint as MessageKey)}`
        .toLowerCase()
        .includes(words);
    });
  });
  // Drawn at the end of the page so the details panel never covers it; it stays in the window.
  const place = (): JSX.CSSProperties => ({
    position: "fixed",
    "z-index": "300",
    left: `${Math.max(8, Math.min(props.at.clientX, window.innerWidth - 308))}px`,
    top: `${Math.max(8, Math.min(props.at.clientY, window.innerHeight - 368))}px`,
  });
  let menuBox: HTMLDivElement | undefined;
  const opener = document.activeElement;
  useDismiss({
    surface: () => menuBox,
    // Its own button stays its own; a press anywhere else (canvas, details panel) closes it.
    keep: () => (opener instanceof HTMLButtonElement ? opener : null),
    returnTo: () => opener,
    onClose: () => props.onClose(),
  });
  onMount(() => input?.focus());
  return (
    <Portal>
      <div
        ref={menuBox}
        class="wfc-add-menu nodrag nopan nowheel"
        style={place()}
        role="dialog"
        aria-label={t("wfAddLabel")}
      >
        <input
          ref={input}
          class="wfc-add-search"
          placeholder={t("wfAddSearch")}
          aria-label={t("wfAddSearch")}
          value={query()}
          onInput={(event) => {
            setQuery(event.currentTarget.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") props.onClose();
            else if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((index) => Math.min(index + 1, choices().length - 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => Math.max(index - 1, 0));
            } else if (event.key === "Enter") {
              const pick = choices()[active()];
              if (pick) props.onPick(pick);
            }
          }}
        />
        <ul aria-label={t("wfAddLabel")}>
          <For each={choices()} fallback={<li class="wfc-add-none">{t("wfNoMatch")}</li>}>
            {(type, index) => {
              const kind = BOX_KINDS[type];
              return (
                <li>
                  <button
                    type="button"
                    classList={{ "wfc-add-active": index() === active() }}
                    aria-current={index() === active() ? "true" : undefined}
                    style={{ "--wfc-tone": TONE_COLOR[kind.tone] }}
                    onMouseEnter={() => setActive(index())}
                    onClick={() => props.onPick(type)}
                  >
                    <span class="wfc-chip" aria-hidden="true">
                      <BoxIcon type={type} />
                    </span>
                    <span>
                      <strong>{t(kind.name as MessageKey)}</strong>
                      <small>{t(kind.hint as MessageKey)}</small>
                    </span>
                  </button>
                </li>
              );
            }}
          </For>
        </ul>
      </div>
    </Portal>
  );
}

function Flow(props: WorkflowCanvasProps & { addRequest?: number; fitRequest?: number }) {
  const flow = useSolidFlow();
  // solid-flow types its stores by a node-type map; our one custom box type is simpler to name
  // directly, so the stores are read and written as plain lists of our own node and arrow shapes.
  const [nodeStore, setNodeStore] = createNodeStore(
    props.graph.nodes.map((box) => toFlowNode(box)) as never[],
  );
  const [edgeStore, setEdgeStore] = createEdgeStore(
    props.graph.edges.map((edge) => toFlowEdge(edge)) as never[],
  );
  const nodes = nodeStore as unknown as FlowNode[];
  const edges = edgeStore as unknown as FlowEdge[];
  const setNodes = setNodeStore as unknown as SetStoreFunction<FlowNode[]>;
  const setEdges = setEdgeStore as unknown as SetStoreFunction<FlowEdge[]>;
  const [menu, setMenu] = createSignal<AddRequest | null>(null);
  const [hint, setHint] = createSignal<string | null>(null);
  let host: HTMLDivElement | undefined;
  let hintTimer: ReturnType<typeof setTimeout> | undefined;

  const showHint = (text: string) => {
    setHint(text);
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => setHint(null), 2600);
  };
  onCleanup(() => clearTimeout(hintTimer));

  // The drawing is the truth: whenever it changes (an edit, undo, another workflow), the
  // canvas follows, keeping what the canvas itself knows (sizes, what is selected).
  createEffect(
    on(
      () => props.graph,
      (graph) => {
        const keepNodes = new Map(nodes.map((node) => [node.id, node]));
        const keepEdges = new Map(edges.map((edge) => [edge.id, edge]));
        setNodes(graph.nodes.map((box) => toFlowNode(box, keepNodes.get(box.id))));
        setEdges(graph.edges.map((edge) => toFlowEdge(edge, keepEdges.get(edge.id))));
      },
      { defer: true },
    ),
  );

  // Show the whole workflow, but never so small that the cards cannot be read: a long one
  // starts readable at its left end (Start) and the rest is a scroll away.
  // Never under 0.9x at the start; with 13.5 px card text that reads at 12 px or more (owner, 18 Dec).
  const READABLE = 0.9;
  const fitNicely = async () => {
    // A small flow fills the view (owner, 18 Dec: tiny drawing in a huge canvas): up to 1.35x.
    await flow.fitView({ padding: 0.15, maxZoom: 1.35 });
    if (flow.getViewport().zoom >= READABLE || !host || nodes.length === 0) return;
    const bounds = flow.getNodesBounds(nodes);
    // It fits at 1x with a small margin: centre it whole (owner, 18 Dec: the End box was cut).
    if (
      bounds.width * READABLE + 16 <= host.clientWidth &&
      bounds.height * READABLE + 16 <= host.clientHeight
    ) {
      void flow.setViewport({
        x: (host.clientWidth - bounds.width * READABLE) / 2 - bounds.x * READABLE,
        y: (host.clientHeight - bounds.height * READABLE) / 2 - bounds.y * READABLE,
        zoom: READABLE,
      });
      return;
    }
    void flow.setViewport({
      x: 48 - bounds.x * READABLE,
      y: host.clientHeight / 2 - (bounds.y + bounds.height / 2) * READABLE,
      zoom: READABLE,
    });
  };

  // First view: wait until every box has been measured, then fit.
  const measured = useNodesInitialized();
  createEffect(
    on(measured, (ready) => {
      if (ready) requestAnimationFrame(() => void fitNicely());
    }),
  );

  // The 1 key: show all of it again.
  createEffect(
    on(
      () => props.fitRequest,
      () => void fitNicely(),
      { defer: true },
    ),
  );

  // Another workflow opened: show all of it.
  createEffect(
    on(
      () => props.graphKey,
      () => setTimeout(() => void fitNicely(), 80),
      { defer: true },
    ),
  );

  createEffect(
    on(
      () => props.selectedId,
      (id) => {
        setNodes(
          produce((list: FlowNode[]) => {
            for (const node of list) {
              const chosen = node.id === id;
              if (!!node.selected !== chosen) node.selected = chosen;
            }
          }),
        );
      },
      { defer: true },
    ),
  );

  const commit = (next: CanvasGraph) => props.onChange(next);

  const positionsFromCanvas = (): WorkflowNode[] =>
    props.graph.nodes.map((box) => {
      const live = nodes.find((node) => node.id === box.id);
      return live
        ? { ...box, x: Math.round(live.position.x), y: Math.round(live.position.y) }
        : box;
    });

  const addBox = (type: AddableType, at: AddRequest) => {
    const id = freshId("n");
    const box: WorkflowNode = {
      id,
      type,
      x: Math.round(at.flowX),
      y: Math.round(at.flowY),
      ...(type === "coworker" && props.bots[0] ? { botId: props.bots[0].id } : {}),
      ...(type === "wait" ? { amount: 30, unit: "minutes" as const } : {}),
    };
    const next: CanvasGraph = {
      nodes: [...positionsFromCanvas(), box],
      edges: [...props.graph.edges],
    };
    if (at.link) {
      next.edges.push({
        id: freshId("e"),
        from: at.link.from,
        to: id,
        ...(at.link.label ? { label: at.link.label } : {}),
      });
    }
    commit(next);
    setMenu(null);
    props.onSelect(id);
  };

  const duplicate = (id: string) => {
    const copy = cloneBoxes(positionsFromCanvas(), props.graph.edges, new Set([id]));
    if (copy.nodes.length === 0) return;
    commit({
      nodes: [...positionsFromCanvas(), ...copy.nodes],
      edges: [...props.graph.edges, ...copy.edges],
    });
    props.onSelect(copy.nodes[0]?.id ?? null);
  };

  const removeIds = (ids: Set<string>) => {
    const gone = props.graph.nodes.filter((box) => ids.has(box.id) && box.type !== "start");
    if (gone.length === 0) return;
    const goneIds = new Set(gone.map((box) => box.id));
    commit({
      nodes: positionsFromCanvas().filter((box) => !goneIds.has(box.id)),
      edges: props.graph.edges.filter((edge) => !goneIds.has(edge.from) && !goneIds.has(edge.to)),
    });
    const first = gone[0] as WorkflowNode;
    const name =
      first.type === "coworker"
        ? (props.bots.find((bot) => bot.id === first.botId)?.name ??
          t(BOX_KINDS[first.type].name as MessageKey))
        : t(BOX_KINDS[first.type].name as MessageKey);
    props.onDeleted(gone.length, name);
    props.onSelect(null);
  };

  const context: CanvasContext = {
    props,
    duplicate,
    remove: (id) => removeIds(new Set([id])),
  };

  /** Opens the Add menu at the middle of what is on screen. */
  const openAddAtCentre = () => {
    const box = host?.getBoundingClientRect();
    if (!box) return;
    const clientX = box.left + box.width / 2 - 140;
    const clientY = box.top + box.height / 3;
    const flowAt = flow.screenToFlowPosition({
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
    });
    setMenu({ clientX, clientY, flowX: flowAt.x - 120, flowY: flowAt.y - 52 });
  };

  createEffect(
    on(
      () => props.addRequest,
      () => openAddAtCentre(),
      { defer: true },
    ),
  );

  // Copy and paste of the chosen boxes, inside one workflow or across two.
  const onKey = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (target && (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable))
      return;
    if (!host?.contains(document.activeElement) && document.activeElement !== document.body) return;
    const mod = event.ctrlKey || event.metaKey;
    if (!mod || props.running) return;
    const chosen = new Set(nodes.filter((node) => node.selected).map((node) => node.id));
    const key = event.key.toLowerCase();
    if (key === "c" && chosen.size > 0) {
      clipboard = cloneBoxes(positionsFromCanvas(), props.graph.edges, chosen, 0);
    } else if (key === "v" && clipboard) {
      event.preventDefault();
      const paste = cloneBoxes(
        clipboard.nodes,
        clipboard.edges,
        new Set(clipboard.nodes.map((box) => box.id)),
        48,
      );
      commit({
        nodes: [...positionsFromCanvas(), ...paste.nodes],
        edges: [...props.graph.edges, ...paste.edges],
      });
      clipboard = paste;
    } else if (key === "d" && chosen.size === 1) {
      event.preventDefault();
      duplicate([...chosen][0] as string);
    }
  };
  onMount(() => window.addEventListener("keydown", onKey));
  onCleanup(() => window.removeEventListener("keydown", onKey));

  return (
    <Ctx.Provider value={context}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: double-click on empty paper opens the Add menu; the toolbar's Add button does the same from the keyboard */}
      <div
        class="wfc-host"
        ref={host}
        onDblClick={(event) => {
          if (props.running) return;
          const target = event.target as HTMLElement;
          if (!target.closest(".solid-flow__pane") || target.closest(".solid-flow__node")) return;
          const at = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY });
          setMenu({
            clientX: event.clientX,
            clientY: event.clientY,
            flowX: at.x - 120,
            flowY: at.y - 52,
          });
        }}
      >
        <SolidFlow
          nodes={nodeStore}
          edges={edgeStore}
          nodeTypes={{ wf: BoxCard }}
          edgeTypes={{ wf: Arrow }}
          fitViewOptions={{ padding: 0.2, maxZoom: 1.35 }}
          initialViewport={firstView(props.graph.nodes)}
          minZoom={0.25}
          maxZoom={1.75}
          zoomOnDoubleClick={false}
          snapGrid={[8, 8]}
          nodesDraggable={!props.running}
          nodesConnectable={!props.running}
          deleteKey={props.running ? null : ["Delete", "Backspace"]}
          connectionRadius={28}
          proOptions={{ hideAttribution: true }}
          defaultEdgeOptions={{ type: "wf" }}
          isValidConnection={(connection) => {
            const label =
              connection.sourceHandle === "yes" || connection.sourceHandle === "no"
                ? (connection.sourceHandle as WorkflowBranch)
                : undefined;
            return (
              linkProblem(
                props.graph.nodes,
                props.graph.edges,
                connection.source,
                connection.target,
                label,
              ) === null
            );
          }}
          onConnect={(connection) => {
            const label =
              connection.sourceHandle === "yes" || connection.sourceHandle === "no"
                ? (connection.sourceHandle as WorkflowBranch)
                : undefined;
            commit({
              nodes: positionsFromCanvas(),
              edges: [
                ...props.graph.edges,
                {
                  id: freshId("e"),
                  from: connection.source,
                  to: connection.target,
                  ...(label ? { label } : {}),
                },
              ],
            });
          }}
          onConnectEnd={(event, state) => {
            if (state.isValid || !state.fromNode) return;
            const from = state.fromNode.id;
            const handle = state.fromHandle?.id;
            const label =
              handle === "yes" || handle === "no" ? (handle as WorkflowBranch) : undefined;
            if (state.toNode) {
              const problem = linkProblem(
                props.graph.nodes,
                props.graph.edges,
                from,
                state.toNode.id,
                label,
              );
              if (problem) showHint(t(LINK_TEXT[problem]));
              return;
            }
            // Dropped on empty paper: offer a new box there, already joined.
            const point = "changedTouches" in event ? event.changedTouches[0] : event;
            if (!point) return;
            const at = flow.screenToFlowPosition({ x: point.clientX, y: point.clientY });
            setMenu({
              clientX: point.clientX,
              clientY: point.clientY,
              flowX: at.x,
              flowY: at.y - 52,
              link: { from, ...(label ? { label } : {}) },
            });
          }}
          onNodeDragStop={() => commit({ nodes: positionsFromCanvas(), edges: props.graph.edges })}
          onBeforeDelete={async ({ nodes: goingNodes, edges: goingEdges }) => ({
            nodes: goingNodes.filter(
              (node) => (node.data as unknown as BoxData).box.type !== "start",
            ),
            edges: goingEdges,
          })}
          onDelete={({ nodes: goneNodes, edges: goneEdges }) => {
            if (goneNodes.length > 0) {
              removeIds(new Set(goneNodes.map((node) => node.id)));
              return;
            }
            const gone = new Set(goneEdges.map((edge) => edge.id));
            if (gone.size > 0) {
              commit({
                nodes: positionsFromCanvas(),
                edges: props.graph.edges.filter((edge) => !gone.has(edge.id)),
              });
            }
          }}
          onSelectionChange={({ nodes: chosen }) => {
            const id = chosen.length === 1 ? (chosen[0]?.id ?? null) : null;
            if (id !== props.selectedId) props.onSelect(id);
          }}
          onPaneClick={() => setMenu(null)}
        >
          <Background variant="dots" gap={20} size={1.4} patternColor="var(--wfc-dot)" />
          <Controls position="bottom-left" showLock={false} />
          {/* The overview map only for a flow too big to see at once. */}
          <Show when={nodes.length > 6}>
            <MiniMap
              position="bottom-right"
              width={168}
              height={108}
              pannable
              zoomable
              nodeBorderRadius={6}
              nodeColor={(node: FlowNode) => TONE_COLOR[BOX_KINDS[node.data.box.type].tone]}
              maskColor="rgba(246, 242, 234, 0.72)"
              ariaLabel={t("wfMinimap")}
            />
          </Show>
        </SolidFlow>
        <Show when={hint()}>
          <p class="wfc-hint" role="status">
            {hint()}
          </p>
        </Show>
        <Show when={menu()}>
          {(at) => (
            <AddMenu
              at={at()}
              host={host}
              onPick={(type) => addBox(type, at())}
              onClose={() => setMenu(null)}
            />
          )}
        </Show>
      </div>
    </Ctx.Provider>
  );
}

let clipboard: CanvasGraph | null = null;

/**
 * The workflow drawing: an endless sheet of paper with small cards joined by arrows. Drag a
 * card to move it, drag from a dot to another card to join them (or to empty paper to add a new
 * card there), scroll to zoom. While it runs, the cards and arrows show how far the work is.
 */
export function WorkflowCanvas(
  props: WorkflowCanvasProps & { addRequest?: number; fitRequest?: number },
) {
  return (
    <SolidFlowProvider>
      <Flow {...props} />
    </SolidFlowProvider>
  );
}
