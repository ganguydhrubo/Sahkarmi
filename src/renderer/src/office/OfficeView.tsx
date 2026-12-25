import {
  type Accessor,
  createEffect,
  createMemo,
  createSignal,
  ErrorBoundary,
  For,
  onCleanup,
  onMount,
  Show,
} from "solid-js";
import type { ApprovalRequest, CoworkerStatus, QueueSnapshot } from "../../../shared/ipc";
import { WorkSwitch } from "../components/WorkSwitch";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { JOB_DONE_EVENT, takeFirstLight } from "../job-done";
import { lightLook } from "../light-way";
import { officeCalm, theme } from "../preferences";
import type { TeamWork } from "../team-work";
import { type Box, type CrewMember, createOffice, type OfficeEngine } from "./engine";
import { fitMiniature, fitOffice, layoutOffice, type OfficeLayout } from "./layout";
import type { AppStatus } from "./machine";
import { OfficePeek } from "./OfficePeek";
import { type DeliveryMemory, finishedToday, readNews } from "./office-data";
import { drawRoomSides, WHITEBOARD_BOX } from "./room";
import "./office.css";
import type { WorkflowGraphsState } from "../../../shared/workflow-graph";
import { workflowHandoffs } from "./workflow-handoff";

export interface OfficeViewProps {
  bots: BotProfile[];
  statuses: Record<string, CoworkerStatus | undefined>;
  /** What each working coworker is doing right now (the same line the sidebar shows). */
  work: Record<string, TeamWork | undefined>;
  approvals: ApprovalRequest[];
  queues: Record<string, QueueSnapshot | undefined>;
  onOpenCoworker: (botId: string) => void;
  /** OK or No for a request, from the quick look (the same call the Approvals screen makes). */
  onDecide: (approvalId: string, decision: "approved" | "rejected", note: string) => Promise<void>;
  /** A short message from the quick look; true when it was handed to the coworker. */
  onSendMessage: (botId: string, text: string) => Promise<boolean>;
  /** The whiteboard and the Office | Board switch open the Board. */
  onOpenBoard?: () => void;
  onOpenWorkflow?: () => void;
}

/** A media query as a signal; the listener is removed with the component. */
function mediaSignal(query: string): Accessor<boolean> {
  const list = typeof window.matchMedia === "function" ? window.matchMedia(query) : null;
  const [matches, setMatches] = createSignal(list?.matches ?? false);
  if (list?.addEventListener) {
    const update = (event: MediaQueryListEvent) => setMatches(event.matches);
    list.addEventListener("change", update);
    onCleanup(() => list.removeEventListener("change", update));
  }
  return matches;
}

function useDark(): Accessor<boolean> {
  const systemDark = mediaSignal("(prefers-color-scheme: dark)");
  return () => theme() === "dark" || (theme() === "system" && systemDark());
}

/** Less movement: the Office's own switch, or the computer's "reduce motion" setting. */
function useReducedMotion(): Accessor<boolean> {
  const system = mediaSignal("(prefers-reduced-motion: reduce)");
  return () => officeCalm() || system() || lightLook();
}

/**
 * Runs the office only while it can be seen: stops when the window is hidden or minimised,
 * and lets go of everything when the component goes away.
 */
function runWhileVisible(engine: OfficeEngine): void {
  const sync = () => engine.setActive(document.visibilityState !== "hidden");
  document.addEventListener("visibilitychange", sync);
  sync();
  onCleanup(() => {
    document.removeEventListener("visibilitychange", sync);
    engine.dispose();
  });
}

function appStatus(status: CoworkerStatus | undefined): AppStatus {
  return status === "working" || status === "waiting" || status === "error" ? status : "idle";
}

function CrashNote(props: { onRetry: () => void }) {
  return (
    <div class="office-crash" role="alert">
      <strong>{t("officeCrashTitle")}</strong>
      <p>{t("officeCrashBody")}</p>
      <button type="button" class="office-retry" onClick={props.onRetry}>
        {t("officeRetry")}
      </button>
    </div>
  );
}

