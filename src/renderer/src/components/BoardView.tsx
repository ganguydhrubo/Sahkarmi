import {
  createEffect,
  createMemo,
  createResource,
  createSignal,
  For,
  lazy,
  on,
  onCleanup,
  onMount,
  Show,
  Suspense,
} from "solid-js";
import {
  BOARD_COLUMNS,
  type BoardCard,
  type BoardColumnId,
  type BoardProblem,
  type BoardState,
  buildBoardCards,
  emptyBoardState,
  keepUnchangedCards,
  taskTitle,
} from "../../../shared/board";
import type {
  AgentEvent,
  ApprovalRequest,
  AttachmentSummary,
  OrchestratorRun,
  QueueSnapshot,
} from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { errorText } from "../failure-note";
import { type MessageKey, t } from "../i18n";
import { createLoad, Loaded } from "../load";
import { friendlyTaskText } from "../message-display";
import { PeekApproval, PeekMessage } from "../office/OfficePeek";
import type { OwnerAsk } from "../owner-asks";
import { endingFor } from "../proofs";
import { noteUsageEvent } from "../usage-count";
import { AgentAvatar } from "./AgentAvatar";
import { BoardSurface, boardCode, COLUMN_LABELS, formatSpan, WAIT_LABELS } from "./BoardSurface";
import { ReviewPoints } from "./ReviewPoints";
import { Dialog } from "./ui/Dialog";
import WhoFits from "./WhoFits";
import { WorkSwitch } from "./WorkSwitch";

const PROBLEMS: Record<BoardProblem, MessageKey> = {
  busy: "boardProblemBusy",
  "not-found": "boardProblemGone",
  "send-failed": "boardProblemSend",
  "no-coworker": "boardProblemGone",
};

function noteBoard(action: "card-created" | "card-moved") {
  noteUsageEvent({ name: "feature_used", fields: { feature: "board", action } });
}

export interface BoardViewProps {
  bots: BotProfile[];
  queues: Record<string, QueueSnapshot>;
  approvals: ApprovalRequest[];
  /** Sign-ins, take-overs and questions that wait for the owner. */
  asks?: OwnerAsk[];
  /** The team lead, when the workspace has one: it can split a big job into steps. */
  leadBotId: string | null;
  defaultBotId: string;
  onOpenCoworker: (botId: string) => void;
  onOpenApprovals: () => void;
  /** Starts a team project (the lead plans the steps). Absent: the choice is not offered. */
  onStartTeam?: (goal: string) => Promise<void>;
  /** OK or No on a card, without leaving the Board (the Office quick look uses the same). */
  onDecide?: (approvalId: string, decision: "approved" | "rejected", note: string) => Promise<void>;
  /** A short message to the card's coworker; true when it was handed over. */
  onSendMessage?: (botId: string, text: string) => Promise<boolean>;
  /** The Office | Board switch; absent when the Office is turned off. */
  onOpenOffice?: () => void;
  onOpenWorkflow?: () => void;
  onOpenGoal?: (runId: string) => void;
}

/**
 * The Board page. It shows work that already exists (queues, team runs, approvals) as cards and
 * keeps itself up to date from the app's own events while it is open. Closed, it costs nothing:
 * every listener and the one-minute clock stop when the page goes away.
 */