function OfficeStage(props: OfficeViewProps) {
  let canvas: HTMLCanvasElement | undefined;
  let frame: HTMLDivElement | undefined;
  let engine: OfficeEngine | undefined;
  const dark = useDark();
  const reduced = useReducedMotion();
  const [failure, setFailure] = createSignal<unknown>(null);
  const [room, setRoom] = createSignal<OfficeLayout | null>(null);
  const [scale, setScale] = createSignal(2);
  const [pointed, setPointed] = createSignal<string | null>(null);
  const [pointedBox, setPointedBox] = createSignal<Box | null>(null);
  const [talking, setTalking] = createSignal(false);
  const [news, setNews] = createSignal("");
  /** The coworker whose quick look is open; the Office keeps running behind it. */
  const [peek, setPeek] = createSignal<string | null>(null);
  /** The quick look goes to the side away from the clicked desk. */
  const [peekSide, setPeekSide] = createSignal<"left" | "right">("right");
  /** Level with the top of the room, wherever the room sits in the frame. */
  const [peekTop, setPeekTop] = createSignal(16);
  /** The pointer is on the whiteboard (it opens the Board). */
  const [onBoard, setOnBoard] = createSignal(false);
  const atWhiteboard = (at: { x: number; y: number } | null) =>
    !!props.onOpenBoard &&
    !!at &&
    at.x >= WHITEBOARD_BOX.x &&
    at.x < WHITEBOARD_BOX.x + WHITEBOARD_BOX.w &&
    at.y >= WHITEBOARD_BOX.y &&
    at.y < WHITEBOARD_BOX.y + WHITEBOARD_BOX.h;
  // A failure inside a frame or a timer happens outside Solid; reading it here hands it to
  // the error boundary around the stage.
  createMemo(() => {
    const error = failure();
    if (error) throw error;
  });

  const pendingFor = (botId: string) =>
    props.approvals.find((approval) => approval.botId === botId && approval.status === "pending");

  function stateLine(bot: BotProfile, isTalking = false): string {
    const status = appStatus(props.statuses[bot.id]);
    if (status === "waiting") {
      const approval = pendingFor(bot.id);
      return approval ? `${t("officeStateWaiting")}: ${approval.title}` : t("officeStateWaiting");
    }
    if (isTalking) return t("officeStateTalking");
    if (status === "working") {
      const line = props.work[bot.id]?.line;
      return line ? `${t("officeStateWorking")}: ${line}` : t("officeStateWorking");
    }
    return status === "error" ? t("officeStateError") : t("officeStateIdle");
  }

  /** A click opens a quick look inside the Office instead of leaving it. */
  function open(botId: string): void {
    const area = engine?.boxOf(botId);
    const layout = room();
    setPeekSide(area && layout && (area.x + area.w / 2) / layout.width > 0.5 ? "left" : "right");
    const roomBox = frame?.querySelector(".office-room")?.getBoundingClientRect();
    const stageBox = frame?.parentElement?.getBoundingClientRect();
    if (roomBox && stageBox && roomBox.height > 0) {
      setPeekTop(Math.max(16, Math.round(roomBox.top - stageBox.top)));
    }
    setPeek(botId);
    engine?.setHighlight(botId);
  }

  function closePeek(): void {
    setPeek(null);
    engine?.setHighlight(pointed());
  }

  function point(botId: string | null, reveal = false): void {
    setPointed(botId);
    engine?.setHighlight(botId ?? peek());
    const area = botId ? (engine?.boxOf(botId) ?? null) : null;
    setPointedBox(area);
    setTalking(botId ? engine?.stateOf(botId)?.activity === "messaging" : false);
    if (reveal && area && frame && typeof frame.scrollTo === "function") {
      const top = area.y * scale() - frame.clientHeight / 2;
      frame.scrollTo({ top: Math.max(0, top) });
    }
  }

  const [lit, setLit] = createSignal(false);

  function roomPoint(event: MouseEvent): { x: number; y: number } | null {
    const layout = room();
    if (!canvas || !layout) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((event.clientX - rect.left) / rect.width) * layout.width,
      y: ((event.clientY - rect.top) / rect.height) * layout.height,
    };
  }

  function fitRoom(): void {
    if (!engine || !frame) return;
    const width = frame.clientWidth - 32;
    const height = frame.clientHeight - 32;
    if (width <= 0 || height <= 0) return;
    const next = fitOffice(props.bots.length, width, height);
    setScale(next.scale);
    engine.setDesksPerRow(next.desksPerRow);
    setRoom(engine.layout());
  }

  onMount(() => {
    if (!canvas) return;
    const office = createOffice(canvas, {
      reducedMotion: reduced(),
      dark: dark(),
      onError: setFailure,
    });
    engine = office;
    runWhileVisible(office);

    createEffect(() => {
      const crew: CrewMember[] = props.bots.map((bot) => ({
        id: bot.id,
        status: appStatus(props.statuses[bot.id]),
      }));
      office.setCrew(crew);
      fitRoom();
      setRoom(office.layout());
    });
    createEffect(() => office.setDark(dark()));
    createEffect(() => office.setReducedMotion(reduced()));

    let memory: DeliveryMemory | null = null;
    createEffect(() => {
      office.setFinished(finishedToday(props.queues, new Date()));
      const changes = readNews(memory, props.queues);
      memory = changes.memory;
      for (const message of changes.messages) office.say(message.from, message.to);
      for (const botId of changes.finished) {
        office.cheer(botId);
        const name = props.bots.find((bot) => bot.id === botId)?.name;
        if (name) setNews(t("officeFinishedNote", { name }));
      }
    });

    // Team projects announce a handoff between two coworkers; the Office only listens.
    // A running workflow carries its work from desk to desk the same way.
    let workflowSeen: Set<string> | null = null;
    const followWorkflows = (state: WorkflowGraphsState) => {
      const result = workflowHandoffs(workflowSeen ?? new Set(), state);
      // The first look only learns what already happened; walks are for passes from now on.
      if (workflowSeen) for (const pass of result.passes) office.say(pass.from, pass.to);
      workflowSeen = result.seen;
    };
    void window.sahkarmi?.workflows
      ?.list()
      .then(followWorkflows)
      .catch(() => undefined);
    const stopListening = window.sahkarmi?.agent?.onEvent?.((event) => {
      if (event.type === "orchestrator-handoff") {
        office.say(event.message.senderBotId, event.message.recipientBotId);
      } else if (event.type === "workflow-graphs-changed") {
        followWorkflows(event.state);
      }
    });
    const observer = frame ? new ResizeObserver(() => fitRoom()) : null;
    if (frame) observer?.observe(frame);
    // First light: the very first finished job on this PC lights the room up once.
    let lightTimer: ReturnType<typeof setTimeout> | undefined;
    const firstLight = () => {
      if (!takeFirstLight()) return;
      setLit(true);
      lightTimer = setTimeout(() => setLit(false), 2_400);
    };
    window.addEventListener(JOB_DONE_EVENT, firstLight);
    onCleanup(() => {
      window.removeEventListener(JOB_DONE_EVENT, firstLight);
      clearTimeout(lightTimer);
      stopListening?.();
      observer?.disconnect();
    });
  });

  const pointedBot = () => props.bots.find((bot) => bot.id === pointed());
  const peekBot = () => props.bots.find((bot) => bot.id === peek());
  const size = () => {
    const layout = room();
    return layout
      ? { width: `${layout.width * scale()}px`, height: `${layout.height * scale()}px` }
      : {};
  };
  const tipStyle = () => {
    const area = pointedBox();
    const layout = room();
    if (!area || !layout) return {};
    const width = layout.width * scale();
    const centre = (area.x + area.w / 2) * scale();
    const below = area.y * scale() < 96;
    return {
      left: `${Math.max(120, Math.min(width - 120, centre))}px`,
      top: `${(below ? area.y + area.h + 3 : area.y - 3) * scale()}px`,
      transform: below ? "translate(-50%, 0)" : "translate(-50%, -100%)",
    };
  };

  return (
    <div class="office-stage" classList={{ "office-calm": reduced(), "office-first-light": lit() }}>
      <div class="office-frame" ref={frame}>
        <div class="office-room" style={size()} data-scale={scale()}>
          <canvas
            ref={canvas}
            class="office-canvas"
            classList={{ "office-canvas-pointing": pointed() !== null || onBoard() }}
            title={onBoard() ? t("officeWhiteboardOpen") : undefined}
            role="img"
            aria-label={t("officeCanvasLabel", { count: String(props.bots.length) })}
            onMouseMove={(event) => {
              const at = roomPoint(event);
              const botId = at ? (engine?.hit(at.x, at.y) ?? null) : null;
              if (botId !== pointed()) point(botId);
              setOnBoard(!botId && atWhiteboard(at));
            }}
            onMouseLeave={() => {
              point(null);
              setOnBoard(false);
            }}
            onClick={(event) => {
              const at = roomPoint(event);
              const botId = at ? engine?.hit(at.x, at.y) : null;
              if (botId) open(botId);
              else if (atWhiteboard(at)) props.onOpenBoard?.();
            }}
          />
          <Show when={scale() >= 2 && room()}>
            {(layout) => (
              <For each={props.bots}>
                {(bot, index) => (
                  <Show when={layout().desks[index()]}>
                    {(spot) => (
                      <span
                        class="office-name"
                        aria-hidden="true"
                        style={{
                          left: `${(spot().x + 16) * scale()}px`,
                          top: `${(spot().y + 35) * scale()}px`,
                          "max-width": `${46 * scale()}px`,
                        }}
                      >
                        {bot.name}
                      </span>
                    )}
                  </Show>
                )}
              </For>
            )}
          </Show>
          <Show when={pointedBot()}>
            {(bot) => (
              <div class="office-tip" style={tipStyle()} aria-hidden="true">
                <strong>{bot().name}</strong>
                <Show when={bot().role}>
                  <span class="office-tip-role">{bot().role}</span>
                </Show>
                <span class="office-tip-state">{stateLine(bot(), talking())}</span>
              </div>
            )}
          </Show>
          <Show when={props.bots.length === 0}>
            <p class="office-empty">{t("officeEmpty")}</p>
          </Show>
        </div>
        {/* The same office for the keyboard and for screen readers: one button per coworker. */}
        <ul class="office-list" aria-label={t("officeListLabel")}>
          <For each={props.bots}>
            {(bot) => (
              <li>
                <button
                  type="button"
                  class="office-list-item"
                  onFocus={() => point(bot.id, true)}
                  onBlur={() => point(null)}
                  onClick={() => open(bot.id)}
                >
                  {bot.name}
                  {bot.role ? `, ${bot.role}` : ""}. {stateLine(bot)}
                </button>
              </li>
            )}
          </For>
        </ul>
        <p class="sr-only" role="status">
          {news()}
        </p>
      </div>
      <Show when={peekBot()}>
        {(bot) => (
          <OfficePeek
            bot={bot()}
            state={stateLine(bot())}
            approval={
              appStatus(props.statuses[bot().id]) === "waiting" ? pendingFor(bot().id) : undefined
            }
            onDecide={props.onDecide}
            onSend={props.onSendMessage}
            onOpenChat={(botId) => props.onOpenCoworker(botId)}
            onClose={closePeek}
            side={peekSide()}
            top={peekTop()}
          />
        )}
      </Show>
    </div>
  );
}

/**
 * The Office screen: a picture of the team. A click opens a quick look (OfficePeek) where the
 * owner can answer a request or send a short message; the picture itself changes nothing.
 */
export function OfficeView(props: OfficeViewProps) {
  const count = (status: AppStatus) =>
    props.bots.filter((bot) => appStatus(props.statuses[bot.id]) === status).length;
  return (
    <section class="center-view office-view" aria-labelledby="office-heading">
      <header class="center-view-header window-drag">
        <h1 id="office-heading">{t("navOffice")}</h1>
        <WorkSwitch
          current="office"
          onOpenBoard={props.onOpenBoard}
          onOpenWorkflow={props.onOpenWorkflow}
        />
        <div class="office-legend">
          <span class="office-chip office-chip-working">
            {t("officeLegendWorking", { count: String(count("working")) })}
          </span>
          <Show when={count("waiting") > 0}>
            <span class="office-chip office-chip-waiting">
              {t("officeLegendWaiting", { count: String(count("waiting")) })}
            </span>
          </Show>
          <span class="office-chip">{t("officeLegendIdle", { count: String(count("idle")) })}</span>
          <span class="office-chip office-chip-done">
            {t("officeDoneToday", { count: String(finishedToday(props.queues, new Date())) })}
          </span>
        </div>
      </header>
      <p class="office-intro">{t("officeIntro")}</p>
      <ErrorBoundary fallback={(_error, reset) => <CrashNote onRetry={reset} />}>
        <OfficeStage {...props} />
      </ErrorBoundary>
    </section>
  );
}