export function BoardView(props: BoardViewProps) {
  const api = () => window.sahkarmi.board;
  const [state, setState] = createSignal<BoardState>(emptyBoardState());
  const [runs, setRuns] = createSignal<OrchestratorRun[]>([]);
  const [now, setNow] = createSignal(Date.now());
  const [selected, setSelected] = createSignal<string | null>(null);
  const [notice, setNotice] = createSignal<string | null>(null);
  const [creating, setCreating] = createSignal(false);
  const reading = createLoad(async () => {
    const next = await api()?.get();
    if (next) setState(next);
  });

  let runsTimer: ReturnType<typeof setTimeout> | undefined;
  const loadRuns = () =>
    void window.sahkarmi.orchestrator
      ?.getRuns()
      .then((list) => setRuns(list ?? []))
      .catch(() => undefined);

  onMount(() => {
    void reading.run();
    loadRuns();
    const unsubscribe = window.sahkarmi.agent?.onEvent?.((event: AgentEvent) => {
      if (event.type === "board-changed") {
        setState(event.state);
        reading.arrived();
      } else if (
        event.type === "orchestrator-run-updated" ||
        event.type === "orchestrator-task-updated"
      ) {
        // A busy team run sends many of these: read the runs once they settle.
        clearTimeout(runsTimer);
        runsTimer = setTimeout(loadRuns, 200);
      }
    });
    // "Working for 12 min" moves on by itself; this clock exists only while the page is open.
    const clock = setInterval(() => setNow(Date.now()), 60_000);
    onCleanup(() => {
      if (typeof unsubscribe === "function") unsubscribe();
      clearInterval(clock);
      clearTimeout(runsTimer);
    });
  });

  const cards = createMemo<BoardCard[]>((before) => {
    const list = buildBoardCards({
      botIds: props.bots.map((bot) => bot.id),
      queues: props.queues,
      runs: runs(),
      approvals: props.approvals,
      asks: props.asks,
      state: state(),
      now: now(),
    }).map((card) =>
      // App notes in a queue read as words, not as the raw note meant for the coworker.
      card.kind === "delivery" ? { ...card, title: taskTitle(friendlyTaskText(card.text)) } : card,
    );
    return keepUnchangedCards(before, list);
  }, []);
  const selectedCard = () => cards().find((card) => card.key === selected()) ?? null;

  function report(problem: BoardProblem | undefined, next: BoardState) {
    setState(next);
    setNotice(problem ? t(PROBLEMS[problem]) : null);
  }

  async function move(card: BoardCard, column: BoardColumnId) {
    const board = api();
    if (!board || !card.canMove || card.column === column) return;
    try {
      const result = await board.move({ key: card.key, column, basis: card.derivedColumn });
      report(result.problem, result.state);
      if (!result.problem) noteBoard("card-moved");
    } catch {
      setNotice(t("boardProblemSend"));
    }
  }

  async function reassign(card: BoardCard, botId: string) {
    const board = api();
    if (!board || !card.canReassign || card.botId === botId) return;
    try {
      const result = await board.reassign({ key: card.key, botId, fromBotId: card.botId });
      report(result.problem, result.state);
      if (result.problem === "busy") {
        setNotice(
          t("boardProblemBusy", {
            name: props.bots.find((bot) => bot.id === card.botId)?.name ?? t("boardSomeone"),
          }),
        );
      } else if (!result.problem) {
        if (result.key && selected() === card.key) setSelected(result.key);
        noteBoard("card-moved");
      }
    } catch {
      setNotice(t("boardProblemSend"));
    }
  }

  async function toggleReview(enabled: boolean) {
    const board = api();
    if (!board) return;
    setState((current) => ({ ...current, coworkerReview: enabled }));
    try {
      setState(await board.setCoworkerReview(enabled));
    } catch {
      setNotice(t("boardProblemSend"));
    }
  }

  return (
    <section class="center-view board-view" aria-labelledby="board-heading">
      <header class="center-view-header window-drag">
        <h1 id="board-heading">{t("navBoard")}</h1>
        <WorkSwitch
          current="board"
          onOpenOffice={props.onOpenOffice}
          onOpenWorkflow={props.onOpenWorkflow}
        />
        <p class="board-tagline">{t("boardTagline")}</p>
      </header>
      <div class="board-view-body">
        <Loaded load={reading}>
          <Show
            when={cards().length > 0 || props.bots.length === 0}
            fallback={
              <div class="board-welcome">
                <div class="board-welcome-art" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
                <h2>{t("boardWelcomeTitle")}</h2>
                <p>{t("boardWelcomeBody")}</p>
                <button type="button" class="board-primary" onClick={() => setCreating(true)}>
                  <span aria-hidden="true">+</span> {t("boardNewTask")}
                </button>
              </div>
            }
          >
            <Show
              when={props.bots.length > 0}
              fallback={<p class="board-welcome-line">{t("boardNoCoworkers")}</p>}
            >
              <BoardSurface
                cards={cards()}
                bots={props.bots}
                now={now()}
                coworkerReview={state().coworkerReview}
                selectedKey={selected()}
                notice={notice()}
                onDismissNotice={() => setNotice(null)}
                onMove={(card, column) => void move(card, column)}
                onReassign={(card, botId) => void reassign(card, botId)}
                onOpenCard={(card) => setSelected(card.key)}
                onToggleReview={(enabled) => void toggleReview(enabled)}
                onNewTask={() => setCreating(true)}
                panel={
                  <Show when={selectedCard()}>
                    {(card) => (
                      <BoardCardPanel
                        card={card()}
                        bots={props.bots}
                        now={now()}
                        onClose={() => setSelected(null)}
                        onMove={(column) => void move(card(), column)}
                        onOpenCoworker={props.onOpenCoworker}
                        onOpenApprovals={props.onOpenApprovals}
                        approval={props.approvals.find(
                          (approval) =>
                            approval.id === card().approvalId && approval.status === "pending",
                        )}
                        onDecide={props.onDecide}
                        onSendMessage={props.onSendMessage}
                        run={runs().find((run) => run.id === card().runId)}
                        onOpenGoal={props.onOpenGoal}
                      />
                    )}
                  </Show>
                }
              />
            </Show>
          </Show>
        </Loaded>
      </div>
      <Show when={creating()}>
        <NewTaskDialog
          bots={props.bots}
          defaultBotId={props.defaultBotId}
          leadBotId={props.leadBotId}
          canSplit={Boolean(props.onStartTeam)}
          onClose={() => setCreating(false)}
          onCreate={async (input) => {
            if (input.split && props.onStartTeam) {
              await props.onStartTeam(input.text);
              loadRuns();
              noteBoard("card-created");
              return null;
            }
            const board = api();
            if (!board) return t("boardProblemSend");
            const result = await board.createCard({
              botId: input.botId,
              text: input.text,
              acceptanceCriteria: input.criteria,
            });
            setState(result.state);
            if (result.problem) return t(PROBLEMS[result.problem]);
            noteBoard("card-created");
            if (result.key) setSelected(result.key);
            return null;
          }}
        />
      </Show>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------ */

interface CardUpdate {
  id: string;
  botId: string;
  text: string;
  files: AttachmentSummary[];
}

/** What the coworker wrote for this card and the files it made, read from its chat. */
const GoalCard = lazy(() => import("./GoalCard"));
const TaskProof = lazy(() => import("./TaskProof"));

/** The newest turn of the one who does the work (a reviewer's turn proves nothing about it). */
const lastTurn = (card: BoardCard) => card.turns.findLast((turn) => turn.botId === card.botId);

async function loadUpdates(turns: BoardCard["turns"]): Promise<CardUpdate[]> {
  const byBot = new Map<string, Set<string>>();
  for (const turn of turns) {
    const set = byBot.get(turn.botId) ?? new Set<string>();
    set.add(turn.turnId);
    byBot.set(turn.botId, set);
  }
  const updates: (CardUpdate & { at: number })[] = [];
  for (const [botId, turnIds] of byBot) {
    const snapshot = await window.sahkarmi.agent.readConversation(botId).catch(() => null);
    for (const message of snapshot?.messages ?? []) {
      if (message.author !== "assistant" || !message.turnId || !turnIds.has(message.turnId)) {
        continue;
      }
      if (message.tool || message.itemType === "commentary") continue;
      const files = message.attachments ?? [];
      if (!message.text.trim() && files.length === 0) continue;
      updates.push({
        id: message.id,
        botId,
        text: message.text.trim(),
        files,
        at: Date.parse(message.createdAt) || 0,
      });
    }
  }
  return updates.sort((left, right) => left.at - right.at).slice(-8);
}

function BoardCardPanel(props: {
  card: BoardCard;
  bots: BotProfile[];
  now: number;
  onClose: () => void;
  onMove: (column: BoardColumnId) => void;
  onOpenCoworker: (botId: string) => void;
  onOpenApprovals: () => void;
  approval?: ApprovalRequest;
  /** The goal this task belongs to. */
  run?: OrchestratorRun;
  onOpenGoal?: (runId: string) => void;
  onDecide?: BoardViewProps["onDecide"];
  onSendMessage?: BoardViewProps["onSendMessage"];
}) {
  const bot = (id: string) => props.bots.find((candidate) => candidate.id === id);
  const name = (id: string | null) => bot(id ?? "")?.name ?? t("boardSomeone");
  const [fileError, setFileError] = createSignal<string | null>(null);
  // Read again when the card's work moves on (a new turn, a new column), not on every tick.
  const turnsKey = () =>
    `${props.card.key}|${props.card.column}|${props.card.turns.map((turn) => turn.turnId).join(",")}`;
  /** Resume was pressed on this stopped or failed task (A14 row 10). */
  const [resumed, setResumed] = createSignal(false);
  createEffect(on(turnsKey, () => setResumed(false)));
  const [updates] = createResource(turnsKey, () => loadUpdates(props.card.turns));
  let closeButton: HTMLButtonElement | undefined;
  createEffect(
    on(
      () => props.card.key,
      () => {
        setFileError(null);
        closeButton?.focus();
      },
    ),
  );

  async function openFile(attachmentId: string) {
    setFileError(null);
    try {
      await window.sahkarmi.agent.openAttachment({ attachmentId, action: "open" });
    } catch {
      setFileError(t("boardFileFailed"));
    }
  }

  const files = () => (updates() ?? []).flatMap((update) => update.files);

  return (
    <aside
      class="board-panel"
      aria-label={t("boardPanelLabel", { title: props.card.title })}
      onKeyDown={(event) => {
        if (event.key === "Escape") props.onClose();
      }}
    >
      <header class="board-panel-head">
        <span class={`board-panel-stage board-column-${props.card.column}`}>
          <span class="board-column-mark" aria-hidden="true" />
          {t(COLUMN_LABELS[props.card.column])}
        </span>
        <span class="board-panel-code">{boardCode(props.card.key)}</span>
        <button
          type="button"
          class="board-panel-close"
          aria-label={t("boardClose")}
          ref={closeButton}
          onClick={props.onClose}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </header>
      <div class="board-panel-scroll">
        <h2 class="board-panel-title">{props.card.title}</h2>
        <button
          type="button"
          class="board-panel-who"
          onClick={() => props.onOpenCoworker(props.card.botId)}
        >
          <AgentAvatar bot={bot(props.card.botId)} />
          <span>
            <strong>{name(props.card.botId)}</strong>
            <small>
              {props.card.running
                ? t("boardWorkingFor", { time: formatSpan(props.card.createdAt, props.now) })
                : t("boardAgo", { time: formatSpan(props.card.createdAt, props.now) })}
              {" · "}
              {t("boardOpenChat")}
            </small>
          </span>
        </button>

        <Show when={props.card.waiting}>
          <div class="board-panel-callout">
            <p>
              {props.card.waitReason ? t(WAIT_LABELS[props.card.waitReason]) : t("boardNeedsYou")}
            </p>
            <Show when={props.card.error}>
              <p class="board-panel-small">{errorText(props.card.error)}</p>
            </Show>
            <Show
              when={
                (props.card.waitReason === "stopped" || props.card.waitReason === "failed") &&
                !resumed() &&
                bot(props.card.botId) &&
                props.onSendMessage
              }
            >
              {(send) => (
                <button
                  type="button"
                  class="board-primary"
                  onClick={() => {
                    // Taken first: the button goes away as soon as it was pressed.
                    const post = send();
                    setResumed(true);
                    void post(props.card.botId, `${t("resumeAsk")}\n\n${props.card.text}`)
                      .then((sent) => setResumed(sent))
                      .catch(() => setResumed(false));
                  }}
                >
                  {t("resume")}
                </button>
              )}
            </Show>
            <Show
              when={props.approval && props.onDecide ? props.onDecide : null}
              fallback={
                <Show when={props.card.approvalId}>
                  <button type="button" class="board-primary" onClick={props.onOpenApprovals}>
                    {t("boardOpenApproval")}
                  </button>
                </Show>
              }
            >
              {(decide) => (
                <PeekApproval
                  approval={props.approval}
                  bot={bot(props.card.botId)}
                  onDecide={decide()}
                  onOpenChat={props.onOpenCoworker}
                />
              )}
            </Show>
          </div>
        </Show>
        <Show when={props.onSendMessage && bot(props.card.botId) ? props.onSendMessage : null}>
          {(send) => <PeekMessage bot={bot(props.card.botId) as BotProfile} onSend={send()} />}
        </Show>

        <Show when={props.run?.goal ? props.run : null}>
          {(run) => (
            <Suspense>
              <GoalCard run={run()} onOpen={props.onOpenGoal} />
            </Suspense>
          )}
        </Show>
        <h3>{t("boardPanelTask")}</h3>
        <p class="board-panel-text">{props.card.text}</p>
        <Show when={props.card.acceptanceCriteria.length > 0}>
          <h3>{t("boardPanelDoneWhen")}</h3>
          <ul class="board-panel-list">
            <For each={props.card.acceptanceCriteria}>{(line) => <li>{line}</li>}</For>
          </ul>
        </Show>
        <Show when={props.card.blockedBy.length > 0}>
          <p class="board-chip board-chip-blocked">
            {t("boardBlockedBy", { name: props.card.blockedBy.join(", ") })}
          </p>
        </Show>

        <h3>{t("boardColReview")}</h3>
        <Show
          when={props.card.review}
          fallback={
            <p class="board-panel-small">
              {props.card.column === "review" && props.card.reviewerBotId
                ? t("boardChecking", { name: name(props.card.reviewerBotId) })
                : props.card.doneBy === "owner"
                  ? t("boardDoneByYou")
                  : t("boardNotReviewed")}
            </p>
          }
        >
          {(review) => (
            <div
              class="board-verdict"
              classList={{
                "board-verdict-pass": review().verdict === "pass",
                "board-verdict-fix": review().verdict === "fix",
              }}
            >
              <strong>{review().verdict === "pass" ? t("boardPass") : t("boardFix")}</strong>
              <Show when={review().reviewerBotId && bot(review().reviewerBotId)}>
                <span>{t("boardCheckedBy", { name: name(review().reviewerBotId) })}</span>
              </Show>
              <Show when={review().reason}>
                <p>{review().reason}</p>
              </Show>
              <ReviewPoints review={review()} coworker={name(props.card.botId)} />
              <Show when={props.card.fixRounds > 0 && props.card.kind === "card"}>
                <small>{t("boardFixRounds", { count: String(props.card.fixRounds) })}</small>
              </Show>
            </div>
          )}
        </Show>

        <Show when={props.card.kind !== "approval"}>
          <h3>{t("boardPanelUpdates")}</h3>
          <Show when={lastTurn(props.card)}>
            {(turn) => (
              <Show when={endingFor(turn().turnId)}>
                {(ending) => (
                  <Suspense>
                    <TaskProof turnId={turn().turnId} ending={ending()} />
                  </Suspense>
                )}
              </Show>
            )}
          </Show>
          <Show when={props.card.notes.length > 0}>
            <ul class="board-panel-list">
              <For each={props.card.notes}>{(note) => <li>{note}</li>}</For>
            </ul>
          </Show>
          <Show
            when={(updates() ?? []).length > 0}
            fallback={
              <Show when={props.card.notes.length === 0}>
                <p class="board-panel-small">
                  {updates.loading ? t("boardLoading") : t("boardNoUpdates")}
                </p>
              </Show>
            }
          >
            <ul class="board-updates">
              <For each={updates()}>
                {(update) => (
                  <li>
                    <small>{name(update.botId)}</small>
                    <Show when={update.text}>
                      <p>
                        {update.text.length > 700 ? `${update.text.slice(0, 700)}…` : update.text}
                      </p>
                    </Show>
                  </li>
                )}
              </For>
            </ul>
          </Show>

          <Show when={files().length > 0 || props.card.deliverables.length > 0}>
            <h3>{t("boardPanelFiles")}</h3>
            <ul class="board-files">
              <For each={files()}>
                {(file) => (
                  <li>
                    <button
                      type="button"
                      class="board-file"
                      title={t("boardOpenFile", { name: file.name })}
                      onClick={() => void openFile(file.id)}
                    >
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M5 2.5h6l4 4v11H5z" />
                        <path d="M11 2.5v4h4" />
                      </svg>
                      <span>{file.name}</span>
                    </button>
                  </li>
                )}
              </For>
              <For each={props.card.deliverables}>
                {(item) => (
                  <li class="board-file-note">
                    <strong>{item.name}</strong>
                    <Show when={item.summary}>
                      <small>{item.summary}</small>
                    </Show>
                  </li>
                )}
              </For>
            </ul>
            <Show when={fileError()}>
              <p class="board-panel-error" role="alert">
                {fileError()}
              </p>
            </Show>
          </Show>
        </Show>
      </div>
      <Show when={props.card.canMove}>
        <footer class="board-panel-foot">
          <label class="board-filter">
            <span>{t("boardMoveTo")}</span>
            <select
              value={props.card.column}
              onChange={(event) => props.onMove(event.currentTarget.value as BoardColumnId)}
            >
              <For each={BOARD_COLUMNS}>
                {(column) => <option value={column}>{t(COLUMN_LABELS[column])}</option>}
              </For>
            </select>
          </label>
        </footer>
      </Show>
    </aside>
  );
}

/* ------------------------------------------------------------------------------------------ */

function NewTaskDialog(props: {
  bots: BotProfile[];
  defaultBotId: string;
  leadBotId: string | null;
  canSplit: boolean;
  onClose: () => void;
  /** Resolves to a friendly line when it could not be done, or null when it was. */
  onCreate: (input: {
    botId: string;
    text: string;
    criteria: string[];
    split: boolean;
  }) => Promise<string | null>;
}) {
  const [text, setText] = createSignal("");
  const [criteria, setCriteria] = createSignal("");
  const [botId, setBotId] = createSignal(
    props.bots.some((bot) => bot.id === props.defaultBotId)
      ? props.defaultBotId
      : (props.bots[0]?.id ?? ""),
  );
  const [picked, setPicked] = createSignal(false);
  const [split, setSplit] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const lead = () => props.bots.find((bot) => bot.id === props.leadBotId);
  let field: HTMLTextAreaElement | undefined;
  onMount(() => field?.focus());

  async function submit(event: Event) {
    event.preventDefault();
    const body = text().trim();
    if (!body || !botId() || busy()) return;
    setBusy(true);
    setError(null);
    try {
      const problem = await props.onCreate({
        botId: botId(),
        text: body,
        criteria: criteria()
          .split(/\r?\n/)
          .map((line) => line.replace(/^[-*•\d.)\s]+/, "").trim())
          .filter(Boolean),
        split: split() && Boolean(lead()),
      });
      if (problem) setError(problem);
      else props.onClose();
    } catch {
      setError(t("boardProblemSend"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      class="board-dialog"
      backdropClass="board-dialog-backdrop"
      titleId="board-new-title"
      title={t("boardNewTask")}
      onClose={props.onClose}
      onSubmit={(event) => void submit(event)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) void submit(event);
      }}
      foot={
        <>
          <button type="button" class="dlg-btn" onClick={props.onClose}>
            {t("boardCancel")}
          </button>
          <button type="submit" class="dlg-main" disabled={!text().trim() || !botId() || busy()}>
            {busy() ? t("boardSending") : t("boardNewSend")}
          </button>
        </>
      }
    >
      <label class="board-field">
        <span>{t("boardNewWhat")}</span>
        <textarea
          ref={field}
          rows={4}
          placeholder={t("boardNewWhatHint")}
          value={text()}
          onInput={(event) => setText(event.currentTarget.value)}
        />
      </label>
      <label class="board-field">
        <span>{t("boardNewDoneWhen")}</span>
        <textarea
          rows={2}
          placeholder={t("boardNewDoneWhenHint")}
          value={criteria()}
          disabled={split()}
          onInput={(event) => setCriteria(event.currentTarget.value)}
        />
      </label>
      <label class="board-field">
        <span>{t("boardNewWho")}</span>
        <select
          value={botId()}
          disabled={split()}
          onChange={(event) => {
            setPicked(true);
            setBotId(event.currentTarget.value);
          }}
        >
          <For each={props.bots}>
            {(candidate) => (
              <option value={candidate.id}>
                {candidate.role ? `${candidate.name} · ${candidate.role}` : candidate.name}
              </option>
            )}
          </For>
        </select>
      </label>
      <Show when={!split()}>
        <WhoFits
          text={text()}
          bots={props.bots}
          botId={botId()}
          chosen={picked()}
          onPick={setBotId}
        />
      </Show>
      <Show when={props.canSplit && lead()}>
        {(leader) => (
          <label class="board-check">
            <input
              type="checkbox"
              checked={split()}
              onChange={(event) => setSplit(event.currentTarget.checked)}
            />
            <span>
              {t("boardNewSplit", { name: leader().name })}
              <small>{t("boardNewSplitHelp")}</small>
            </span>
          </label>
        )}
      </Show>
      <Show when={error()}>
        <p class="board-panel-error" role="alert">
          {error()}
        </p>
      </Show>
    </Dialog>
  );
}