const SAMPLE_CREW: CrewMember[] = [
  { id: "sample-asha", status: "working" },
  { id: "sample-vikram", status: "idle" },
  { id: "sample-mitra", status: "working" },
  { id: "sample-kabir", status: "waiting" },
  { id: "sample-neha", status: "idle" },
  { id: "sample-arjun", status: "working" },
];

function PreviewStage() {
  let canvas: HTMLCanvasElement | undefined;
  const dark = useDark();
  const reduced = useReducedMotion();
  const [failure, setFailure] = createSignal<unknown>(null);
  createMemo(() => {
    const error = failure();
    if (error) throw error;
  });
  onMount(() => {
    if (!canvas) return;
    const office = createOffice(canvas, {
      reducedMotion: reduced(),
      dark: dark(),
      desksPerRow: 6,
      onError: setFailure,
    });
    office.setCrew(SAMPLE_CREW);
    office.setFinished(7);
    runWhileVisible(office);
    // One small scene: a coworker walks over to talk, another finishes a task.
    office.say("sample-mitra", "sample-neha");
    office.cheer("sample-arjun");
    createEffect(() => office.setDark(dark()));
    createEffect(() => office.setReducedMotion(reduced()));
  });
  return (
    <canvas
      ref={canvas}
      class="office-canvas office-preview-canvas"
      role="img"
      aria-label={t("officePreviewLabel")}
    />
  );
}

/**
 * A small live office with fixed sample coworkers, for the "What's new" panel. The same
 * renderer and the same rules: it stops when hidden and leaves nothing running when removed.
 */
export function OfficePreview() {
  return (
    <div class="office-preview">
      <ErrorBoundary fallback={(_error, reset) => <CrashNote onRetry={reset} />}>
        <PreviewStage />
      </ErrorBoundary>
    </div>
  );
}

/**
 * Part F4: the Office seen from Home while work goes on. The same renderer at small size, the
 * real team (the working ones at their desks); it stops when hidden and is not drawn at all
 * when nothing runs (Home does not mount it then). Clicking opens the Office.
 */
export function OfficeStrip(props: {
  bots: BotProfile[];
  statuses: Record<string, CoworkerStatus | undefined>;
  onOpen: () => void;
}) {
  let canvas: HTMLCanvasElement | undefined;
  let sides: HTMLCanvasElement | undefined;
  let picture: HTMLSpanElement | undefined;
  const dark = useDark();
  const reduced = useReducedMotion();
  const [width, setWidth] = createSignal(0);
  const fit = createMemo(() => fitMiniature(props.bots.length, width()));
  const room = createMemo(() => layoutOffice(props.bots.length, fit().desksPerRow));
  onMount(() => {
    if (!canvas || !picture) return;
    const box = picture;
    const measure = () => setWidth(box.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    onCleanup(() => watch.disconnect());
    const office = createOffice(canvas, {
      reducedMotion: reduced(),
      dark: dark(),
      desksPerRow: fit().desksPerRow,
    });
    runWhileVisible(office);
    createEffect(() => office.setDesksPerRow(fit().desksPerRow));
    createEffect(() =>
      office.setCrew(
        props.bots.map((bot) => ({ id: bot.id, status: appStatus(props.statuses[bot.id]) })),
      ),
    );
    createEffect(() => office.setDark(dark()));
    createEffect(() => office.setReducedMotion(reduced()));
  });
  // The wall and the floor go on to both edges of the card.
  createEffect(() => {
    const { scale } = fit();
    const ctx = sides?.getContext("2d");
    if (!sides || !ctx || scale <= 0) return;
    sides.width = Math.ceil(width() / scale);
    sides.height = room().height;
    drawRoomSides(ctx, { ...room(), width: sides.width }, dark());
  });
  const shown = (size: number) => `${Math.floor(size * fit().scale)}px`;
  return (
    <button type="button" class="office-strip own-look" onClick={() => props.onOpen()}>
      <span ref={picture} class="office-strip-picture" style={{ height: shown(room().height) }}>
        <canvas ref={sides} class="office-canvas office-strip-sides" aria-hidden="true" />
        <canvas
          ref={canvas}
          class="office-canvas office-strip-canvas"
          style={{ width: shown(room().width) }}
        />
      </span>
      <span class="office-strip-label">{t("officeStripLabel")}</span>
    </button>
  );
}

export default OfficeView;
