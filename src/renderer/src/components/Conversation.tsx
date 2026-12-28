import {
  batch,
  createEffect,
  createMemo,
  createSignal,
  For,
  type JSX,
  lazy,
  Match,
  on,
  onCleanup,
  onMount,
  Show,
  Suspense,
  Switch,
  untrack,
} from "solid-js";
import { type CheckInUse, isQuietCheckIn } from "../../../shared/checkin";
import type {
  AgentModelId,
  AgentReasoningEffort,
  AttachmentSummary,
  BrowserControlAction,
  BrowserControlSession,
  BrowserOpenInput,
  BrowserTab,
  BrowserVisibilityInput,
  CoworkerInstructionsView,
  CrewAvatar,
  DraftAttachment,
  KnowledgeCitation,
  MessageReaction,
  PinnedMessage,
  ScheduleCadence,
  UpdateBotInput,
} from "../../../shared/ipc";
import {
  MESSAGE_REACTIONS,
  MORE_MESSAGE_REACTIONS,
  PROVIDER_LABELS,
  providerForModel,
} from "../../../shared/ipc";
import { fileNameOf, localFilePath } from "../../../shared/local-file";
import { openDiveOn } from "../../../shared/open-dive";
import { localSiteAddress, previewKindOf } from "../../../shared/preview";
import { parseQuickReplies } from "../../../shared/quick-replies";
import { isQuietReply, withoutQuietMarker } from "../../../shared/quiet-runs";
import { limitedStep, STEP_LIMIT_MS, STEP_TOLD_MS } from "../../../shared/step-limit";
import { deriveActivity, IDLE, isActivePhase } from "../activity";
import { type AiOffer, aiOfferFor } from "../ai-offer";
import { copySelectionAsPlainText, copyText } from "../clipboard";
import { allCommands, type Command, openPalette, registerCommands, runCommand } from "../commands";
import { CREW, stableCrewMember } from "../crew";
import type { BotMessage, BotProfile } from "../data";
import { errorText } from "../failure-note";
import { featureOn } from "../features";
import { frameWord } from "../frame-words";
import { helpReadyLine } from "../help-line";
import { type MessageKey, t } from "../i18n";
import { markdownToPlainText } from "../markdown";
import { memoryWord } from "../memory-words";
import {
  isSystemNote,
  routineDesignNote,
  routineNote,
  systemNoteText,
  withoutIds,
} from "../message-display";
import { language, nextSuggestion, sendKey } from "../preferences";
import { endingFor } from "../proofs";
import { readOpenScreen, saveOpenScreen } from "../screen-restore";
import { proOfferOn, siteNotesApi } from "../site-notes-store";
import { starterPrompts } from "../starter-prompts";
import {
  closeOffer,
  type HelpOffer,
  helpOffer,
  offerAnswered,
  setHelpOffer,
} from "../suggestion-offer";
import { teamPlanAsk, teamPlanReply } from "../team-run-text";
import { showToast } from "../toast";
import { noteToolTurn } from "../tool-trust";
import { modeOfModel, noteUsageEvent } from "../usage-count";
import { speakingId, speakText, stopSpeaking } from "../voice-store";
import { ActivityIndicator } from "./ActivityIndicator";
import { AgentAvatar } from "./AgentAvatar";
import { AiOutcomeChoice } from "./AiOutcomeChoice";
import { ApprovalCard } from "./ApprovalCard";
import { AvatarAura, statusAura } from "./AvatarAura";
import { BrowserMoreTabs, BrowserTidiedLine } from "./BrowserMoreTabs";
import { BrowserPageList, type BrowserStartAction, BrowserStartMenu } from "./BrowserPages";
import { ComposerEditor, expandComposerMentions } from "./ComposerEditor";
import { ChoiceCard, PromptCard } from "./ConversationPrompts";
import { checkInUseLine } from "./checkin-use-words";
import {
  type AttachmentAction,
  AttachmentCards,
  fileBadge,
  formatFileSize,
  revealLabel,
} from "./conversation/attachments";
import { type ChatFollow, followChat } from "./conversation/chat-follow";
import { ExchangeSystemRow } from "./conversation/exchange";
import { type InspectorTab, InspectorTabs } from "./conversation/InspectorTabs";
import {
  BackIcon,
  BrowserBackIcon,
  BrowserControlIcon,
  BrowserForwardIcon,
  BrowserReloadIcon,
  CheckIcon,
  CloseIcon,
  CompressIcon,
  ComputerIcon,
  CopyIcon,
  LinkIcon,
  LiveMicIcon,
  MoreIcon,
  PlusIcon,
  ReactionIcon,
  ReplyIcon,
  StopIcon,
} from "./conversation/icons";
import {
  faviconUrl,
  findLinked,
  linkedFile,
  linkedMessageParts,
  type RichMessagePart,
  taggedMessageParts,
} from "./conversation/message-parts";
import {
  BROWSER_PANEL_DEFAULT,
  BROWSER_PANEL_MAX,
  BROWSER_PANEL_MIN,
  BROWSER_PANEL_STORAGE_KEY,
  CONVERSATION_PANEL_MIN,
  type ComposerDraft,
  type ComposerDrafts,
  type ConversationProps,
  EMPTY_DRAFT,
  MAX_DRAFT_ATTACHMENTS,
  MAX_TEXT_PREVIEW_CHARS,
  type MediaPreview,
  ONBOARDING_CHOICES,
  type RightPanelMode,
  SETTINGS_PANEL_MAX,
  SETTINGS_PANEL_MIN,
} from "./conversation/model";
import { ThinkingDisclosure } from "./conversation/thinking";
import { foldFinishedTurns } from "./conversation/turn-fold";
import { InterruptedTaskCard } from "./InterruptedTaskCard";
import { PanelResizer, readPanelWidth, savePanelWidth } from "./PanelResizer";
import { PinnedMessages } from "./PinnedMessages";
import { PlanCard } from "./PlanCard";
import { ProviderModelPicker } from "./ProviderModelPicker";
import { paneCovered, popUpOpen, watchPaneCover } from "./pane-cover";
import { RichMarkdown } from "./RichMarkdown";
import {
  type CadenceDraft,
  CadencePicker,
  cadenceFromDraft,
  defaultCadenceDraft,
  ScheduleList,
} from "./ScheduleControls";
import { SecureInputCard } from "./SecureInputCard";
import { SharedFilesView } from "./SharedFilesView";
import { SidebarToggleIcon } from "./Sidebar";
import { SideQuestion } from "./SideQuestion";
import { StatusDot } from "./StatusDot";
import { TaskChanges } from "./TaskChanges";
import { TaskQueueStrip } from "./TaskQueueStrip";
import { TeachPanel } from "./TeachPanel";
import { Tip } from "./Tip";
import { ToolCallCard, type ToolCallSummary, ToolGroupCard } from "./ToolCallCard";
import { Dialog } from "./ui/Dialog";
import { Anchored } from "./ui/floating";
import { VoiceRecorder } from "./VoiceRecorder";
import { WorkflowExportMenu } from "./WorkflowExportMenu";

/** How a task ended loads with the first finished one (F1). */
const TaskProof = lazy(() => import("./TaskProof"));

/** Hands-on Live loads on its own (not part of the first script) the first time it is opened. */
const PreviewPane = lazy(() => import("./PreviewPane"));
const PREVIEW_FILES_KEY = "sahkarmi:preview-files";
function readPreviewFiles(): Record<string, string> {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(PREVIEW_FILES_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}
function writePreviewFiles(value: Record<string, string>): void {
  try {
    window.localStorage.setItem(PREVIEW_FILES_KEY, JSON.stringify(value));
  } catch {
    // Remembered until the app closes.
  }
}

/** After this long with no update from the provider, the chat says so. */
const PROVIDER_SILENCE_MS = 60_000;
/** An AI that has sent nothing yet is said to be starting after this long (A20). */
const STARTING_NOTICE_MS = 20_000;
/** The delivery words of a chat line in the app's language; other titles are translated already. */
function statusWord(status: string | undefined): string {
  if (status === "Failed") return t("taskFailed");
  if (status === "Interrupted") return t("taskStopped");
  if (status === "Cancelled") return t("taskCancelled");
  return status?.replace(/^Queued(?=$| #)/, t("queued")) ?? "";
}
/** No new step for this long: offer Stop or Keep waiting. */
const STUCK_MS = 300_000;
/** A step with a limit is stopped by itself about now; the stuck line comes only if it was not. */
const STEP_STOPPED_BY_MS = STEP_LIMIT_MS + 120_000;
/** With no network, the notice comes sooner. */
const OFFLINE_NOTICE_MS = 5_000;

/** A long chat opens with its latest messages only; "Show earlier" adds this many at a time. */
/** Messages drawn at once; older ones load as the owner scrolls up (long chats stay light). */
export const MESSAGE_WINDOW = 40;
/** A chat opens with its newest messages; the rest of the window follows a few per frame (A7). */
export const FIRST_LOOK = 8;
const BROWSER_COMPACT_STORAGE_KEY = "sahkarmi:browser-compact";
/**
 * Page cards refresh when a page navigates or finishes loading (a browser-changed event), and
 * otherwise at most this often. Every 2.5 s, whatever the page did, cost the app CPU for nothing.
 */
const BROWSER_PREVIEW_REFRESH_MS = 10_000;
/**
 * C3: a check-in is the app's own question to the coworker, so the question never shows; the
 * answer shows only when something needs the person.
 */
/** A11 G1: shorten the AI's own chat on demand; every message stays in this window. */
function CompressChat(props: { botId: string }) {
  const [result, setResult] = createSignal<string | null>(null);
  return (
    <div class="agent-settings-notifications">
      <div>
        <strong>{t("compressTitle")}</strong>
        <span>{result() ?? t("compressHint")}</span>
      </div>
      <button
        type="button"
        class="button-secondary"
        onClick={() => {
          void window.sahkarmi.chat
            ?.compress(props.botId)
            .then((done) => setResult(done ? t("chatCompressed") : t("compressNothing")))
            .catch((error: unknown) => setResult(errorText(error)));
        }}
      >
        {t("compressButton")}
      </button>
    </div>
  );
}

/** A11 G2: put back what this coworker changed in its latest turn (files in its folders). */
function UndoChanges(props: { botId: string }) {
  const [result, setResult] = createSignal<string | null>(null);
  return (
    <div class="agent-settings-notifications">
      <div>
        <strong>{t("undoTitle")}</strong>
        <span>{result() ?? t("undoHint")}</span>
      </div>
      <button
        type="button"
        class="button-secondary"
        onClick={() => {
          void window.sahkarmi.undo
            ?.lastChanges(props.botId)
            .then((files) =>
              setResult(files > 0 ? t("undoDone", { count: String(files) }) : t("undoNothing")),
            )
            .catch(pressFailed);
        }}
      >
        {t("undoButton")}
      </button>
    </div>
  );
}

/** C3: how often this coworker checks in on its own (off at the start). */
function CheckInSetting(props: { botId: string }) {
  const [level, setLevel] = createSignal<"off" | "quiet" | "normal" | "active">("off");
  const [use, setUse] = createSignal<CheckInUse | null>(null);
  createEffect(
    on(
      () => props.botId,
      (botId) => {
        void window.sahkarmi.checkin
          ?.get(botId)
          .then(setLevel)
          .catch(() => undefined);
        setUse(null);
        void window.sahkarmi.checkin
          ?.use?.(botId)
          .then(setUse)
          .catch(() => undefined);
      },
    ),
  );
  return (
    <label class="agent-settings-notifications">
      <div>
        <strong>{t("checkinTitle")}</strong>
        <span>{t("checkinHint")}</span>
        <Show when={(use()?.count ?? 0) > 0 && use()}>
          {(seen) => <span>{checkInUseLine(language(), seen())}</span>}
        </Show>
      </div>
      <select
        value={level()}
        onChange={(event) => {
          const next = event.currentTarget.value as "off" | "quiet" | "normal" | "active";
          const before = level();
          setLevel(next);
          void window.sahkarmi.checkin?.set(props.botId, next).catch((error) => {
            setLevel(before);
            pressFailed(error);
          });
        }}
      >
        <option value="off">{t("checkinOff")}</option>
        <option value="quiet">{t("checkinQuiet")}</option>
        <option value="normal">{t("checkinNormal")}</option>
        <option value="active">{t("checkinActive")}</option>
      </select>
    </label>
  );
}

function withoutQuietCheckIns(messages: BotMessage[]): BotMessage[] {
  if (!messages.some((message) => message.body.startsWith(CHECKIN_MARK))) return messages;
  const shown: BotMessage[] = [];
  let afterCheckIn = false;
  for (const message of messages) {
    if (message.author === "you" && message.body.startsWith(CHECKIN_MARK)) {
      afterCheckIn = true;
      continue;
    }
    if (afterCheckIn && message.author === "bot" && isQuietCheckIn(message.body)) continue;
    if (message.author === "you") afterCheckIn = false;
    shown.push(message);
  }
  return shown;
}
const CHECKIN_MARK = "[Check-in from Sahkarmi]";

const SuggestionChip = lazy(() => import("./SuggestionChip"));
/** How long a dialog over the page waits for a fresh still picture of it. */
const PANE_STILL_WAIT_MS = 150;
/** A page whose address, title and loading state did not change is pictured again only this often. */
const BROWSER_PREVIEW_UNCHANGED_MS = 30_000;
/** Pages other than the active one get a fresh picture every this many refreshes. */
const BROWSER_BACKGROUND_PREVIEW_EVERY = 3;
const BROWSER_FIRST_PREVIEWS = 6;
/**
 * The browser pane's first width follows the window: about a third of it, never under the old
 * 380 and never over 640, so a page is not squeezed on a wide screen. A width the owner dragged
 * to is kept as before.
 */
function browserPanelDefault(): number {
  const wide = typeof window === "undefined" ? 0 : window.innerWidth;
  return Math.min(640, Math.max(BROWSER_PANEL_DEFAULT, Math.round(wide * 0.36)));
}
/** An expanded browser still leaves this much of the chat visible. */

const BROWSER_ACTION_LABELS: Record<BrowserControlAction, string> = {
  open: "Opening a page…",
  "list-tabs": "Checking tabs…",
  snapshot: "Reading the page…",
  click: "Clicking…",
  type: "Typing…",
  key: "Pressing a key…",
  paste: "Pasting…",
  scroll: "Scrolling…",
  upload: "Uploading a file…",
  back: "Going back…",
  forward: "Going forward…",
  reload: "Reloading…",
  screenshot: "Taking a screenshot…",
  "close-tab": "Closing a tab…",
  "meeting-notes": "Listening to the meeting…",
  wait: "",
};

function browserActionLabel(action: BrowserControlAction): string {
  return action === "wait" ? t("browserWaits") : BROWSER_ACTION_LABELS[action];
}

function ExpandIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="size-[14px] fill-none stroke-current">
      <path
        d="M11.5 3.5h5v5M8.5 16.5h-5v-5M16.5 3.5 11 9M3.5 16.5 9 11"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

function CollapseIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="size-[14px] fill-none stroke-current">
      <path
        d="M16.5 8.5h-5v-5M3.5 11.5h5v5M11.5 8.5 17 3M8.5 11.5 3 17"
        stroke-width="1.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

function CompactIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="size-[14px] fill-none stroke-current">
      <rect x="3" y="4" width="14" height="12" rx="2" stroke-width="1.4" />
      <rect x="10" y="10" width="5" height="4" rx="1" stroke-width="1.4" />
    </svg>
  );
}

function readBrowserCompact(): boolean {
  try {
    return localStorage.getItem(BROWSER_COMPACT_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function SpeakerIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <path d="M3.5 8h2.5l3.5-3v10L6 12H3.5z" />
      <path d="M12.5 7.5a3.5 3.5 0 0 1 0 5M14.5 5.5a6.4 6.4 0 0 1 0 9" />
    </svg>
  );
}

const EXTRAS_CHOICE_KEY = "sahkarmi:composer-more";
function storedExtrasChoice(): boolean | null {
  try {
    const saved = window.localStorage.getItem(EXTRAS_CHOICE_KEY);
    return saved === "open" ? true : saved === "closed" ? false : null;
  } catch {
    return null;
  }
}

function PaperclipIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="composer-glyph">
      <path d="M15.5 9.3 10 14.8a3.6 3.6 0 0 1-5.1-5.1l5.9-5.9a2.4 2.4 0 0 1 3.4 3.4l-5.8 5.8a1.2 1.2 0 0 1-1.7-1.7l5.3-5.3" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" class="composer-glyph">
      <circle cx="10" cy="10" r="6.5" />
      <path d="M10 6.5V10l2.5 1.6" />
    </svg>
  );
}

function SendArrowIcon() {
  return (
    <svg class="send-button-icon" aria-hidden="true" viewBox="0 0 20 20">
      <path d="M10 15.5V4.5M5.2 9.3 10 4.5l4.8 4.8" />
    </svg>
  );
}

import { PlusMenu } from "./conversation/PlusMenu";
import { foldRetries, RESENDABLE_STATUSES, withoutOldFaults } from "./conversation/retries";
import "./conversation/room.css";

/** Names the app gives a Hands-on screen capture; they show as a Screen snapshot instead. */
const SCREEN_CAPTURE_NAME = /^screen(-text)?-\d{10,}\.(jpe?g|png|txt)$/i;

function carriesFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes("Files");
}

/** The words, quoted reply, status and files of one chat message. */
function MessageBody(props: {
  message: BotMessage;
  /** The owner sent this request this many times after failures (earlier tries are folded). */
  attempts?: number;
  referencedMessage?: BotMessage;
  bots: BotProfile[];
  onSelectAgent: (botId: string) => void;
  onOpenLink: (url: string) => void;
  onPreview: (attachment: AttachmentSummary) => void;
  onAttachmentAction: (attachment: AttachmentSummary, action: AttachmentAction) => void;
  /** The Preview pane beside the chat. */
  onOpenPreview?: (attachment: AttachmentSummary) => void;
  /** A file on this PC the answer links to, with the answer's own files. */
  onOpenFile?: (path: string, files: AttachmentSummary[]) => void;
  /** A local site a coworker started, opened in the Browser tab. */
  onOpenSite?: (url: string) => void;
  onResend?: (body: string) => void;
  onUndoLearned?: (messageId: string, accept?: boolean) => void;
  onOpenFirst?: (url: string) => void;
  onRuleStop?: (messageId: string, answer: "once" | "off") => void;
  onFix?: (reason: NonNullable<BotMessage["fix"]>) => void;
  /** Opens this coworker's settings, where its model is chosen. */
  onOtherModel?: () => void;
  /** A note below already says what went wrong with this message. */
  faultBelow?: boolean;
  /** The owner wrote again after it: its buttons go. */
  faultOver?: boolean;
  /** The owner's message above says "Stopped" or "Failed" already. */
  stopSaid?: boolean;
  /** C0: an AI already on this PC that can carry on after a limit (replaces "Open AI & models"). */
  offer?: AiOffer;
  onOffer?: () => void;
  onQuickReply?: (choice: string) => void;
}) {
  const [expanded, setExpanded] = createSignal(false);
  const mine = () => props.message.author === "you";
  const routine = () => routineNote(props.message);
  /** One fault is said once: a note with its fix needs no title, nor the message above it. */
  const shownStatus = () =>
    props.message.fix || props.stopSaid || props.faultBelow ? "" : statusWord(props.message.status);
  /** The fault whose buttons still help. */
  const fault = () => (props.faultOver ? undefined : props.message.fix);
  const design = () => routineDesignNote(props.message);

  const shown = createMemo((): { text: string; choices: string[] } => {
    const message = props.message;
    const body = message.body;
    const plain = (text: string) => ({ text, choices: [] as string[] });
    const plan = mine() ? teamPlanAsk(body) : message.streaming ? null : teamPlanReply(body);
    if (plan !== null) return plain(plan);
    const system = mine() ? systemNoteText(body) : null;
    if (system !== null) return plain(system);
    const designText = design();
    if (designText !== null) return plain(designText);
    const routineText = routine()?.text;
    if (routineText !== undefined && routineText !== null) return plain(routineText);
    if (!mine() && isQuietReply(body)) return plain(withoutQuietMarker(body) || t("quietRunNote"));
    if (mine()) return plain(body);
    return parseQuickReplies(withoutIds(body, props.bots));
  });

  const foldable = () => {
    if (!mine()) return false;
    const text = shown().text;
    const lines = text.split("\n").length;
    return routine() ? text.length > 280 || lines > 4 : text.length > 700 || lines > 12;
  };
  const folded = () => foldable() && !expanded();
  const canResend = () =>
    mine() &&
    Boolean(props.message.body.trim()) &&
    RESENDABLE_STATUSES.has(props.message.status ?? "") &&
    Boolean(props.onResend);
  const canUndoLearned = () =>
    Boolean(props.message.learned && !props.message.learned.undone && props.onUndoLearned);
  const inlineText = (text: string) => (
    <RichMessageText
      body={text}
      bots={props.bots}
      citations={props.message.citations}
      onSelectAgent={props.onSelectAgent}
      onOpenLink={props.onOpenLink}
      onOpenFile={(path) => props.onOpenFile?.(path, props.message.attachments ?? [])}
    />
  );

  return (
    <>
      <Show when={design()}>
        <div class="message-routine-tag">
          <span aria-hidden="true">↻</span>
          <strong>{t("routineDescribe")}</strong>
        </div>
      </Show>
      <Show when={routine()}>
        {(note) => (
          <div class="message-routine-tag">
            <span aria-hidden="true">↻</span>
            <strong>{note().name}</strong>
            <span>{t("routineNoteStep", { step: note().step, total: note().total })}</span>
          </div>
        )}
      </Show>
      <Show when={props.referencedMessage}>
        {(quoted) => (
          <div class="message-reply-context">
            <span>
              {quoted().author === "you"
                ? t("you")
                : (props.bots.find((bot) => bot.id === quoted().senderBotId)?.name ??
                  t("boardFilterCoworker"))}
            </span>
            <p>{quoted().body || frameWord("attachment")}</p>
          </div>
        )}
      </Show>
      <Show when={props.message.body}>
        <Show
          when={featureOn("rich-replies")}
          fallback={
            <p class="message-copy" classList={{ "message-collapsed": folded() }}>
              {inlineText(shown().text)}
            </p>
          }
        >
          <div class="message-copy message-rich" classList={{ "message-collapsed": folded() }}>
            <RichMarkdown body={shown().text} inline={inlineText} />
          </div>
        </Show>
        <Show when={foldable()}>
          <button
            type="button"
            class="message-expand"
            aria-expanded={expanded()}
            onClick={() => setExpanded((open) => !open)}
          >
            {expanded() ? `▴ ${t("msgFold")}` : `▾ ${t("msgShowFull")}`}
          </button>
        </Show>
      </Show>
      <Show when={props.message.details}>
        <details class="message-details">
          <summary>{t("mcpxInstallLog")}</summary>
          <pre dir="auto">{props.message.details}</pre>
        </details>
      </Show>
      <Show when={props.onQuickReply && !props.message.streaming && shown().choices.length > 0}>
        <fieldset class="quick-replies">
          <legend class="sr-only">{t("quickRepliesLabel")}</legend>
          <For each={shown().choices}>
            {(choice) => (
              <button
                type="button"
                class="quick-reply"
                onClick={() => props.onQuickReply?.(choice)}
              >
                {choice}
              </button>
            )}
          </For>
        </fieldset>
      </Show>
      <Show when={(props.attempts ?? 1) > 1}>
        <p class="message-attempts">{t("msgAttempts", { count: String(props.attempts) })}</p>
      </Show>
      <Show
        when={
          shownStatus() ||
          canResend() ||
          fault() ||
          // These two carry buttons without a title: they were never drawn before (A19).
          (props.message.learned?.source === "rule" && canUndoLearned()) ||
          (props.message.ruleStop && !props.message.ruleStop.answered)
        }
      >
        <div class="message-status">
          <Show when={shownStatus()}>
            <span />
          </Show>
          {shownStatus()}
          <Show when={canResend()}>
            <button
              type="button"
              class="message-resend"
              onClick={() => props.onResend?.(props.message.body)}
            >
              {t("sendAgain")}
            </button>
          </Show>
          <Show when={fault() && props.onFix}>
            <Show
              when={LIMIT_FIXES.has(props.message.fix ?? "ai-error") && props.offer}
              fallback={
                <button
                  type="button"
                  class="message-resend message-fix"
                  onClick={() => {
                    const reason = props.message.fix;
                    if (reason) props.onFix?.(reason);
                  }}
                >
                  {t(
                    fixOpened().has(props.message.id) ||
                      RESEND_FIXES.has(props.message.fix ?? "network")
                      ? props.message.resume
                        ? "resume"
                        : "sendAgain"
                      : FIX_LABELS[props.message.fix ?? "ai-error"],
                  )}
                </button>
              }
            >
              {(offer) => (
                <button
                  type="button"
                  class="message-resend message-fix"
                  onClick={() => props.onOffer?.()}
                >
                  {t(offer().kind === "ready" ? "offerUseAi" : "offerSignInAi", {
                    ai: PROVIDER_LABELS[offer().provider],
                  })}
                </button>
              )}
            </Show>
          </Show>
          <Show when={OTHER_AI_FIXES.has(fault() ?? "ai-error") && props.onOtherModel}>
            <button
              type="button"
              class="message-resend message-fix"
              // Another AI ready on this PC takes over in one press; without one, choose a model.
              onClick={() =>
                props.offer?.kind === "ready" ? props.onOffer?.() : props.onOtherModel?.()
              }
            >
              {props.offer?.kind === "ready"
                ? t("offerUseAi", { ai: PROVIDER_LABELS[props.offer.provider] })
                : t("fixOtherModel")}
            </button>
          </Show>
          <Show
            when={
              proOfferOn() &&
              ["free-limit", "usage-limit", "plan-too-small"].includes(fault() ?? "")
            }
          >
            <button
              type="button"
              class="message-resend message-fix"
              onClick={() => {
                void siteNotesApi()?.pro("interest", "limit");
                window.dispatchEvent(new CustomEvent("sahkarmi:open-pro"));
              }}
            >
              {t("proFromLimit")}
            </button>
          </Show>
          <Show
            when={
              canUndoLearned() &&
              props.message.learned?.source === "rule" &&
              // A rule too long to be read here is accepted on the Memory page.
              !props.message.body.endsWith("…")
            }
          >
            <button
              type="button"
              class="message-resend"
              onClick={() => props.onUndoLearned?.(props.message.id, true)}
            >
              {memoryWord("yes")}
            </button>
          </Show>
          <Show when={props.message.openFirst}>
            {(stop) => (
              <button
                type="button"
                class="message-resend"
                onClick={() => props.onOpenFirst?.(stop().url)}
              >
                {morningWord("open-site", { site: stop().site })}
              </button>
            )}
          </Show>
          <Show when={props.message.ruleStop && !props.message.ruleStop.answered}>
            <For each={["once", "off"] as const}>
              {(answer) => (
                <button
                  type="button"
                  class="message-resend"
                  onClick={() => props.onRuleStop?.(props.message.id, answer)}
                >
                  {ruleStopWord(answer)}
                </button>
              )}
            </For>
          </Show>
          <Show when={canUndoLearned()}>
            <button
              type="button"
              class="message-resend"
              title={t("learnedUndoHint")}
              onClick={() => props.onUndoLearned?.(props.message.id)}
            >
              {props.message.learned?.source === "rule" ? memoryWord("no") : t("learnedUndo")}
            </button>
          </Show>
        </div>
      </Show>
      <Show when={!mine() && !props.message.streaming && localSiteAddress(props.message.body)}>
        {(url) => (
          <button type="button" class="preview-offer" onClick={() => props.onOpenSite?.(url())}>
            <span aria-hidden="true">◧</span>
            <span>{t("previewOpen")}</span>
            <small title={url()}>{url()}</small>
          </button>
        )}
      </Show>
      <Show when={props.message.attachments?.length}>
        <AttachmentCards
          attachments={props.message.attachments ?? []}
          onPreview={props.onPreview}
          onAction={props.onAttachmentAction}
          onOpenPreview={props.onOpenPreview}
          offer={!mine()}
        />
      </Show>
    </>
  );
}

/** Every run of consecutive tool calls, keyed by the index of its first row. */
export function toolRunStarts(messages: BotMessage[]): Map<number, ToolCallSummary[]> {
  const runs = new Map<number, ToolCallSummary[]>();
  let current: ToolCallSummary[] | null = null;
  messages.forEach((message, index) => {
    if (message.kind === "tool" && message.tool) {
      if (!current) {
        current = [];
        runs.set(index, current);
      }
      current.push(message.tool);
    } else current = null;
  });
  return runs;
}

function sameTools(left: ToolCallSummary[] | null, right: ToolCallSummary[] | null): boolean {
  if (left === right) return true;
  if (!left || !right || left.length !== right.length) return false;
  return left.every((tool, index) => tool === right[index]);
}

/**
 * What the address bar opens, as Chrome does: a web address as typed, anything else as a Google
 * search. "localhost:3000" and "192.168.1.1" count as addresses.
 */
export function addressToUrl(value: string): string {
  const text = value.trim();
  // The browser opens web pages only, so anything else typed becomes a search.
  if (/^https?:\/\//i.test(text)) return text;
  const looksLikeAddress =
    !/\s/.test(text) &&
    (/^localhost(:\d+)?(\/|$)/i.test(text) ||
      /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/|$)/.test(text) ||
      /^[^/?#]+\.[a-z]{2,}(:\d+)?([/?#]|$)/i.test(text));
  if (looksLikeAddress) {
    return /^(localhost|\d{1,3}(\.\d{1,3}){3})/i.test(text) ? `http://${text}` : `https://${text}`;
  }
  return `https://www.google.com/search?q=${encodeURIComponent(text)}`;
}

import { displayName, roleLine } from "../display-name";
import { reasoningLabel } from "../effort-words";
import { lastWorkStopped } from "../last-work";
import { morningWord } from "../morning-words";
import { noteWord } from "../note-words";
import { pressFailed } from "../press-failed";
import { REVEAL_MESSAGE_EVENT } from "../reveal-message";
import { ruleStopWord } from "../rule-stop-words";

export { REVEAL_MESSAGE_EVENT };

/** The small toolbar under a message: react, copy, reply and a "more" menu. */
function MessageActions(props: {
  message: BotMessage;
  pickerOpen: boolean;
  moreOpen: boolean;
  expandedEmoji: boolean;
  copied: boolean;
  onTogglePicker: () => void;
  onToggleMore: () => void;
  onExpandEmoji: () => void;
  onReact: (emoji: MessageReaction | null) => void;
  onReply: () => void;
  onCopy: () => void;
  onCopyPlain: () => void;
  speaking: boolean;
  onReadAloud: () => void;
  onBranch?: () => void;
  onTogglePin?: () => void;
  onRemove?: () => void;
  pinned?: boolean;
  branchDisabled?: boolean;
}) {
  const fromBot = () => props.message.author === "bot";
  let moreButton: HTMLButtonElement | undefined;
  const emojiButton = (emoji: MessageReaction) => (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={props.message.reaction === emoji}
      aria-label={frameWord("react-with", { emoji })}
      onClick={() => props.onReact(props.message.reaction === emoji ? null : emoji)}
    >
      {emoji}
    </button>
  );

  return (
    <div
      class="message-actions"
      classList={{ "message-actions-open": props.pickerOpen || props.moreOpen }}
      role="toolbar"
      aria-label={frameWord("actions")}
    >
      <div class="message-action-popover-anchor">
        <button
          type="button"
          class="message-action-button"
          aria-label={frameWord("add-reaction")}
          aria-expanded={props.pickerOpen}
          onClick={() => props.onTogglePicker()}
        >
          <ReactionIcon />
        </button>
        <Show when={props.pickerOpen}>
          <div class="reaction-picker" role="menu" aria-label={frameWord("choose-reaction")}>
            <div class="reaction-picker-row">
              <For each={MESSAGE_REACTIONS}>{(emoji) => emojiButton(emoji)}</For>
              <button
                type="button"
                class="reaction-more-button"
                aria-label={frameWord("more-emoji")}
                aria-expanded={props.expandedEmoji}
                onClick={() => props.onExpandEmoji()}
              >
                <PlusIcon />
              </button>
            </div>
            <Show when={props.expandedEmoji}>
              <div class="reaction-picker-row reaction-picker-more">
                <For each={MORE_MESSAGE_REACTIONS}>{(emoji) => emojiButton(emoji)}</For>
              </div>
            </Show>
          </div>
        </Show>
      </div>
      <button
        type="button"
        class="message-action-button"
        aria-label={props.copied ? t("pinnedCopied") : frameWord("copy-message")}
        title={props.copied ? t("pinnedCopied") : t("pinnedCopy")}
        onClick={() => props.onCopy()}
      >
        <Show when={props.copied} fallback={<CopyIcon />}>
          <CheckIcon />
        </Show>
      </button>
      <button
        type="button"
        class="message-action-button"
        aria-label={frameWord("reply")}
        onClick={() => props.onReply()}
      >
        <ReplyIcon />
      </button>
      <div class="message-action-popover-anchor">
        <button
          ref={moreButton}
          type="button"
          class="message-action-button"
          aria-label={frameWord("more-actions")}
          aria-expanded={props.moreOpen}
          onClick={() => props.onToggleMore()}
        >
          <MoreIcon />
        </button>
        <Show when={props.moreOpen}>
          <Anchored class="message-more-menu" role="menu" anchor={() => moreButton}>
            <button type="button" role="menuitem" onClick={() => props.onCopy()}>
              <Show when={props.copied} fallback={<CopyIcon />}>
                <CheckIcon />
              </Show>
              <span>{props.copied ? t("pinnedCopied") : t("pinnedCopy")}</span>
            </button>
            <button type="button" role="menuitem" onClick={() => props.onCopyPlain()}>
              <CopyIcon />
              <span>{t("copyPlain")}</span>
            </button>
            <Show when={fromBot()}>
              <button type="button" role="menuitem" onClick={() => props.onReadAloud()}>
                <SpeakerIcon />
                <span>{props.speaking ? t("voiceStopReading") : t("voiceReadAloud")}</span>
              </button>
            </Show>
            <Show when={props.onTogglePin && props.message.body.trim()}>
              <button type="button" role="menuitem" onClick={() => props.onTogglePin?.()}>
                <span aria-hidden="true">📌</span>
                <span>{props.pinned ? t("pinUnpin") : t("pinPin")}</span>
              </button>
            </Show>
            <Show when={props.onRemove && !props.message.streaming}>
              <button
                type="button"
                role="menuitem"
                title={t("msgRemoveHint")}
                onClick={() => props.onRemove?.()}
              >
                <span aria-hidden="true">🗑</span>
                <span>{t("msgRemove")}</span>
              </button>
            </Show>
            <Show when={fromBot() && props.onBranch}>
              <button
                type="button"
                role="menuitem"
                disabled={props.branchDisabled}
                title={props.branchDisabled ? t("branchWait") : undefined}
                onClick={() => props.onBranch?.()}
              >
                <BranchIcon />
                <span>{t("branchFromHere")}</span>
              </button>
            </Show>
          </Anchored>
        </Show>
      </div>
    </div>
  );
}

export type { RichMessagePart };

/** Message words with links, inline images, @coworker tags, emphasis and citation pills. */
function RichMessageText(props: {
  body: string;
  bots: BotProfile[];
  citations?: KnowledgeCitation[];
  onSelectAgent: (botId: string) => void;
  onOpenLink: (url: string) => void;
  onOpenFile?: (path: string) => void;
}) {
  const parts = createMemo(() => richMessageParts(props.body, props.bots, props.citations));
  const openCitation = (citation: KnowledgeCitation) => {
    const open = window.sahkarmi.knowledge?.openSource;
    if (!open) return;
    void Promise.resolve(open(citation.kbId, citation.documentId)).catch(() => undefined);
  };
  return (
    <For each={parts()}>
      {(part): JSX.Element => {
        const citation = part.citation;
        if (citation) {
          return (
            <button
              type="button"
              class="citation-pill"
              title={`${citationTitle(citation)}\n${citation.excerpt.slice(0, 280)}`}
              aria-label={t("knowledgeCitationOpen", { name: citationTitle(citation) })}
              onClick={() => openCitation(citation)}
            >
              {part.text}
            </button>
          );
        }
        if (part.image) {
          return (
            <img
              class="message-inline-image"
              src={part.image}
              alt={part.text}
              title={part.text}
              loading="lazy"
              decoding="async"
            />
          );
        }
        const file = part.file;
        if (file) {
          return (
            <button
              type="button"
              class="message-link message-file-link own-look"
              title={file}
              onClick={() => props.onOpenFile?.(file)}
            >
              {part.text}
            </button>
          );
        }
        const url = part.url;
        if (url) {
          return (
            <a
              class="message-link"
              href={url}
              title={url}
              onClick={(event) => {
                event.preventDefault();
                props.onOpenLink(url);
              }}
            >
              <span class="message-link-icon" aria-hidden="true">
                <LinkIcon />
                <img
                  src={faviconUrl(url)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={(event) => event.currentTarget.remove()}
                />
              </span>
              {part.text}
            </a>
          );
        }
        const bot = part.bot;
        if (bot) {
          return (
            <button
              type="button"
              class="message-agent-tag"
              aria-label={t("boardOpenFile", { name: bot.name })}
              onClick={() => props.onSelectAgent(bot.id)}
            >
              <AgentAvatar bot={bot} />
              <span>{bot.name}</span>
            </button>
          );
        }
        if (part.emphasis === "strong") return <strong>{part.text}</strong>;
        if (part.emphasis === "code") return <code class="message-inline-code">{part.text}</code>;
        return part.text;
      }}
    </For>
  );
}

/** "GST_Rules.pdf, p. 14": where a cited excerpt comes from. */
export function citationTitle(citation: KnowledgeCitation): string {
  const where =
    citation.page !== null
      ? `p. ${citation.page}`
      : citation.slide !== null
        ? `slide ${citation.slide}`
        : citation.sheet
          ? `sheet ${citation.sheet}`
          : citation.heading
            ? citation.heading
            : "";
  return where ? `${citation.fileName}, ${where}` : citation.fileName;
}

/** "[S1]" and "[S1, S3]" become one pill per anchor that resolves to an excerpt. */
export function citationParts(text: string, citations: KnowledgeCitation[]): RichMessagePart[] {
  const byId = new Map(citations.map((citation) => [citation.id, citation]));
  const parts: RichMessagePart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(/\[(S\d{1,2}(?:\s*,\s*S\d{1,2})*)\]/g)) {
    const ids = (match[1] ?? "").split(/\s*,\s*/);
    const found = ids.map((id) => byId.get(id)).filter((c): c is KnowledgeCitation => Boolean(c));
    if (found.length !== ids.length) continue;
    const index = match.index ?? 0;
    if (index > cursor) parts.push({ text: text.slice(cursor, index) });
    for (const citation of found) parts.push({ text: citation.id, citation });
    cursor = index + match[0].length;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts;
}

/** Image sources a reply may show inline: web, Sahkarmi's attachment protocol, or a local file. */
function inlineImageSource(raw: string): string | null {
  const value = raw.trim();
  if (/^https?:\/\//i.test(value) || value.startsWith("sahkarmi-attachment://")) return value;
  const local = localFilePath(value);
  return local && /\.(png|jpe?g|gif|webp|avif|svg)$/i.test(local)
    ? (linkedFile(local).previewUrl ?? null)
    : null;
}

/** Links first, then @coworker tags, then emphasis, then citation anchors. */
function richMessageParts(
  body: string,
  bots: BotProfile[],
  citations?: KnowledgeCitation[],
): RichMessagePart[] {
  const result: RichMessagePart[] = [];
  for (const linked of linkedMessageParts(body, inlineImageSource)) {
    if (linked.url || linked.image || linked.file) {
      result.push(linked);
      continue;
    }
    for (const tagged of taggedMessageParts(linked.text, bots)) {
      if (tagged.bot) {
        result.push(tagged);
        continue;
      }
      for (const piece of emphasisParts(tagged.text)) {
        if (piece.emphasis || !citations?.length) result.push(piece);
        else result.push(...citationParts(piece.text, citations));
      }
    }
  }
  return result;
}

/** Inline **bold** and `code`, the Markdown coworkers use most in short replies. */
function emphasisParts(text: string): RichMessagePart[] {
  const parts: RichMessagePart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(/\*\*([^*\n]+)\*\*|`([^`\n]+)`/g)) {
    const index = match.index ?? 0;
    if (index > cursor) parts.push({ text: text.slice(cursor, index) });
    if (match[1] !== undefined) parts.push({ text: match[1], emphasis: "strong" });
    else parts.push({ text: match[2] ?? "", emphasis: "code" });
    cursor = index + match[0].length;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts;
}

/** The one button each failure note offers (shared/turn-failure.ts TURN_ERROR_REASONS). */
const FIX_LABELS: Record<NonNullable<BotMessage["fix"]>, MessageKey> = {
  "free-limit": "fixOpenAi",
  "usage-limit": "fixOpenAi",
  "sign-in": "fixOpenAi",
  "model-gone": "fixOpenAi",
  network: "sendAgain",
  "ai-silent": "sendAgain",
  "ai-refused": "sendAgain",
  "ai-error": "sendAgain",
  "chat-too-long": "fixNewChat",
  "plan-too-small": "fixOpenAi",
  "tool-server": "fixOpenMcp",
};
/** Sent for a fault's button: work that had begun goes on from there, the rest is sent again. */
const wayOn = (fault: BotMessage, task: string) => (fault.resume ? t("goOnFromThere") : task);
/** An own message that got no whole answer. */
const BROKEN_OFF = new Set(["Failed", "Interrupted"]);
const RESEND_FIXES = new Set<NonNullable<BotMessage["fix"]>>([
  "network",
  "ai-silent",
  "ai-refused",
  "ai-error",
]);
/**
 * Notes whose fix was opened (settings, a new sign-in): their one button is then "Send again".
 * Kept outside the page, which is gone while the settings are open.
 */
const [fixOpened, setFixOpened] = createSignal<ReadonlySet<string>>(new Set());
/** Failures any AI can have where another one may well answer. */
const OTHER_AI_FIXES = new Set<NonNullable<BotMessage["fix"]>>(["ai-silent", "ai-refused"]);
/** Failures where another AI on this PC can carry on (C0). */
const LIMIT_FIXES = new Set<NonNullable<BotMessage["fix"]>>(["free-limit", "usage-limit"]);

export function Conversation(props: ConversationProps) {
  const titleAura = statusAura(() => props.status);
  const agentReady = () => props.agentStatus.phase === "ready";
  // The app holds them: this chat is taken down when another screen opens.
  const [drafts, setDrafts] = untrack(() => props.drafts) ?? createSignal<ComposerDrafts>({});
  /** The + menu by the message box (design D114): a few less common actions. */
  const [plusOpen, setPlusOpen] = createSignal(false);
  let plusButton: HTMLButtonElement | undefined;
  const [attachmentBusy, setAttachmentBusy] = createSignal(false);
  const [composerError, setComposerError] = createSignal<string | null>(null);
  const [settingsSaveError, setSettingsSaveError] = createSignal<string | null>(null);
  const [submitting, setSubmitting] = createSignal(false);
  const [dropActive, setDropActive] = createSignal(false);
  // After a crash reload each coworker's right panel (the browser most of all) opens again.
  const [rightPanels, setRightPanels] = createSignal<Record<string, RightPanelMode>>(
    (readOpenScreen()?.panels ?? {}) as Record<string, RightPanelMode>,
  );
  createEffect(() => saveOpenScreen({ panels: rightPanels() }));
  const [settingsName, setSettingsName] = createSignal("");
  const [settingsTitle, setSettingsTitle] = createSignal("");
  const [settingsDescription, setSettingsDescription] = createSignal("");
  const [settingsNotifications, setSettingsNotifications] = createSignal(true);
  const [settingsModel, setSettingsModel] = createSignal<AgentModelId>("gpt-5.6-luna");
  const [settingsReasoning, setSettingsReasoning] = createSignal<AgentReasoningEffort>("medium");
  const [onboardingBots, setOnboardingBots] = createSignal<Record<string, true>>({});
  const [modelConfirmedBots, setModelConfirmedBots] = createSignal<Record<string, true>>({});
  const [completedOnboardingBots, setCompletedOnboardingBots] = createSignal<Record<string, true>>(
    {},
  );
  const [avatarPickerOpen, setAvatarPickerOpen] = createSignal(false);
  const [avatarModel, setAvatarModel] = createSignal<CrewAvatar | null>(null);
  /** The character the coworker shows now (a stable one when none was chosen). */
  const shownCrew = () => avatarModel() ?? stableCrewMember(props.bot?.id).id;
  const [browserAddress, setBrowserAddress] = createSignal("https://www.google.com");
  const [scheduleMode, setScheduleMode] = createSignal(false);
  /**
   * The exact model, effort and "run on schedule" sit behind one "More options" button when the
   * simple Quick / Careful / Free choice is on screen. The owner's own choice is remembered, and
   * the row always shows while a schedule is being set or a model change is waiting.
   */
  const [extrasChoice, setExtrasChoice] = createSignal<boolean | null>(storedExtrasChoice());
  const extrasOpen = () =>
    scheduleMode() ||
    Boolean(pendingRuntimeDetail()) ||
    (extrasChoice() ?? !featureOn("simple-home"));
  function toggleExtras() {
    const next = !extrasOpen();
    setExtrasChoice(next);
    try {
      window.localStorage.setItem(EXTRAS_CHOICE_KEY, next ? "open" : "closed");
    } catch {
      // The choice still holds until the app closes.
    }
  }
  // Chat commands for Ctrl+K and "/" in the message box, while this chat is on screen.
  onCleanup(registerCommands("chat", () => (props.bot ? chatCommands() : [])));
  function chatCommands(): Command[] {
    const press = (selector: string) => () =>
      document.querySelector<HTMLButtonElement>(selector)?.click();
    const chat = (command: Omit<Command, "breadcrumbKey" | "chat">): Command => ({
      ...command,
      breadcrumbKey: "cmdGroupChat",
      chat: true,
    });
    const list: Command[] = [
      chat({
        id: "chat:attach",
        labelKey: "attachFile",
        aliases: ["file", "upload", "paperclip", "photo"],
        run: () => chooseAttachments(),
      }),
      chat({
        id: "chat:schedule",
        labelKey: "runOnSchedule",
        aliases: ["schedule", "every day", "repeat", "later"],
        run: () => setScheduleMode(true),
      }),
      chat({
        id: "chat:export",
        labelKey: "cmdExportChat",
        aliases: ["export", "download", "save chat"],
        // The export menu keeps its own open state: press its header button.
        run: press(".workflow-export-header"),
      }),
      chat({
        id: "chat:browser",
        labelKey: "showBrowser",
        aliases: ["web", "website", "internet"],
        run: () => showBrowserPanel(),
      }),
      chat({
        id: "chat:inspector-files",
        labelKey: "cmdInspectorFiles",
        aliases: ["files", "folder", "documents"],
        run: () => setActiveRightPanel("files"),
      }),
      chat({
        id: "chat:inspector-schedule",
        labelKey: "cmdInspectorSchedule",
        aliases: ["schedule this", "schedules", "timetable"],
        run: () => setActiveRightPanel("schedule"),
      }),
      chat({
        id: "chat:coworker-settings",
        labelKey: "cmdCoworkerSettings",
        aliases: ["instructions", "model", "avatar"],
        run: () => setActiveRightPanel("settings"),
      }),
    ];
    // Offered only while their buttons are on screen (a coworker at work; the owner in control).
    if (document.querySelector(".side-question-open")) {
      list.push(
        chat({
          id: "chat:ask-side",
          labelKey: "sideAskOpen",
          aliases: ["ask", "side question"],
          run: press(".side-question-open"),
        }),
      );
    }
    if (document.querySelector(".teach-start")) {
      list.push(
        chat({
          id: "chat:teach",
          labelKey: "teachStart",
          aliases: ["teach", "record"],
          run: press(".teach-start"),
        }),
      );
    }
    return list;
  }
  const [cadenceDraft, setCadenceDraft] = createSignal<CadenceDraft>(defaultCadenceDraft());
  const [scheduleNotice, setScheduleNotice] = createSignal<string | null>(null);
  const [handBackNote, setHandBackNote] = createSignal("");
  const [mediaPreview, setMediaPreview] = createSignal<MediaPreview | null>(null);
  const [openReactionMessageId, setOpenReactionMessageId] = createSignal<string | null>(null);
  const [openMoreMessageId, setOpenMoreMessageId] = createSignal<string | null>(null);
  const [expandedEmojiMessageId, setExpandedEmojiMessageId] = createSignal<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = createSignal<string | null>(null);
  const [pins, setPins] = createSignal<PinnedMessage[]>([]);
  createEffect(() => {
    const botId = props.bot?.id;
    setPins([]);
    if (!botId || !window.sahkarmi.pins) return;
    void window.sahkarmi.pins
      .list(botId)
      .then((list) => {
        if (props.bot?.id === botId) setPins(list);
      })
      .catch(() => undefined);
  });
  // The suggested next message: once the coworker has answered and the box is empty, a free AI
  // proposes what the owner may want to send next. One ask per answer; Tab takes it.
  const [suggestion, setSuggestion] = createSignal<{ forId: string; text: string } | null>(null);
  /** How the message being written began (anonymous usage data: a word, never the text). */
  const [startKind, setStartKind] = createSignal<"typed" | "suggestion" | "voice">("typed");
  let suggestedFor = "";
  let suggestTimer: ReturnType<typeof setTimeout> | undefined;
  let suggestToken = 0;
  const isSaid = (message: BotMessage) =>
    (message.kind === "text" || !message.kind) && Boolean(message.body.trim());
  // Only the newest said line matters here: read from the end instead of trimming every body.
  const lastAnswer = createMemo(() => {
    for (let index = props.messages.length - 1; index >= 0; index -= 1) {
      const message = props.messages[index];
      if (!message || !isSaid(message)) continue;
      return message.author === "bot" && !message.streaming ? { last: message } : null;
    }
    return null;
  });
  /** The last thing in the chat is a failure (its note, or the owner's own unsent message). */
  const failedLast = () => {
    const last = props.messages.at(-1);
    return Boolean(last && (last.fix || last.status === "Failed"));
  };
  /** The failure note that stands below this message of the owner, if there is one. */
  const failureBelow = (messageId: string) => {
    const at = props.messages.findIndex((item) => item.id === messageId);
    const next = props.messages.slice(at + 1);
    const end = next.findIndex((item) => item.author === "you");
    return (end < 0 ? next : next.slice(0, end)).findLast((item) => item.fix)?.fix;
  };
  /** Said elsewhere: by the note below, or the app itself carried this message on (fault 79). */
  const brokeOffSaid = (message: BotMessage) => {
    if (!BROKEN_OFF.has(message.status ?? "")) return false;
    if (failureBelow(message.id)) return true;
    const at = props.messages.findIndex((item) => item.id === message.id);
    const next = props.messages.slice(at + 1).find((item) => item.author === "you");
    return Boolean(next?.body.startsWith("[Continue] "));
  };
  /** The owner wrote again after this fault: its buttons are of no use any more (A20). */
  const faultOver = (messageId: string) => {
    const at = props.messages.findIndex((item) => item.id === messageId);
    return props.messages.slice(at + 1).some((item) => item.author === "you");
  };
  /** The owner's message above says "Stopped" or "Failed" already. */
  const stopSaid = (message: BotMessage) =>
    message.author === "bot" &&
    BROKEN_OFF.has(message.status ?? "") &&
    props.messages
      .slice(0, props.messages.indexOf(message))
      .findLast((item) => item.author === "you")?.status === message.status;
  /** Another AI for this coworker: after the free AI's limit, or when any AI stays silent. */
  const otherAi = (fix: BotMessage["fix"]) => {
    const current = props.bot && providerForModel(props.bot.model);
    if (!current || (current !== "opencode" && !OTHER_AI_FIXES.has(fix ?? "ai-error"))) return null;
    return aiOfferFor(props.agentStatus.providers, current);
  };
  /** This coworker waits for the owner's help in the browser. */
  const helpAsked = (): { kind?: string; seen?: boolean } | undefined => {
    if (scheduleMode()) return undefined;
    const asked = props.takeover.requests.find((request) => request.botId === props.bot?.id);
    // An open password card is the same request, for whoever signs in on the page instead.
    const card = asked ? undefined : props.secureInputs?.find((one) => one.botId === props.bot?.id);
    return asked ?? (card && { kind: /^(otp|pin)$/.test(card.kind) ? "code" : "sign_in" });
  };
  const helpIsSignIn = () => /^(sign_in|code)$/.test(helpAsked()?.kind ?? "");
  const helpLine = createMemo(() =>
    helpAsked()
      ? helpReadyLine(
          props.messages
            .filter((message) => message.author === "you" && message.body.trim())
            .slice(-5)
            .map((message) => message.body)
            .reverse(),
          helpIsSignIn(),
          { language: language(), line: t("takeoverDone") },
        )
      : "",
  );
  /** The button and the ready line are one act: this message, which is the hand-back (3q). */
  const sayHelpDone = () => {
    // A note typed beside the page goes along, whichever "Done" is pressed (63).
    const note = handBackNote().trim();
    setHandBackNote("");
    void submitMessage(note ? `${helpLine()}\n${note}` : helpLine());
  };
  const shownSuggestion = () => {
    // Once the app saw it done, nothing is left to say.
    if (helpAsked()) return helpAsked()?.seen ? null : helpLine();
    const current = suggestion();
    return current && current.forId === lastAnswer()?.last.id && !agentActivity() && !failedLast()
      ? current.text
      : null;
  };
  createEffect(() => {
    const answer = lastAnswer();
    const botId = props.bot?.id;
    clearTimeout(suggestTimer);
    if (!answer || !botId || agentActivity() || !nextSuggestion()) return;
    const ask = window.sahkarmi.home?.suggestNext;
    const key = `${botId}:${answer.last.id}`;
    if (!ask || suggestedFor === key) return;
    suggestTimer = setTimeout(() => {
      // Only for the chat the owner is looking at, with nothing typed yet.
      if (!document.hasFocus() || currentDraft().text.trim() || props.bot?.id !== botId) return;
      suggestedFor = key;
      suggestToken += 1;
      const token = suggestToken;
      void ask({
        coworkerName: props.bot?.name ?? "",
        coworkerRole: props.bot?.role ?? "",
        recent: props.messages
          .filter(isSaid)
          .slice(-8)
          .map((message) => ({
            from: message.author === "you" ? ("owner" as const) : ("coworker" as const),
            text: message.body,
          })),
        language: new Intl.DisplayNames(["en"], { type: "language" }).of(language()) ?? "",
      })
        .then((text) => {
          if (token === suggestToken && text) setSuggestion({ forId: answer.last.id, text });
        })
        .catch(() => undefined);
    }, 1_200);
  });
  onCleanup(() => clearTimeout(suggestTimer));

  /** The owner removes one message from this chat; the coworker's AI is not disturbed. */
  async function removeMessage(messageId: string) {
    const botId = props.bot?.id;
    setOpenMoreMessageId(null);
    if (!botId) return;
    try {
      await window.sahkarmi.agent.hideMessage?.({ botId, messageId });
    } catch (error) {
      setComposerError(errorText(error));
    }
  }

  async function togglePin(messageId: string, text: string) {
    const botId = props.bot?.id;
    setOpenMoreMessageId(null);
    if (!botId || !window.sahkarmi.pins) return;
    // The pin shows (or goes) at once (P1-9); a failed save puts the list back.
    const before = pins();
    setPins(
      before.some((pin) => pin.messageId === messageId)
        ? before.filter((pin) => pin.messageId !== messageId)
        : [...before, { botId, messageId, text, pinnedAt: new Date().toISOString() }],
    );
    try {
      setPins(await window.sahkarmi.pins.toggle({ botId, messageId, text }));
    } catch (error) {
      setPins(before);
      showToast({ text: t("toastSaveFailed"), tone: "error" });
      setComposerError(errorText(error));
    }
  }
  // The side pane has one width for all its tabs: the Browser's (browserPanelWidth).
  const [browserCompact, setBrowserCompactSignal] = createSignal(readBrowserCompact());
  /** Width to go back to after "Expand browser"; null while not expanded. */
  const [browserFullscreen, setBrowserFullscreen] = createSignal(false);
  // Open Dive runs in its own pop-up window, on Windows and Mac (where the voice engine runs).
  /** A request, a sign-in field or a question waits for the person. */
  const personNeeded = () =>
    Boolean(props.pendingApprovals?.length || props.secureInputs?.length || props.prompt);
  /** Everything that waits for the person, in the order it is shown above the message box. */
  const dockItems = createMemo(() => [
    ...(props.secureInputs ?? []).map((secure) => ({
      id: `secure:${secure.id}`,
      secure,
      approval: null,
    })),
    ...(props.onDecideApproval ? (props.pendingApprovals ?? []) : []).map((approval) => ({
      id: `approval:${approval.id}`,
      secure: null,
      approval,
    })),
    ...(props.prompt ? [{ id: "prompt", secure: null, approval: null }] : []),
  ]);
  let dockElement: HTMLDivElement | undefined;
  const [dockChoice, setDockChoice] = createSignal<string | null>(null);
  const dockId = createMemo<string | null>((before) => {
    const items = dockItems();
    const has = (id: string | null | undefined) => items.some((item) => item.id === id);
    const chosen = dockChoice();
    if (has(chosen)) return chosen;
    // Something typed in the open card is never swept away by a newer, more urgent one.
    const typing = untrack(() =>
      Boolean(
        dockElement?.contains(document.activeElement) &&
          document.activeElement?.matches("input, textarea"),
      ),
    );
    if (typing && has(before)) return before ?? null;
    return items[0]?.id ?? null;
  }, null);
  const dockItem = () => dockItems().find((item) => item.id === dockId());
  function showNextInDock() {
    const items = dockItems();
    const at = items.findIndex((item) => item.id === dockId());
    setDockChoice(items[(at + 1) % items.length]?.id ?? null);
  }
  const liveSupported = () => {
    const platform = document.documentElement.dataset.platform;
    return (
      openDiveOn() &&
      Boolean(window.sahkarmi.live) &&
      (platform === "win32" || platform === "darwin")
    );
  };
  createEffect(
    on(
      () => props.bot?.id,
      () => setBrowserFullscreen(false),
      { defer: true },
    ),
  );
  const [browserPreviews, setBrowserPreviews] = createSignal<Record<string, string>>({});
  const [voiceStartRequest, setVoiceStartRequest] = createSignal(0);
  const [browserPanelWidth, setBrowserPanelWidth] = createSignal(
    readPanelWidth(
      BROWSER_PANEL_STORAGE_KEY,
      browserPanelDefault(),
      BROWSER_PANEL_MIN,
      BROWSER_PANEL_MAX,
    ),
  );
  const selectedModel = () => props.modelOptions.find((option) => option.id === settingsModel());
  const reasoningOptions = (): AgentReasoningEffort[] =>
    selectedModel()?.supportedReasoningEfforts ?? ["medium"];
  const runtimeLabel = (model: AgentModelId, effort: AgentReasoningEffort) =>
    `${props.modelOptions.find((option) => option.id === model)?.name ?? model} · ${reasoningLabel(effort)}`;
  /** A model or effort chosen during a turn: explains which runs now and which comes next. */
  const pendingRuntimeDetail = () => {
    const bot = props.bot;
    const pending = bot?.pendingRuntime;
    if (!bot || !pending) return null;
    return t("afterThisTurnDetail", {
      current: runtimeLabel(bot.model, bot.reasoningEffort),
      next: runtimeLabel(pending.model, pending.reasoningEffort),
    });
  };
  const providerName = () =>
    props.bot ? PROVIDER_LABELS[providerForModel(props.bot.model)] : "The AI service";
  const onboardingActive = () => {
    const botId = props.bot?.id;
    return Boolean(botId && onboardingBots()[botId]);
  };
  const onboardingModelConfirmed = () => {
    const botId = props.bot?.id;
    return onboardingActive() && Boolean(botId && modelConfirmedBots()[botId]);
  };
  const onboardingModelRequired = () =>
    agentReady() && onboardingActive() && !onboardingModelConfirmed();
  const currentDraft = (): ComposerDraft => {
    const botId = props.bot?.id;
    return (botId && drafts()[botId]) || EMPTY_DRAFT;
  };
  // Codex and Claude take a text message into the running task; other models queue it.
  const canSteer = () =>
    !!props.bot &&
    ["codex", "claude"].includes(providerForModel(props.bot.model)) &&
    !currentDraft().attachments.length;
  // Messages hidden above the window, per coworker. Fixed when a chat first loads, so new
  // messages extend the window instead of pushing older ones out while you read.
  const [hiddenBefore, setHiddenBefore] = createSignal<Record<string, number>>({});
  createEffect(() => {
    const botId = props.bot?.id;
    const count = props.messages.length;
    if (!botId || !props.loaded || count === 0) return;
    if (untrack(hiddenBefore)[botId] !== undefined) return;
    setHiddenBefore((current) => ({ ...current, [botId]: Math.max(0, count - MESSAGE_WINDOW) }));
  });
  // How many of the newest messages are drawn so far in the chat that was just opened.
  const [drawn, setDrawn] = createSignal<{ botId: string | undefined; count: number }>({
    botId: undefined,
    count: FIRST_LOOK,
  });
  const drawnCount = () => (drawn().botId === props.bot?.id ? drawn().count : FIRST_LOOK);
  const hiddenInWindow = createMemo(() =>
    Math.min(hiddenBefore()[props.bot?.id ?? ""] ?? 0, props.messages.length),
  );
  const hiddenCount = createMemo(() =>
    Math.max(hiddenInWindow(), props.messages.length - drawnCount(), 0),
  );
  const allDrawn = createMemo(() => hiddenCount() === hiddenInWindow());
  createEffect(() => {
    const botId = props.bot?.id;
    if (!props.loaded || props.messages.length === 0 || drawnCount() === Infinity) return;
    if (allDrawn()) {
      setDrawn({ botId, count: Infinity });
      return;
    }
    const count = drawnCount() + FIRST_LOOK;
    const next = requestAnimationFrame(() => {
      const element = scrollElement;
      const fromBottom = element ? element.scrollHeight - element.scrollTop : 0;
      setDrawn({ botId, count });
      // Whoever already scrolled up keeps the place; at the end the chat holds itself there.
      if (element && !follow?.following) element.scrollTop = element.scrollHeight - fromBottom;
    });
    onCleanup(() => cancelAnimationFrame(next));
  });
  const shownMessages = createMemo(() =>
    withoutOldFaults(
      withoutQuietCheckIns(
        hiddenCount() === 0 ? props.messages : props.messages.slice(hiddenCount()),
      ),
    ),
  );
  // A request sent again after it failed shows once, with how many attempts it took.
  const retries = createMemo(() => foldRetries(shownMessages()));
  // Which rows start a run of tool calls, found once per list change instead of once per row.
  const toolRuns = createMemo(() => toolRunStarts(shownMessages()));
  function showEarlier(toIndex?: number) {
    const botId = props.bot?.id;
    if (!botId || !scrollElement) return;
    const element = scrollElement;
    const fromBottom = element.scrollHeight - element.scrollTop;
    setDrawn({ botId, count: Infinity });
    setHiddenBefore((current) => ({
      ...current,
      [botId]: Math.max(
        0,
        toIndex === undefined ? hiddenCount() - MESSAGE_WINDOW : Math.min(hiddenCount(), toIndex),
      ),
    }));
    // Keep what you were reading in place while older messages appear above it.
    if (toIndex === undefined) {
      requestAnimationFrame(() => {
        element.scrollTop = element.scrollHeight - fromBottom;
      });
    }
  }
  /** Loads the next older messages when the "Show earlier" button scrolls into view. */
  function watchEarlier(button: HTMLButtonElement) {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && hiddenCount() > 0) showEarlier();
      },
      { root: scrollElement ?? null, rootMargin: "200px 0px 0px 0px" },
    );
    observer.observe(button);
    onCleanup(() => observer.disconnect());
  }
  const messagesById = createMemo(
    () => new Map(props.messages.map((message) => [message.id, message] as const)),
  );
  const replyTarget = () => {
    const id = currentDraft().replyToMessageId;
    return id ? messagesById().get(id) : undefined;
  };
  const activeRightPanel = (): RightPanelMode => {
    const botId = props.bot?.id;
    if (!botId) return "none";
    return rightPanels()[botId] ?? "none";
  };
  const screenOpen = () => activeRightPanel() === "browser";
  /** The full browser panel is on screen (not shrunk to the compact preview card). */
  const browserLive = () => screenOpen() && !browserCompact();
  /** A dialog or menu lies over the page: a still picture stands in for the live view. */
  const [paneHidden, setPaneHidden] = createSignal(false);
  const [paneStill, setPaneStill] = createSignal<string | null>(null);
  /** The live page is drawn in the panel (open, full size and not covered). */
  const browserShown = () => browserLive() && !paneHidden();
  const settingsOpen = () => activeRightPanel() === "settings";
  const filesOpen = () => activeRightPanel() === "files";
  const scheduleOpen = () => activeRightPanel() === "schedule";
  const previewOpen = () => activeRightPanel() === "preview";
  // Once a tab has been opened for this coworker it stays mounted (hidden while another tab is
  // on), so switching back is instant; changing coworker starts fresh.
  const [previewKept, setPreviewKept] = createSignal(false);
  const [inspectorKept, setInspectorKept] = createSignal(false);
  createEffect(() => {
    if (previewOpen()) setPreviewKept(true);
    if (filesOpen() || scheduleOpen()) setInspectorKept(true);
  });
  createEffect(
    on(
      () => props.bot?.id,
      () => {
        setPreviewKept(previewOpen());
        setInspectorKept(filesOpen() || scheduleOpen());
      },
      { defer: true },
    ),
  );
  /** The file each coworker's Preview tab shows, kept on this computer across restarts. */
  const [previewFiles, setPreviewFiles] = createSignal<Record<string, string>>(readPreviewFiles());
  createEffect(() => writePreviewFiles(previewFiles()));
  const [askedLink, setAskedLink] = createSignal<string | null>(null);
  onCleanup(
    window.sahkarmi.agent.onPreviewLink?.((url) => {
      if (previewOpen()) setAskedLink(url);
    }) ?? (() => undefined),
  );
  /** Files opened from a link in an answer that carry no card of their own. */
  const [linkedFiles, setLinkedFiles] = createSignal<AttachmentSummary[]>([]);
  /** Viewable files of this chat, newest first. */
  const chatFiles = createMemo(() => {
    const files: AttachmentSummary[] = [...linkedFiles()];
    const seen = new Set<string>(files.map((file) => file.id));
    for (let index = props.messages.length - 1; index >= 0; index -= 1) {
      for (const file of props.messages[index]?.attachments ?? []) {
        // Screen captures have their own Screen snapshot; they do not crowd the Preview list.
        if (
          seen.has(file.id) ||
          file.origin ||
          SCREEN_CAPTURE_NAME.test(file.name) ||
          previewKindOf(file.name) === "other"
        )
          continue;
        seen.add(file.id);
        files.push(file);
      }
    }
    return files;
  });
  const previewFile = () => {
    const botId = props.bot?.id;
    const id = botId ? previewFiles()[botId] : undefined;
    return id ? (chatFiles().find((file) => file.id === id) ?? null) : null;
  };
  /** A newer file with the same name: the coworker changed it ("Updated"). */
  const newerPreview = () => {
    const current = previewFile();
    if (!current) return null;
    const newest = chatFiles().find((file) => file.name === current.name);
    return newest && newest.id !== current.id ? newest : null;
  };
  /** Opens on a click only; the owner's typing is never interrupted. */
  function openPreviewPane(file: AttachmentSummary) {
    const botId = props.bot?.id;
    if (!botId) return;
    // Part E: Preview opened, by file kind (the name itself is never sent).
    void import("../usage-counts").then((counts) => counts.countPreview(file.name));
    setAskedLink(null);
    setPreviewFiles((current) => ({ ...current, [botId]: file.id }));
    // A preview is the content: the shared pane width is raised to a useful one (480 px, or 45%
    // of the window when there is room), never below the chat's 420 px. Never lowered.
    const room = (conversationPanel?.clientWidth || window.innerWidth) - 420;
    const wanted = Math.min(room, Math.max(480, Math.round(window.innerWidth * 0.45)));
    if (browserPanelWidth() < wanted) {
      setBrowserPanelWidth(wanted);
      savePanelWidth(BROWSER_PANEL_STORAGE_KEY, wanted);
    }
    setActiveRightPanel("preview");
  }
  const browserTabs = createMemo((): BrowserTab[] => {
    const bot = props.bot;
    if (!bot) return [];
    return props.browserTabs.filter((tab) =>
      tab.ownerBotId
        ? tab.ownerBotId === bot.id
        : bot.threadId !== null && tab.ownerThreadId === bot.threadId,
    );
  });
  const activeBrowserTab = () =>
    browserTabs().find((tab) => tab.id === props.activeBrowserTabId) ?? browserTabs()[0];
  /** In the strip: pages that are awake, wait for the owner (first) or are shown. */
  const stripTabs = createMemo(() => {
    const shown = activeBrowserTab()?.id;
    return browserTabs()
      .filter((tab) => !tab.asleep || tab.needsYou || tab.id === shown)
      .sort((left, right) => Number(right.needsYou ?? false) - Number(left.needsYou ?? false));
  });
  const otherTabs = createMemo(() => {
    const inStrip = new Set(stripTabs().map((tab) => tab.id));
    return browserTabs().filter((tab) => !inStrip.has(tab.id));
  });
  const [moreTabsOpen, setMoreTabsOpen] = createSignal(false);
  createEffect(on([() => props.bot?.id, browserShown], () => setMoreTabsOpen(false)));
  /** The owner asked to see a page or file (A13 point 37): the pane goes there and says so. */
  createEffect(
    on(
      () => props.showRequest,
      (request) => {
        if (!request || request.botId !== props.bot?.id) return;
        void (async () => {
          let shown = true;
          if (request.file) shown = await openLinkedFile(request.file, []);
          else if (request.tabId) openBrowserPage(request.tabId);
          await window.sahkarmi.browser.answerShow?.(request.requestId, shown && !document.hidden);
        })().catch(() => undefined);
      },
    ),
  );
  const activeBrowserControl = createMemo((): BrowserControlSession | undefined => {
    const sessions = props.browserControlState.sessions;
    const tabThread = activeBrowserTab()?.ownerThreadId;
    let mine = tabThread ? sessions.filter((session) => session.threadId === tabThread) : [];
    if (mine.length === 0) {
      const thread = props.bot?.threadId;
      mine = thread ? sessions.filter((session) => session.threadId === thread) : [];
    }
    if (mine.length === 0) return undefined;
    const acting = mine
      .filter((session) => session.phase === "acting")
      .sort((left, right) =>
        left.startedAt < right.startedAt ? 1 : left.startedAt > right.startedAt ? -1 : 0,
      );
    return acting[0] ?? mine[mine.length - 1];
  });
  // A control session ends 1.2 s after each browser step, while the coworker thinks about the
  // next one. The strip above the page, the tab mark and the dots stay until the task ends, so
  // nothing appears and disappears between steps and the page never jumps up and down.
  const [heldBrowserControl, setHeldBrowserControl] = createSignal<BrowserControlSession>();
  createEffect(() => {
    const live = activeBrowserControl();
    if (live) {
      setHeldBrowserControl({ ...live, phase: "waiting" });
      return;
    }
    const held = untrack(heldBrowserControl);
    if (held && held.turnId !== props.activeTurnId) setHeldBrowserControl(undefined);
  });
  const shownBrowserControl = () => activeBrowserControl() ?? heldBrowserControl();
  const botForThread = (threadId: string | null | undefined) =>
    threadId ? props.bots.find((bot) => bot.threadId === threadId) : undefined;
  const browserControlBot = () => botForThread(shownBrowserControl()?.threadId);
  const browserControlForTab = (tab: BrowserTab): BrowserControlSession | undefined => {
    const sessions = props.browserControlState.sessions;
    const exact = sessions.find((session) => session.tabId === tab.id);
    if (exact) return exact;
    const shown = activeBrowserTab()?.id === tab.id;
    const live = shown
      ? sessions.find((session) => session.tabId === null && session.threadId === tab.ownerThreadId)
      : undefined;
    if (live) return live;
    const held = heldBrowserControl();
    return held && (held.tabId === tab.id || (held.tabId === null && shown)) ? held : undefined;
  };
  const browserControllerForTab = (tab: BrowserTab) =>
    botForThread(browserControlForTab(tab)?.threadId);
  const agentActivity = (): "Working" | "Queued" | null => {
    const deliveries = props.queue?.deliveries ?? [];
    if (
      props.activeTurnId ||
      deliveries.some((delivery) => delivery.status === "starting" || delivery.status === "running")
    ) {
      return "Working";
    }
    if (props.queue && !props.queue.paused && deliveries.some((d) => d.status === "queued")) {
      return "Queued";
    }
    return null;
  }; // A finished turn's steps fold into one "Worked for 42 s · 7 steps" line.
  const turnFolds = createMemo(() =>
    foldFinishedTurns(shownMessages(), agentActivity() === "Working"),
  );

  // Live activity: derived from real events; the clock only ticks while something is shown.
  const [activityNow, setActivityNow] = createSignal(Date.now());
  const activity = createMemo(() =>
    deriveActivity({
      queue: props.queue,
      activeTurnId: props.activeTurnId,
      messages: props.messages,
      retry: props.activityRetry ?? null,
      waitingForUser: Boolean(props.prompt),
      waitingForApproval: props.waitingForApproval === true,
      waitingForHelp:
        (props.secureInputs?.length ?? 0) > 0 ||
        props.takeover.requests.some((request) => request.botId === props.bot?.id),
      outcome: props.turnOutcome ?? null,
      now: activityNow(),
      sending: submitting(),
    }),
  );
  const [activeSince, setActiveSince] = createSignal<number | null>(null);
  createEffect(() => {
    const active = isActivePhase(activity().phase);
    if (active && activeSince() === null) setActiveSince(Date.now());
    if (!active && activeSince() !== null) setActiveSince(null);
  });
  createEffect(
    on(
      () => props.turnOutcome?.at,
      () => setActivityNow(Date.now()),
    ),
  );
  createEffect(() => {
    if (activity().phase === "idle") return;
    const timer = window.setInterval(() => setActivityNow(Date.now()), 1_000);
    onCleanup(() => window.clearInterval(timer));
  });
  // Each new task counts toward whether this coworker's tool steps start open (tool-trust.ts).
  createEffect(
    on(
      () => props.activeTurnId,
      (turnId) => {
        const botId = props.bot?.id;
        if (turnId && botId) noteToolTurn(botId);
      },
      { defer: true },
    ),
  );
  // Silence from the provider: nothing of the running turn (text, a thought, a step) has arrived
  // for a while. The count restarts after a question or an approval, which is not silence.
  const [lastUpdateAt, setLastUpdateAt] = createSignal<number | null>(null);
  createEffect(
    on(
      () => [
        props.activeTurnId,
        props.messages.length,
        props.messages.at(-1)?.body.length ?? 0,
        props.messages.at(-1)?.status ?? "",
        props.messages.at(-1)?.tool?.status ?? "",
        Boolean(props.prompt),
        props.waitingForApproval === true,
      ],
      () => setLastUpdateAt(props.activeTurnId ? Date.now() : null),
    ),
  );
  const [online, setOnline] = createSignal(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  onMount(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    onCleanup(() => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    });
  });
  const silenceMs = () => {
    const since = lastUpdateAt();
    if (!since || !props.activeTurnId || props.prompt || props.waitingForApproval) return 0;
    return Math.max(0, activityNow() - since);
  };
  const noInternet = () => !online() && silenceMs() >= OFFLINE_NOTICE_MS;
  // "Keep waiting" hides the stuck line until the next step arrives (a new lastUpdateAt).
  const [keptWaitingAt, setKeptWaitingAt] = createSignal<number | null>(null);
  /** One step holds the work up and is stopped by itself: it is named (fault 41). */
  const silentStep = () => {
    const silent = silenceMs();
    if (!online() || silent < STEP_TOLD_MS || silent >= STEP_STOPPED_BY_MS) return null;
    if (waitsOnPage() || props.takeover.humanInControl || helpAsked()) return null;
    const turn = props.messages.filter((message) => message.turnId === props.activeTurnId);
    return limitedStep(turn)?.tool?.name ?? null;
  };
  const stuck = () =>
    online() &&
    silenceMs() >= STUCK_MS &&
    keptWaitingAt() !== lastUpdateAt() &&
    silentStep() === null;
  /** Nothing of this turn has come yet: the AI's program is still starting. */
  const notStarted = () =>
    !props.messages.some((item) => item.author === "bot" && item.turnId === props.activeTurnId);
  const stillStarting = () =>
    online() && silenceMs() >= STARTING_NOTICE_MS && !stuck() && notStarted();
  const providerSilent = () =>
    online() && silenceMs() >= PROVIDER_SILENCE_MS && !stuck() && !notStarted();
  const silenceLabel = () => {
    const minutes = Math.max(1, Math.floor(silenceMs() / 60_000));
    return minutes === 1 ? t("minuteOne") : t("minutesMany", { count: String(minutes) });
  };
  /** The chat itself says how the last turn ended: no second card for it (A20). */
  const endSaid = () =>
    (activity().phase === "failed" && failedLast()) ||
    (activity().phase === "cancelled" &&
      props.messages.slice(-3).some((message) => message.status === "Interrupted"));
  const shownActivity = createMemo(() => {
    if (endSaid()) return IDLE;
    return providerSilent() || stillStarting() || noInternet()
      ? {
          ...activity(),
          quiet: true,
          phase: "waiting_provider" as const,
          category: null,
          detail: null,
          key: `${activity().key}:waiting-provider`,
        }
      : stuck()
        ? { ...activity(), quiet: true }
        : activity();
  });
  /** The coworker waits for the result of something it started on a page (3r). */
  const waitsOnPage = () =>
    props.browserControlState.sessions.some(
      (session) => session.action === "wait" && session.threadId === props.bot?.threadId,
    );
  // Only what this coworker asks: its pane once showed, and answered, everyone's requests (63).
  const takeoverRequests = createMemo(() =>
    props.takeover.requests
      .filter((request) => request.botId === props.bot?.id)
      .map((request) => ({ ...request, bot: props.bot })),
  );
  const animatedMessageKeys = new Set<string>();
  const [fadeAtTop, setFadeAtTop] = createSignal(false);
  const [fadeAtBottom, setFadeAtBottom] = createSignal(false);
  let scrollElement: HTMLDivElement | undefined;
  let conversationPanel: HTMLElement | undefined;
  let browserSurface: HTMLDivElement | undefined;
  let browserSurfaceObserver: ResizeObserver | undefined;
  let browserWindowResize: (() => void) | undefined;
  let browserMotionEnd: { target: HTMLElement; listener: (event?: Event) => void } | undefined;
  let browserVisibilityFrame: number | undefined;
  let browserBoundsFrame: number | undefined;
  /** When each page card was last pictured, and what the page showed then. */
  const previewCaptures = new Map<string, { key: string; at: number }>();
  let browserSentBounds = "";
  let browserGeneration = 0;
  /** Follows the newest message until the person moves up (chat-follow.ts). */
  let follow: ChatFollow | undefined;
  let lastMessageCount = 0;
  let lastLoaded = false;
  const [awayFromLatest, setAwayFromLatest] = createSignal(false);
  const [unseenWhileAway, setUnseenWhileAway] = createSignal(false);
  let scrollEffectBotId: string | undefined;
  let panelEffectBotId: string | undefined;
  let handledSettingsNonce: number | null = null;
  let handledOnboardingNonce: number | null = null;
  let settingsSignature = "";
  const importTargets = new Map<string, string>();

  const [confirmingDelete, setConfirmingDelete] = createSignal(false);

  async function saveBotPatch(updates: Omit<UpdateBotInput, "botId">): Promise<boolean> {
    const botId = props.bot?.id;
    if (!botId) return false;
    setSettingsSaveError(null);
    try {
      await props.onUpdateBot(botId, updates);
      return true;
    } catch (error) {
      setSettingsSaveError(errorText(error));
      return false;
    }
  }

  async function branchFrom(message: BotMessage): Promise<void> {
    const botId = props.bot?.id;
    if (!botId) return;
    setOpenMoreMessageId(null);
    setComposerError(null);
    try {
      const created = await window.sahkarmi.agent.branchConversation({
        botId,
        messageId: message.id,
      });
      props.onSelectAgent(created.id);
    } catch (error) {
      setComposerError(errorText(error));
    }
  }

  // The coworker's standing rules (AGENTS.md in its folder), shown and edited in Settings.
  const [instructions, setInstructions] = createSignal<CoworkerInstructionsView | null>(null);
  const [instructionsEditing, setInstructionsEditing] = createSignal(false);
  const [instructionsDraft, setInstructionsDraft] = createSignal("");
  const [instructionsError, setInstructionsError] = createSignal<string | null>(null);
  const [instructionsConflict, setInstructionsConflict] = createSignal(false);
  const [instructionsBusy, setInstructionsBusy] = createSignal(false);
  let instructionsBotId: string | undefined;

  async function loadInstructions(): Promise<void> {
    const botId = props.bot?.id;
    if (!botId) return;
    try {
      const view = await window.sahkarmi.agent.readInstructions(botId);
      if (props.bot?.id !== botId) return;
      setInstructions(view);
      if (!instructionsEditing()) setInstructionsDraft(view.text);
    } catch (error) {
      setInstructionsError(errorText(error));
    }
  }

  createEffect(() => {
    const botId = props.bot?.id;
    const open = activeRightPanel() === "settings";
    // Re-read after each finished turn too: the coworker may have changed the file.
    props.turnOutcome?.at;
    if (!open || !botId) return;
    if (botId !== instructionsBotId) {
      instructionsBotId = botId;
      setInstructions(null);
      setInstructionsEditing(false);
      setInstructionsError(null);
      setInstructionsConflict(false);
    }
    void loadInstructions();
  });

  async function saveInstructionsDraft(force = false): Promise<void> {
    const botId = props.bot?.id;
    if (!botId) return;
    setInstructionsBusy(true);
    setInstructionsError(null);
    try {
      const saved = await window.sahkarmi.agent.saveInstructions({
        botId,
        text: instructionsDraft(),
        expectedHash: force ? null : (instructions()?.hash ?? null),
      });
      setInstructions(saved);
      setInstructionsDraft(saved.text);
      setInstructionsEditing(false);
      setInstructionsConflict(false);
    } catch (error) {
      const message = errorText(error);
      // The coworker edited the file meanwhile: the owner's text stays; a second save replaces it.
      if (/changed since/i.test(message)) setInstructionsConflict(true);
      else setInstructionsError(message);
    } finally {
      setInstructionsBusy(false);
    }
  }

  async function selectModel(
    model: AgentModelId,
    persist = true,
    reportComposerError = false,
  ): Promise<boolean> {
    const option = props.modelOptions.find((candidate) => candidate.id === model);
    if (!option) return false;
    const previousModel = settingsModel();
    const previousEffort = settingsReasoning();
    const reasoningEffort = option.supportedReasoningEfforts.includes(previousEffort)
      ? previousEffort
      : option.defaultReasoningEffort;
    batch(() => {
      setSettingsModel(model);
      setSettingsReasoning(reasoningEffort);
    });
    if (!persist) return true;
    if (reportComposerError) setComposerError(null);
    if (await saveBotPatch({ model, reasoningEffort })) return true;
    batch(() => {
      setSettingsModel(previousModel);
      setSettingsReasoning(previousEffort);
    });
    if (reportComposerError) setComposerError("Could not change model. Try again.");
    return false;
  }

  async function selectAndConfirmModel(model: AgentModelId): Promise<boolean> {
    const botId = props.bot?.id;
    const saved = await selectModel(model, true, true);
    if (saved && botId) setModelConfirmedBots((current) => ({ ...current, [botId]: true }));
    return saved;
  }

  function withoutKey(record: Record<string, true>, key: string): Record<string, true> {
    if (!record[key]) return record;
    return Object.fromEntries(Object.entries(record).filter(([id]) => id !== key)) as Record<
      string,
      true
    >;
  }

  function finishOnboarding(botId: string) {
    setCompletedOnboardingBots((current) => ({ ...current, [botId]: true }));
    setOnboardingBots((current) => withoutKey(current, botId));
    setModelConfirmedBots((current) => withoutKey(current, botId));
  }

  const agentConnecting = () =>
    props.agentStatus.phase === "starting" || props.agentStatus.phase === "restarting";

  // While the AIs connect a message can be written and sent; it waits for its AI (A17).
  const canWrite = () => agentReady() || agentConnecting();

  const [promptExampleText, setPromptExampleText] = createSignal("");
  createEffect(() => {
    if (!props.isLead || shownMessages().length > 0 || promptExampleText()) return;
    const code = language();
    void import("./prompt-examples").then((module) =>
      setPromptExampleText(module.promptExample(code)),
    );
  });
  const composerPlaceholder = () => {
    const name = props.bot?.name ?? "";
    if (!canWrite()) return t("welcomeNeedsProvider");
    if (onboardingModelRequired()) return frameWord("next-model");
    if (replyTarget()) return `${frameWord("reply")}…`;
    if (scheduleMode()) return t("schedulePlaceholder", { name });
    return t("messagePlaceholder", { name });
  };
  const turnRunning = () => Boolean(props.activeTurnId) && !scheduleMode();
  const sendTitle = () => {
    if (turnRunning()) return canSteer() ? t("steerHint") : t("queueHint");
    return sendKey() === "ctrl-enter" ? t("sendTitleCtrl") : t("sendTitleEnter");
  };
  const sendLabel = () => {
    if (scheduleMode()) return t("scheduleLabel");
    if (turnRunning()) return canSteer() ? t("sendSteer") : t("sendQueue");
    return t("sendLabel");
  };

  async function completeOnboarding(answer: string): Promise<boolean> {
    if (submitting()) return false;
    const botId = props.bot?.id;
    setSubmitting(true);
    setComposerError(null);
    let done = false;
    try {
      done = await props.onCompleteOnboarding(answer, settingsModel(), settingsReasoning());
      if (done && botId) finishOnboarding(botId);
    } finally {
      setSubmitting(false);
    }
    return done;
  }

  let scrollFrame: number | undefined;
  let messagesGrew = false;

  /** Sets up the scrolling box: who moves it, and staying at the end while content changes. */
  function watchScroll(element: HTMLDivElement) {
    scrollElement = element;
    const chat = followChat(element, (away) => {
      setAwayFromLatest(away);
      if (!away) setUnseenWhileAway(false);
    });
    follow = chat;
    onCleanup(() => chat.dispose());
    if (typeof ResizeObserver === "undefined") return;
    // Pictures, tables and cards get their height late: the end stays in view for those too.
    const sizes = new ResizeObserver(() => chat.keep());
    sizes.observe(element);
    for (const child of element.children) sizes.observe(child);
    const rows = new MutationObserver((changes) => {
      for (const change of changes) {
        for (const node of change.addedNodes) if (node instanceof Element) sizes.observe(node);
        for (const node of change.removedNodes) if (node instanceof Element) sizes.unobserve(node);
      }
    });
    rows.observe(element, { childList: true });
    onCleanup(() => {
      sizes.disconnect();
      rows.disconnect();
    });
  }

  function jumpToLatest() {
    follow?.pin();
    updateScrollFade();
  }

  function updateScrollFade(element: HTMLDivElement | undefined = scrollElement) {
    if (!element) return;
    setFadeAtTop(element.scrollTop > 2);
    setFadeAtBottom(element.scrollHeight - element.scrollTop - element.clientHeight > 2);
  }

  /** True only the first time a message is drawn for this coworker. */
  function markMessageSeen(messageId: string): boolean {
    const key = `${props.bot?.id ?? "none"}:${messageId}`;
    if (animatedMessageKeys.has(key)) return false;
    animatedMessageKeys.add(key);
    return true;
  }

  function updateCurrentDraft(patch: Partial<ComposerDraft>) {
    const botId = props.bot?.id;
    if (!botId) return;
    setDrafts((current) => ({
      ...current,
      [botId]: { ...(current[botId] ?? EMPTY_DRAFT), ...patch },
    }));
  }

  onMount(() => {
    const reveal = (event: Event) => {
      const messageId = (event as CustomEvent<string>).detail;
      follow?.release();
      const index = props.messages.findIndex((message) => message.id === messageId);
      if (index >= 0 && index < hiddenCount()) showEarlier(Math.max(0, index - 5));
    };
    window.addEventListener(REVEAL_MESSAGE_EVENT, reveal);

    const stopImports = window.sahkarmi.agent.onAttachmentImport((event) => {
      if (event.type === "started") {
        const botId = props.bot?.id;
        if (botId) importTargets.set(event.requestId, botId);
        setAttachmentBusy(true);
        setComposerError(null);
        return;
      }
      if (event.type === "error") {
        importTargets.delete(event.requestId);
        setAttachmentBusy(false);
        setComposerError(event.message);
        return;
      }
      const botId = importTargets.get(event.requestId);
      setAttachmentBusy(false);
      importTargets.delete(event.requestId);
      if (botId && props.bots.some((bot) => bot.id === botId)) {
        addAttachments(event.attachments, botId);
        return;
      }
      for (const attachment of event.attachments) {
        void Promise.resolve(window.sahkarmi.agent.discardDraftAttachment(attachment.id)).catch(
          () => undefined,
        );
      }
    });

    // Looked at before anyone handles the key: afterwards the menu it closed is gone.
    let popUpWasOpen = false;
    const beforeKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") popUpWasOpen = popUpOpen();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (mediaPreview()) {
        setMediaPreview(null);
        return;
      }
      const menuWasOpen =
        openReactionMessageId() !== null || openMoreMessageId() !== null || avatarPickerOpen();
      setOpenReactionMessageId(null);
      setOpenMoreMessageId(null);
      setExpandedEmojiMessageId(null);
      setAvatarPickerOpen(false);
      if (menuWasOpen) return;
      if (browserFullscreen()) {
        setBrowserFullscreen(false);
        return;
      }
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest("input, textarea, select, [contenteditable='true'], [role='textbox']")
      ) {
        return;
      }
      if (popUpWasOpen) return;
      hideBrowserPanel();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".message-actions")) return;
      setOpenReactionMessageId(null);
      setOpenMoreMessageId(null);
      setExpandedEmojiMessageId(null);
    };
    window.addEventListener("keydown", beforeKeyDown, true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);

    const scrollObserver =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(() => updateScrollFade());
    if (scrollElement) scrollObserver?.observe(scrollElement);
    requestAnimationFrame(() => updateScrollFade());

    onCleanup(() => {
      scrollObserver?.disconnect();
      stopImports();
      window.removeEventListener(REVEAL_MESSAGE_EVENT, reveal);
      window.removeEventListener("keydown", beforeKeyDown, true);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    });
  });

  createEffect(() => {
    const request = props.onboardingRequest;
    const botId = props.bot?.id;
    if (!request || !botId || request.botId !== botId || request.nonce === handledOnboardingNonce) {
      return;
    }
    handledOnboardingNonce = request.nonce;
    untrack(() => {
      setOnboardingBots((current) => ({ ...current, [botId]: true }));
      setModelConfirmedBots((current) => ({ ...current, [botId]: true }));
      setActiveRightPanel("none");
    });
  });

  createEffect(() => {
    const botId = props.bot?.id;
    void props.activeTurnId;
    void props.queue?.deliveries.map((delivery) => `${delivery.id}:${delivery.status}`).join();
    const last = props.messages.at(-1);
    void last?.body;
    void last?.status;
    void last?.streaming;
    void last?.exchange?.deliveries
      .map((delivery) => `${delivery.id}:${delivery.status}:${delivery.position}`)
      .join();
    const loaded = props.loaded;
    void props.prompt;
    const count = props.messages.length;

    untrack(() => {
      if (botId !== scrollEffectBotId || (loaded && !lastLoaded) || lastMessageCount === 0) {
        scrollEffectBotId = botId;
        follow?.pin();
      }
      messagesGrew ||= count > lastMessageCount;
      lastMessageCount = count;
      lastLoaded = loaded;
      // One frame per batch of changes: a streamed reply updates many times between frames.
      if (scrollFrame !== undefined) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = undefined;
        const grew = messagesGrew;
        messagesGrew = false;
        follow?.keep();
        if (grew && follow && !follow.following) setUnseenWhileAway(true);
        updateScrollFade();
      });
    });
  });

  createEffect(() => {
    const bot = props.bot;
    if (!bot) return;
    const pending = bot.pendingRuntime ?? null;
    const signature = JSON.stringify([
      bot.id,
      bot.name,
      bot.role,
      bot.description,
      bot.notifications,
      bot.model,
      bot.reasoningEffort,
      pending?.model ?? null,
      pending?.reasoningEffort ?? null,
      bot.avatarShape,
      bot.avatarColor,
    ]);
    if (signature === settingsSignature) return;
    settingsSignature = signature;
    untrack(() =>
      batch(() => {
        setSettingsName(bot.name);
        setSettingsTitle(bot.role);
        setSettingsDescription(bot.description);
        setSettingsNotifications(bot.notifications);
        setSettingsModel(pending?.model ?? bot.model);
        setSettingsReasoning(pending?.reasoningEffort ?? bot.reasoningEffort);
        setAvatarModel(bot.avatarModel ?? null);
        setAvatarPickerOpen(false);
      }),
    );
  });

  createEffect(() => {
    const bot = props.bot;
    if (!bot || !props.loaded || !agentReady() || props.activeTurnId) return;
    if (props.messages.length > 0 || (props.queue?.deliveries.length ?? 0) > 0) return;
    if (bot.role.trim() || props.onboardingRequest?.botId === bot.id) return;
    if (completedOnboardingBots()[bot.id] || onboardingBots()[bot.id]) return;
    setOnboardingBots((current) => ({ ...current, [bot.id]: true }));
  });

  createEffect(() => {
    const botId = props.bot?.id;
    const previous = panelEffectBotId;
    panelEffectBotId = botId;
    if (!botId || !previous || previous === botId) return;
    untrack(() => {
      if (rightPanels()[botId] === "settings") {
        setRightPanels((current) => ({ ...current, [botId]: "none" }));
      }
    });
  });

  let handledDraftNonce = 0;
  createEffect(() => {
    const request = props.draftRequest;
    const botId = props.bot?.id;
    if (!request || !botId || request.botId !== botId || request.nonce === handledDraftNonce) {
      return;
    }
    handledDraftNonce = request.nonce;
    untrack(() => updateCurrentDraft({ text: request.text }));
    // Used once: a later visit to this chat must not bring the text back.
    queueMicrotask(() => props.onDraftRequestUsed?.());
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(".composer-editor-surface")?.focus(),
    );
  });

  createEffect(() => {
    const request = props.settingsRequest;
    const botId = props.bot?.id;
    if (!request || !botId || request.botId !== botId || request.nonce === handledSettingsNonce) {
      return;
    }
    handledSettingsNonce = request.nonce;
    untrack(() => setActiveRightPanel("settings"));
  });

  createEffect(
    on([() => props.bot?.id, () => activeBrowserTab()?.id], () => {
      const shown = activeBrowserTab();
      setBrowserAddress(shown?.url ?? "https://www.google.com");
      if (shown && screenOpen() && shown.id !== props.activeBrowserTabId) {
        props.onActivateBrowserTab(shown.id);
      }
    }),
  );

  createEffect(() => {
    const requested = props.takeover.requests.map((request) => request.botId);
    if (requested.length === 0 && !props.takeover.humanInControl) return;
    setBrowserCompact(false);
    if (requested.length === 0) return;
    setRightPanels((current) => {
      const next = { ...current };
      for (const botId of requested) next[botId] = "browser";
      return next;
    });
  });

  createEffect(() => {
    const controlled = new Set<string>();
    for (const session of props.browserControlState.sessions) {
      // A team run, workflow or schedule works on its own thread: the tab still names the coworker.
      const tabOwner = session.tabId
        ? props.browserTabs.find((tab) => tab.id === session.tabId)?.ownerBotId
        : null;
      const botId = botForThread(session.threadId)?.id ?? tabOwner;
      if (botId) controlled.add(botId);
    }
    if (controlled.size === 0) return;
    setRightPanels((current) => {
      if ([...controlled].every((botId) => current[botId] === "browser")) return current;
      const next = { ...current };
      for (const botId of controlled) next[botId] = "browser";
      return next;
    });
  });

  function setBrowserVisible(input: BrowserVisibilityInput) {
    if (input.visible) {
      noteUsageEvent({ name: "feature_used", fields: { feature: "browser", action: "started" } });
    }
    void Promise.resolve(window.sahkarmi.browser.setVisible(input)).catch(() => undefined);
  }

  /** Stops every frame, observer and listener that keeps the page placed. */
  function stopBrowserFollow() {
    if (browserVisibilityFrame !== undefined) cancelAnimationFrame(browserVisibilityFrame);
    if (browserBoundsFrame !== undefined) cancelAnimationFrame(browserBoundsFrame);
    browserVisibilityFrame = undefined;
    browserBoundsFrame = undefined;
    browserSurfaceObserver?.disconnect();
    browserSurfaceObserver = undefined;
    if (browserWindowResize) window.removeEventListener("resize", browserWindowResize);
    browserWindowResize = undefined;
    if (browserMotionEnd) {
      browserMotionEnd.target.removeEventListener("transitionend", browserMotionEnd.listener);
      browserMotionEnd.target.removeEventListener("animationend", browserMotionEnd.listener);
    }
    browserMotionEnd = undefined;
  }

  // The native page is painted above the whole window, so a dialog or menu over it would be
  // cut. While one is open over the page, show a still picture and hide the live view; the
  // coworkers keep using the page meanwhile. On close the effect below places it again.
  const [covered, setCovered] = createSignal(false);
  createEffect(() => {
    if (!browserLive()) {
      setCovered(false);
      return;
    }
    // Wide or narrow, other things lie over the page: look again.
    browserFullscreen();
    onCleanup(
      watchPaneCover(() => setCovered(browserSurface ? paneCovered(browserSurface) : false)),
    );
  });
  // Another coworker's page: its picture is taken fresh.
  createEffect(
    on(
      () => props.bot?.id,
      () => {
        setPaneHidden(false);
        setPaneStill(null);
      },
      { defer: true },
    ),
  );
  createEffect(() => {
    const botId = props.bot?.id;
    if (!covered()) {
      setPaneHidden(false);
      setPaneStill(null);
      return;
    }
    let cancelled = false;
    const tabId = untrack(activeBrowserTab)?.id;
    // At the page's own size: the small card picture is a blur here (fault 34).
    const sharp = tabId
      ? Promise.resolve(window.sahkarmi.browser.preview(tabId, true)).catch(() => null)
      : Promise.resolve(null);
    const stale = () => cancelled || props.bot?.id !== botId;
    // A coworker's step can hold the page for a while: never let the dialog wait for it.
    const wait = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), PANE_STILL_WAIT_MS),
    );
    void Promise.race([sharp, wait]).then((image) => {
      if (stale()) return;
      setPaneStill(image ?? (tabId ? browserPreviews()[tabId] : undefined) ?? null);
      setPaneHidden(true);
      // Came too late for the dialog: it takes the place of the small one.
      if (!image) void sharp.then((late) => late && !stale() && setPaneStill(late));
    });
    onCleanup(() => {
      cancelled = true;
    });
  });

  createEffect(
    on([() => props.bot?.id, browserShown], ([botId, live]) => {
      browserGeneration += 1;
      const generation = browserGeneration;
      stopBrowserFollow();
      browserSentBounds = "";
      if (!live) {
        setBrowserVisible({ visible: false });
        return;
      }
      const current = () =>
        generation === browserGeneration && props.bot?.id === botId && browserShown();

      /** Sends the surface's place to the main process; true when it moved. */
      const place = (): boolean => {
        const surface = browserSurface;
        if (!surface) return false;
        const rect = surface.getBoundingClientRect();
        const bounds = {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
        const key = `${bounds.x},${bounds.y},${bounds.width},${bounds.height}`;
        if (key === browserSentBounds) return false;
        browserSentBounds = key;
        setBrowserVisible({
          visible: true,
          bounds,
          botId: props.bot?.id ?? null,
          threadId: props.bot?.threadId ?? null,
        });
        return true;
      };

      /** Re-places the page once, in the next frame, after anything that can move it. */
      const follow = () => {
        if (browserBoundsFrame !== undefined) return;
        browserBoundsFrame = requestAnimationFrame(() => {
          browserBoundsFrame = undefined;
          if (generation === browserGeneration) place();
        });
      };

      browserVisibilityFrame = requestAnimationFrame(() => {
        browserVisibilityFrame = undefined;
        if (!current() || !browserSurface) return;
        place();
        // No polling: the page moves only when one of these boxes changes size (a banner above
        // the page, the panel or the left side resized, the sidebar folded) or a slide ends.
        if (typeof ResizeObserver !== "undefined") {
          browserSurfaceObserver = new ResizeObserver(() => follow());
          browserSurfaceObserver.observe(browserSurface);
          if (browserSurface.parentElement) {
            browserSurfaceObserver.observe(browserSurface.parentElement);
          }
          if (conversationPanel) browserSurfaceObserver.observe(conversationPanel);
        }
        browserWindowResize = follow;
        window.addEventListener("resize", follow);
        if (conversationPanel) {
          // Only a slide of the page's own box or a box around it can move the page.
          const listener = (event?: Event) => {
            const moved = event?.target;
            if (moved instanceof Node && browserSurface && moved.contains(browserSurface)) follow();
          };
          browserMotionEnd = { target: conversationPanel, listener };
          conversationPanel.addEventListener("transitionend", listener);
          conversationPanel.addEventListener("animationend", listener);
        }
      });
    }),
  );

  // The page cards: the active page refreshes often, the others in turn, one per refresh.
  createEffect(() => {
    if (!screenOpen() || !browserCompact()) return;
    const tabs = browserTabs();
    const activeId = activeBrowserTab()?.id;
    if (tabs.length === 0) return;
    let cancelled = false;
    let tick = 0;
    let nextBackground = 0;
    const capture = (tabId: string) => {
      const tab = tabs.find((candidate) => candidate.id === tabId);
      const key = tab ? `${tab.url}\n${tab.title}\n${tab.loading}` : "";
      const last = previewCaptures.get(tabId);
      const now = Date.now();
      if (last && last.key === key && now - last.at < BROWSER_PREVIEW_UNCHANGED_MS) return;
      previewCaptures.set(tabId, { key, at: now });
      void window.sahkarmi.browser
        .preview(tabId)
        .then((image) => {
          if (cancelled || !image) return;
          setBrowserPreviews((current) =>
            current[tabId] === image ? current : { ...current, [tabId]: image },
          );
        })
        .catch(() => undefined);
    };
    const refresh = () => {
      // Nobody is looking: pictures cost the whole app time, for nothing.
      if (document.hidden || !document.hasFocus()) return;
      if (activeId) capture(activeId);
      const others = tabs.filter((tab) => tab.id !== activeId);
      if (others.length > 0) {
        if (tick === 0) {
          for (const tab of others.slice(0, BROWSER_FIRST_PREVIEWS)) capture(tab.id);
          nextBackground = BROWSER_FIRST_PREVIEWS;
        } else if (tick % BROWSER_BACKGROUND_PREVIEW_EVERY === 0) {
          capture(others[nextBackground % others.length].id);
          nextBackground += 1;
        }
      }
      tick += 1;
    };
    refresh();
    const timer = window.setInterval(refresh, BROWSER_PREVIEW_REFRESH_MS);
    onCleanup(() => {
      cancelled = true;
      window.clearInterval(timer);
    });
  });

  // Forget pictures of pages that were closed.
  createEffect(() => {
    const open = new Set(props.browserTabs.map((tab) => tab.id));
    setBrowserPreviews((current) => {
      const kept = Object.entries(current).filter(([tabId]) => open.has(tabId));
      return kept.length === Object.keys(current).length ? current : Object.fromEntries(kept);
    });
  });

  onCleanup(() => {
    browserGeneration += 1;
    stopBrowserFollow();
    setBrowserVisible({ visible: false });
  });

  /** A long paste becomes a text file on the message, so the box stays readable. */
  async function attachPastedText(text: string) {
    const botId = props.bot?.id;
    if (!botId) return;
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    try {
      const attachments = await window.sahkarmi.agent.importData([
        {
          name: `pasted-text-${stamp}.txt`,
          mimeType: "text/plain",
          bytes: new TextEncoder().encode(text),
        },
      ]);
      addAttachments(attachments, botId);
    } catch (error) {
      setComposerError(errorText(error));
    }
  }

  function addAttachments(selected: DraftAttachment[], botId = props.bot?.id): number {
    if (!botId) return 0;
    const existing = drafts()[botId] ?? EMPTY_DRAFT;
    const room = Math.max(0, MAX_DRAFT_ATTACHMENTS - existing.attachments.length);
    const kept = selected.slice(0, room);
    const dropped = selected.slice(room);
    for (const attachment of dropped) {
      void Promise.resolve(window.sahkarmi.agent.discardDraftAttachment(attachment.id)).catch(
        () => undefined,
      );
    }
    setDrafts((current) => {
      const draft = current[botId] ?? EMPTY_DRAFT;
      return { ...current, [botId]: { ...draft, attachments: [...draft.attachments, ...kept] } };
    });
    if (dropped.length > 0) setComposerError("You can attach at most 10 files.");
    setPlusOpen(false);
    return kept.length;
  }

  /** Opens the file picker; resolves to how many files went into the draft (0 if cancelled). */
  async function chooseAttachments(): Promise<number> {
    if (attachmentBusy()) return 0;
    setAttachmentBusy(true);
    setComposerError(null);
    try {
      return addAttachments(await window.sahkarmi.agent.chooseAttachments());
    } catch (error) {
      setComposerError(errorText(error));
      return 0;
    } finally {
      setAttachmentBusy(false);
    }
  }

  /** Sends the draft (or `override`, a one-off text such as a quick reply) or schedules it. */
  /** C0b: at most one suggestion on screen, for the coworker it was made for. */
  // Adding it may lead to another page (Settings, Marketplace): the offer is still here after that.
  let chatClosed = false;
  onCleanup(() => {
    chatClosed = true;
    if (!helpOffer()?.acted) setHelpOffer(null);
  });
  /** The thing is connected: the same task goes on, only ever in the chat it was asked in. */
  function carryOn(offer: HelpOffer, text: string) {
    // "Done, carry on" or "Not now" was pressed meanwhile: nothing is sent a second time.
    if (offerAnswered(offer.found)) return;
    if (chatClosed || props.bot?.id !== offer.botId) {
      setHelpOffer({ ...offer, acted: true, ready: true });
      return;
    }
    closeOffer(offer.found);
    void submitMessage(text);
  }
  const carryOnFor = (offer: HelpOffer) => (text: string) => carryOn(offer, text);
  async function offerSuggestion(botId: string, text: string) {
    if (!window.sahkarmi.suggest || props.suggestOn === false) return;
    const { mutedKinds, mutedSuggestions } = await import("../suggestion-memory");
    const found = await window.sahkarmi.suggest
      .forMessage({
        text,
        muted: mutedSuggestions(),
        mutedKinds: mutedKinds(),
        botId,
        language: language(),
      })
      .catch(() => null);
    if (found && props.bot?.id === botId) setHelpOffer({ botId, found });
  }
  // C0b point 11: the coworker itself asked for an app, an API or a tool.
  onMount(() => {
    const stop = window.sahkarmi.agent?.onEvent?.((event) => {
      if (event.type !== "suggestion-asked" || props.suggestOn === false) return;
      setHelpOffer({ botId: event.botId, found: event.found });
    });
    onCleanup(() => stop?.());
  });
  // C0b point 2: when a task ends, what the coworker lacked: a site it had to open by hand for
  // work an app does in one step, or something it says it could not reach.
  createEffect(
    on(
      () => [props.activeTurnId, props.bot?.id] as const,
      ([turnId, botId], before) => {
        if (turnId || !botId || !before?.[0] || before[1] !== botId) return;
        if (props.suggestOn === false || !window.sahkarmi.suggest?.afterTask || helpOffer()) return;
        const asked = props.messages.findLastIndex((message) => message.author === "you");
        const turn = props.messages.slice(asked + 1);
        const sites = turn.flatMap((message) =>
          message.tool?.kind === "browser"
            ? (message.tool.input?.match(/https?:\/\/[^\s"'\\]+/g) ?? [])
            : [],
        );
        const reply = turn.findLast((message) => message.author === "bot" && message.body)?.body;
        if (sites.length === 0 && !reply) return;
        void import("../suggestion-memory").then(async ({ mutedKinds, mutedSuggestions }) => {
          const found = await window.sahkarmi.suggest
            ?.afterTask({
              sites,
              reply: reply ?? "",
              muted: mutedSuggestions(),
              mutedKinds: mutedKinds(),
              botId,
              language: language(),
            })
            .catch(() => null);
          if (found && props.bot?.id === botId) setHelpOffer({ botId, found });
        });
      },
    ),
  );

  /** `again`: the earlier message this one repeats; its files go with it. */
  async function submitMessage(override?: string, again?: BotMessage) {
    const botId = props.bot?.id;
    if (!botId || submitting() || onboardingModelRequired()) return;
    const draft = currentDraft();
    const text = override ?? expandComposerMentions(draft.text);
    const attachments = override === undefined ? draft.attachments : [];
    if (!text.trim() && attachments.length === 0) return;
    setSubmitting(true);
    setComposerError(null);

    if (scheduleMode() && override === undefined) {
      let cadence: ScheduleCadence;
      try {
        cadence = cadenceFromDraft(cadenceDraft());
      } catch {
        setSubmitting(false);
        setComposerError("Pick a valid date and time.");
        return;
      }
      const saved = await props.onScheduleMessage(text, cadence);
      setSubmitting(false);
      if (saved) {
        setDrafts((current) => ({ ...current, [botId]: EMPTY_DRAFT }));
        setScheduleNotice(t("scheduleSaved"));
        setTimeout(() => setScheduleNotice(null), 2_500);
      }
      return;
    }

    if (override === undefined) setDrafts((current) => ({ ...current, [botId]: EMPTY_DRAFT }));
    jumpToLatest();
    let sent = false;
    try {
      sent = await props.onSendMessage(
        text,
        attachments.map((attachment) => attachment.id),
        override === undefined ? draft.replyToMessageId : null,
        {
          start: override === undefined ? startKind() : "suggestion",
          mode: modeOfModel(settingsModel(), props.agentStatus, props.modelOptions) ?? undefined,
          ...(again?.attachments?.length ? { filesOf: again.id } : {}),
        },
      );
    } catch (error) {
      setComposerError(errorText(error));
    }
    setStartKind("typed");
    setSubmitting(false);
    if (sent) {
      finishOnboarding(botId);
      // C0b: what would help with what was just asked, matched on this PC, off the send path.
      if (override === undefined) void offerSuggestion(botId, text);
      return;
    }
    if (override !== undefined) return;
    setDrafts((current) => {
      const now = current[botId] ?? EMPTY_DRAFT;
      if (now.text || now.attachments.length > 0) return current;
      return { ...current, [botId]: draft };
    });
  }

  function replyToMessage(message: BotMessage) {
    updateCurrentDraft({ replyToMessageId: message.id });
    setOpenReactionMessageId(null);
    setOpenMoreMessageId(null);
  }

  async function reactToMessage(message: BotMessage, emoji: MessageReaction | null) {
    const botId = props.bot?.id;
    if (!botId) return;
    setOpenReactionMessageId(null);
    setExpandedEmojiMessageId(null);
    try {
      await window.sahkarmi.agent.setMessageReaction({ botId, messageId: message.id, emoji });
    } catch (error) {
      setComposerError(errorText(error));
    }
  }

  async function copyMessage(message: BotMessage, plain = false) {
    const text = plain ? markdownToPlainText(message.body) : message.body;
    if (!text) return;
    try {
      await copyText(text);
      setCopiedMessageId(message.id);
      setTimeout(() => {
        if (copiedMessageId() === message.id) setCopiedMessageId(null);
      }, 1_400);
    } catch (error) {
      setComposerError(errorText(error));
    }
  }

  async function readAloud(message: BotMessage) {
    setOpenMoreMessageId(null);
    if (speakingId() === message.id) {
      stopSpeaking();
      return;
    }
    try {
      if (!(await speakText(message.id, message.body, true))) setComposerError(t("voiceNoVoice"));
    } catch (error) {
      setComposerError(errorText(error));
    }
  }

  function removeAttachment(attachmentId: string) {
    updateCurrentDraft({
      attachments: currentDraft().attachments.filter(
        (attachment) => attachment.id !== attachmentId,
      ),
    });
    void Promise.resolve(window.sahkarmi.agent.discardDraftAttachment(attachmentId)).catch(
      () => undefined,
    );
  }

  /** The shown page did not load at all: an empty area alone would say nothing (A20). */
  const pageFailed = () => {
    const tab = activeBrowserTab();
    return tab?.failed === true && !tab.loading;
  };
  const pageNote = () => pageFailed() || activeBrowserTab()?.refused === true;
  function navigateBrowser(action: "back" | "forward" | "reload") {
    const tab = activeBrowserTab();
    if (!tab) return;
    void window.sahkarmi.browser.navigate(tab.id, action).catch(pressFailed);
  }

  async function openBrowserAddress(inCurrentTab = false): Promise<void> {
    const typed = browserAddress().trim();
    if (!typed) return;
    const url = addressToUrl(typed);
    const shown = activeBrowserTab();
    const input: BrowserOpenInput = { url };
    if (inCurrentTab && shown) input.tabId = shown.id;
    input.ownerThreadId = props.bot?.threadId ?? null;
    input.ownerBotId = props.bot?.id ?? null;
    try {
      const tab = await window.sahkarmi.browser.open(input);
      setBrowserAddress(tab.url);
      setActiveRightPanel("browser");
    } catch {
      setBrowserAddress(url);
    }
  }

  async function openMessageLink(url: string): Promise<void> {
    try {
      await window.sahkarmi.openUrl(url);
    } catch {
      setComposerError(noteWord("link"));
    }
  }

  function setBrowserCompact(compact: boolean) {
    setBrowserCompactSignal(compact);
    try {
      localStorage.setItem(BROWSER_COMPACT_STORAGE_KEY, compact ? "1" : "0");
    } catch {
      // Storage is optional; the choice just won't survive a restart.
    }
  }

  function maxBrowserPanelWidth() {
    return Math.min(
      BROWSER_PANEL_MAX,
      Math.max(
        BROWSER_PANEL_MIN,
        (conversationPanel?.clientWidth || window.innerWidth) - CONVERSATION_PANEL_MIN,
      ),
    );
  }

  /** Full screen covers the whole window (rail, team list and chat); pressing it again restores the side panel. */
  function toggleBrowserFullscreen() {
    setBrowserFullscreen((on) => !on);
  }

  function showBrowserPanel() {
    setBrowserCompact(false);
    setActiveRightPanel("browser");
  }

  function openBrowserPage(tabId: string) {
    props.onActivateBrowserTab(tabId);
    showBrowserPanel();
  }

  function openNewBrowserPage() {
    setBrowserAddress("https://www.google.com");
    void openBrowserAddress().then(() => setBrowserCompact(false));
  }

  function runBrowserStartAction(action: BrowserStartAction) {
    switch (action) {
      case "browser":
        openNewBrowserPage();
        return;
      case "files":
      case "tasks":
        props.onOpenView?.(action);
        return;
      case "settings":
        setActiveRightPanel("settings");
        return;
      case "voice":
        setVoiceStartRequest((request) => request + 1);
        return;
    }
  }

  const controlledBrowserTabIds = createMemo(
    () =>
      new Set(
        browserTabs()
          .filter((tab) => Boolean(browserControlForTab(tab)))
          .map((tab) => tab.id),
      ),
  );

  /** Switches the Inspector tab; the browser tab also places the page. */
  function openInspector(tab: InspectorTab) {
    if (tab === "browser") showBrowserPanel();
    else setActiveRightPanel(tab);
  }

  function hideBrowserPanel() {
    setBrowserFullscreen(false);
    setActiveRightPanel("none");
    setBrowserVisible({ visible: false });
  }

  function setActiveRightPanel(mode: RightPanelMode) {
    const botId = props.bot?.id;
    if (!botId) return;
    // Part E: which side pane tab is used (counts only).
    void import("../usage-counts").then((counts) => counts.countPaneMode(mode));
    setRightPanels((current) =>
      current[botId] === mode ? current : { ...current, [botId]: mode },
    );
  }

  async function previewAttachment(attachment: AttachmentSummary) {
    const source = attachment.previewUrl;
    if (!source || attachment.previewKind === "none") return;
    const isText = attachment.previewKind === "text";
    setMediaPreview({ attachment, text: null, loading: isText, error: null });
    if (!isText) return;
    const stillShown = () => mediaPreview()?.attachment.id === attachment.id;
    try {
      const response = await fetch(source);
      if (!response.ok) throw new Error("Preview is unavailable.");
      const text = (await response.text()).slice(0, MAX_TEXT_PREVIEW_CHARS);
      if (stillShown()) setMediaPreview({ attachment, text, loading: false, error: null });
    } catch (error) {
      if (stillShown()) {
        setMediaPreview({ attachment, text: null, loading: false, error: errorText(error) });
      }
    }
  }

  /**
   * A link to a file on this PC (A13 point 35): the answer's own card when it has one, else the
   * file itself. What Sahkarmi may not open by itself is shown in its folder.
   */
  async function openLinkedFile(path: string, files: AttachmentSummary[]): Promise<boolean> {
    const own = findLinked(path, files) ?? findLinked(path, chatFiles());
    const file = own ?? (localFilePath(path) ? linkedFile(path) : null);
    if (!file) {
      setComposerError(t("fileLinkMissing", { name: fileNameOf(path) }));
      return false;
    }
    const viewable = previewKindOf(file.name) !== "other";
    if (own) {
      if (viewable) openPreviewPane(own);
      else await attachmentAction(own, "open");
      return viewable;
    }
    try {
      if (viewable) {
        await window.sahkarmi.agent.previewDocument(file.id);
        setLinkedFiles((current) => [file, ...current.filter((item) => item.id !== file.id)]);
        openPreviewPane(file);
        return true;
      }
      await window.sahkarmi.agent.openAttachment({ attachmentId: file.id, action: "open" });
    } catch {
      try {
        await window.sahkarmi.agent.openAttachment({ attachmentId: file.id, action: "reveal" });
      } catch {
        setComposerError(t("fileLinkMissing", { name: file.name }));
      }
    }
    // It opened in another program or its folder, not in the pane.
    return false;
  }

  async function attachmentAction(attachment: AttachmentSummary, action: AttachmentAction) {
    try {
      await window.sahkarmi.agent.openAttachment({ attachmentId: attachment.id, action });
    } catch (error) {
      setComposerError(errorText(error));
    }
  }

  // Older messages load above what the owner is reading: keep that spot still, and ask once
  // per batch for each chat.
  let earlierAsked = "";
  // The spot is kept only for this chat and only briefly: if nothing older arrives, a later
  // reply or another chat must not jump to it.
  let keepFromBottom: {
    botId: string;
    firstId: string | undefined;
    fromBottom: number;
    until: number;
  } | null = null;
  function loadEarlier() {
    const element = scrollElement;
    const botId = props.bot?.id;
    if (element && botId) {
      keepFromBottom = {
        botId,
        firstId: props.messages[0]?.id,
        fromBottom: element.scrollHeight - element.scrollTop,
        until: Date.now() + 5_000,
      };
    }
    props.onLoadEarlier?.();
  }
  createEffect(
    on(
      () => props.messages[0]?.id,
      (firstId) => {
        const element = scrollElement;
        const kept = keepFromBottom;
        // Only when older messages really came in above; a new one at the end moves nothing.
        if (kept && kept.botId === props.bot?.id && kept.firstId === firstId) return;
        keepFromBottom = null;
        if (follow?.following) return;
        if (!element || !kept || kept.botId !== props.bot?.id || Date.now() > kept.until) return;
        const fromBottom = kept.fromBottom;
        requestAnimationFrame(() => {
          element.scrollTop = element.scrollHeight - fromBottom;
        });
      },
      { defer: true },
    ),
  );
  return (
    <main
      ref={(element) => {
        conversationPanel = element;
      }}
      aria-label={frameWord("conversation")}
      class="conversation-panel"
      classList={{
        "conversation-drop-active": dropActive(),
        "browser-panel-active": browserLive(),
        "browser-panel-fullscreen": browserLive() && browserFullscreen(),
        // The person is needed (a request, a sign-in field, a question): one thing asks at a
        // time, everything else folds to one line (owner, 19 Dec).
        "person-needed": personNeeded(),
      }}
      style={`--settings-panel-width: ${browserPanelWidth()}px; --browser-panel-width: ${browserPanelWidth()}px`}
      onCopy={copySelectionAsPlainText}
      onDragEnter={(event) => {
        if (carriesFiles(event)) setDropActive(true);
      }}
      onDragOver={(event) => {
        if (carriesFiles(event)) event.preventDefault();
      }}
      onDragLeave={(event) => {
        if (event.target === event.currentTarget) setDropActive(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDropActive(false);
      }}
    >
      <Show when={dropActive()}>
        <div class="attachment-drop-overlay">{frameWord("drop")}</div>
      </Show>
      <header class="window-drag conversation-header">
        <Show when={props.leftSidebarCollapsed}>
          <button
            type="button"
            class="sidebar-icon-button sidebar-restore-button no-drag"
            aria-label={frameWord("show-bar")}
            title={frameWord("show-bar")}
            aria-controls="bot-sidebar"
            aria-expanded="false"
            onClick={() => props.onToggleLeftSidebar()}
          >
            <SidebarToggleIcon />
          </button>
        </Show>
        <Show when={props.bot}>
          {(bot) => (
            <button
              type="button"
              class="conversation-title no-drag"
              aria-label={t("cmdCoworkerSettings")}
              onClick={() => setActiveRightPanel("settings")}
            >
              <span class="conversation-title-avatar">
                <AvatarAura state={titleAura()} size="medium">
                  <AgentAvatar bot={bot()} live />
                </AvatarAura>
                <StatusDot status={props.status} class="conversation-title-status" />
              </span>
              <span class="conversation-title-copy">
                <h1>{displayName(bot(), props.bots)}</h1>
                <span>
                  {/* The rail's translated words (the English-only activity word showed in Bangla; R2.4). */}
                  {[
                    roleLine(bot()),
                    props.status === "waiting"
                      ? t("railNeedsYou")
                      : props.status === "working"
                        ? t("statusWorking")
                        : props.status === "error"
                          ? t("statusError")
                          : lastWorkStopped(props.queue)
                            ? t("boardWaitStopped")
                            : t("statusIdle"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </button>
          )}
        </Show>
        <div class="conversation-header-actions no-drag">
          <Show when={props.bot}>
            {(bot) => (
              <WorkflowExportMenu
                class="header-model-button workflow-export-header"
                options={[
                  {
                    label: "exportThisTask",
                    source: { kind: "chat", botId: bot().id, scope: "last" },
                  },
                  {
                    label: "exportWholeChat",
                    source: { kind: "chat", botId: bot().id, scope: "all" },
                  },
                ]}
              />
            )}
          </Show>
          <Show when={props.bot && props.messages.length > 0 && window.sahkarmi.chat?.compress}>
            <button
              type="button"
              class="header-panel-toggle browser-toggle compress-toggle"
              data-tour="compress"
              disabled={Boolean(props.activeTurnId)}
              aria-label={`${t("compressButton")}: ${t("compressHint")}`}
              title={`${t("compressButton")}: ${t("compressHint")}`}
              onClick={() => {
                // Done: the chat's own line says so. Nothing to do or refused: said here.
                void window.sahkarmi.chat
                  ?.compress(props.bot?.id ?? "")
                  .then((done) => setComposerError(done ? null : t("compressNothing")))
                  .catch((error: unknown) => setComposerError(errorText(error)));
              }}
            >
              <CompressIcon />
            </button>
          </Show>
          <Show when={liveSupported() && props.bot && props.onOpenDive}>
            <button
              type="button"
              class="header-panel-toggle browser-toggle handson-live-toggle"
              aria-label={t("diveTalkTo")}
              title={`${t("diveTalkTo")} (${t("lvTitle")})`}
              onClick={() => props.bot && props.onOpenDive?.(props.bot.id)}
            >
              {/* One session, in the pop-up: this only points it at this coworker (B0). */}
              <LiveMicIcon />
            </button>
          </Show>
          <button
            type="button"
            class="header-panel-toggle computer-button browser-toggle"
            data-tour="browser"
            classList={{
              "computer-button-agent-active": Boolean(shownBrowserControl()),
              "browser-toggle-open": screenOpen(),
            }}
            aria-label={
              shownBrowserControl()
                ? frameWord("controls", {
                    name: browserControlBot()?.name ?? t("boardFilterCoworker"),
                  })
                : screenOpen()
                  ? t("hideBrowser")
                  : t("showBrowser")
            }
            aria-expanded={screenOpen()}
            onClick={() => (screenOpen() ? hideBrowserPanel() : showBrowserPanel())}
          >
            <ComputerIcon />
            <span class="browser-toggle-label">{t("browser")}</span>
            <Show when={shownBrowserControl()}>
              <span class="computer-control-dot" aria-hidden="true" />
            </Show>
          </button>
        </div>
      </header>

      <Show when={props.bot}>
        <TaskQueueStrip
          queue={props.queue}
          activeTurnId={props.activeTurnId}
          onOpenTask={(messageId) => {
            follow?.release();
            document
              .querySelector(`[data-message-id="${CSS.escape(messageId)}"]`)
              ?.scrollIntoView({ block: "center", behavior: "smooth" });
          }}
          onPause={props.onPauseQueue}
          onResume={props.onResumeQueue}
          onCancel={props.onCancelQueuedMessage}
          onStop={props.onStop}
          onSteer={(deliveryId) => props.onSendQueuedNow?.(deliveryId)}
          onEdit={props.onEditQueuedMessage}
          onMove={props.onMoveQueuedMessage}
        />
        <InterruptedTaskCard
          botId={props.bot?.id ?? ""}
          botName={props.bot?.name ?? ""}
          queue={props.queue}
        />
      </Show>

      {props.topStrip}
      <div
        class="conversation-scroll"
        classList={{ "scroll-fade-top": fadeAtTop(), "scroll-fade-bottom": fadeAtBottom() }}
        ref={(element) => {
          watchScroll(element);
        }}
        onScroll={(event) => {
          const element = event.currentTarget;
          follow?.onScroll();
          updateScrollFade(element);
          const earlier = props.earlierCount ?? 0;
          const key = `${props.bot?.id ?? ""}:${earlier}`;
          if (element.scrollTop < 240 && earlier > 0 && earlierAsked !== key) {
            earlierAsked = key;
            loadEarlier();
          }
        }}
      >
        <Show when={props.loaded}>
          <Show when={props.bot?.branchedFrom}>
            {(origin) => {
              const source = () => props.bots.find((bot) => bot.id === origin().botId);
              return (
                <div class="branch-banner" role="note">
                  <BranchIcon />
                  <span>
                    {source()
                      ? t("branchedFrom", { name: source()?.name ?? origin().name })
                      : t("branchedFromDeleted")}
                  </span>
                  <Show when={source()}>
                    <button
                      type="button"
                      class="link-button"
                      onClick={() => props.onSelectAgent(origin().botId)}
                    >
                      {t("openSource")}
                    </button>
                  </Show>
                </div>
              );
            }}
          </Show>
          <Show when={!agentReady()}>
            <section class="agent-setup-card" role="status">
              <div>
                <strong>
                  {agentConnecting() ? t("agentConnecting") : t("agentSetupRequired")}
                </strong>
                <p>
                  {props.agentStatus.message
                    ? errorText(props.agentStatus.message)
                    : t("agentSetupHint")}
                </p>
              </div>
              <Show when={!agentConnecting()}>
                <button
                  type="button"
                  onClick={() => {
                    props
                      .onOpenAgentSetup()
                      .catch((error: unknown) => setComposerError(errorText(error)));
                  }}
                >
                  {t("agentSetupGuide")}
                </button>
              </Show>
            </section>
          </Show>
          <Show when={(props.earlierCount ?? 0) > 0 && props.onLoadEarlier}>
            <div class="load-earlier">
              <button type="button" class="load-earlier-button" onClick={() => loadEarlier()}>
                {t("loadEarlier", { count: String(props.earlierCount ?? 0) })}
              </button>
            </div>
          </Show>
          <Show when={props.messages.length > 0}>
            <div class="time-marker">
              <span>{props.messages[0]?.time || frameWord("now")}</span>
            </div>
          </Show>
          <Show
            when={
              props.welcome &&
              props.messages.length === 0 &&
              !onboardingActive() &&
              !props.activeTurnId &&
              !props.prompt
            }
          >
            {props.welcome}
          </Show>
          <Show
            when={
              agentReady() &&
              props.loaded &&
              props.messages.length === 0 &&
              !onboardingActive() &&
              !props.activeTurnId
            }
          >
            <section class="starter-prompts message-entry-animated" aria-label={t("starterTitle")}>
              <p class="starter-prompts-title">{t("starterTitle")}</p>
              <div class="starter-prompts-list">
                {/* Part F2: the lead also shows one thing it can do with the team, changing daily. */}
                <For
                  each={[
                    ...starterPrompts(props.bot),
                    ...(props.isLead && promptExampleText() ? [promptExampleText()] : []),
                  ]}
                >
                  {(prompt) => (
                    <button
                      type="button"
                      class="starter-prompt"
                      onClick={() => {
                        updateCurrentDraft({ text: prompt });
                        requestAnimationFrame(() =>
                          document.querySelector<HTMLElement>(".composer-editor-surface")?.focus(),
                        );
                      }}
                    >
                      {prompt}
                    </button>
                  )}
                </For>
              </div>
            </section>
          </Show>
          <Show when={agentReady() && onboardingActive() && !props.activeTurnId}>
            <article class="message-entry message-entry-animated message-entry-bot onboarding-message">
              <div class="bot-bubble">
                <p class="message-copy">{frameWord("start-model")}</p>
              </div>
              <div class="onboarding-model-picker">
                <ProviderModelPicker
                  ariaLabel={t("ownAiModelPick")}
                  value={settingsModel()}
                  agentStatus={props.agentStatus}
                  modelOptions={props.modelOptions}
                  onChange={(model) => void selectAndConfirmModel(model)}
                />
              </div>
              <Show when={onboardingModelConfirmed()}>
                <div class="onboarding-specialty-step message-entry-animated">
                  <ChoiceCard
                    title={frameWord("help-most")}
                    hint={frameWord("help-hint")}
                    choices={[...ONBOARDING_CHOICES, frameWord("other")]}
                    customChoice={frameWord("other")}
                    pending={submitting()}
                    onSubmit={completeOnboarding}
                  />
                </div>
              </Show>
            </article>
          </Show>
          <PinnedMessages
            pins={pins()}
            onUnpin={(pin) => void togglePin(pin.messageId, pin.text)}
          />
          <Show when={allDrawn() && hiddenCount() > 0}>
            <button
              type="button"
              class="show-earlier"
              ref={(button) => watchEarlier(button)}
              onClick={() => showEarlier()}
            >
              {t("showEarlier", { count: String(Math.min(MESSAGE_WINDOW, hiddenCount())) })}
            </button>
          </Show>
          <For each={shownMessages()}>
            {(message, index) => {
              const animate = message.animate === true && markMessageSeen(message.id);
              const folded = () => turnFolds().starts.get(index());
              const toolRun = createMemo(() => folded() ?? toolRuns().get(index()) ?? null, null, {
                equals: sameTools,
              });
              return (
                <Show when={!retries().hidden.has(message.id) && !turnFolds().hidden.has(index())}>
                  <Switch
                    fallback={
                      <article
                        data-message-id={message.id}
                        class="message-entry"
                        classList={{
                          "message-entry-animated": animate,
                          "message-entry-user": message.author === "you",
                          "message-entry-bot": message.author === "bot",
                          "message-entry-system": isSystemNote(message),
                          "message-entry-routine": Boolean(
                            routineNote(message) || routineDesignNote(message),
                          ),
                        }}
                      >
                        <div class="message-shell">
                          <div
                            classList={{
                              "user-bubble": message.author === "you",
                              "bot-bubble": message.author !== "you",
                              "bot-bubble-streaming":
                                message.author !== "you" && Boolean(message.streaming),
                            }}
                          >
                            <MessageBody
                              message={message}
                              attempts={retries().attempts.get(message.id)}
                              referencedMessage={
                                message.replyToMessageId
                                  ? messagesById().get(message.replyToMessageId)
                                  : undefined
                              }
                              bots={props.bots}
                              onSelectAgent={(botId) => props.onSelectAgent(botId)}
                              onOpenLink={(url) => void openMessageLink(url)}
                              onPreview={(attachment) => void previewAttachment(attachment)}
                              onOpenPreview={openPreviewPane}
                              onOpenFile={(path, files) => void openLinkedFile(path, files)}
                              onOpenSite={(url) => {
                                setBrowserAddress(url);
                                void openBrowserAddress(false);
                              }}
                              onAttachmentAction={(attachment, action) =>
                                void attachmentAction(attachment, action)
                              }
                              onResend={
                                // One button for one fault: the note below has it (A18).
                                brokeOffSaid(message)
                                  ? undefined
                                  : (body) => void submitMessage(body, message)
                              }
                              // Looked up only for a fault: a long chat must stay quick.
                              faultBelow={brokeOffSaid(message)}
                              faultOver={Boolean(message.fix) && faultOver(message.id)}
                              stopSaid={stopSaid(message)}
                              onUndoLearned={props.onUndoLearned}
                              onRuleStop={props.onRuleStop}
                              onOpenFirst={props.onOpenFirst}
                              offer={otherAi(message.fix)}
                              onOffer={() => {
                                const botId = props.bot?.id;
                                const offer = otherAi(message.fix);
                                if (!botId || !offer) return;
                                if (offer.kind === "sign-in") {
                                  void window.sahkarmi.providerSetup
                                    ?.connect(offer.provider)
                                    .catch(pressFailed);
                                  return;
                                }
                                // The task waited; it carries on with the chosen AI at once.
                                const last = props.messages.findLast(
                                  (item) => item.author === "you" && item.body.trim(),
                                );
                                void props
                                  .onSwitchAi?.(botId, offer.provider)
                                  .then(() =>
                                    last
                                      ? submitMessage(wayOn(message, last.body), last)
                                      : undefined,
                                  )
                                  .catch(() => undefined);
                              }}
                              onOtherModel={() => setActiveRightPanel("settings")}
                              onFix={(reason) => {
                                if (RESEND_FIXES.has(reason) || fixOpened().has(message.id)) {
                                  const last = props.messages.findLast(
                                    (item) => item.author === "you" && item.body.trim(),
                                  );
                                  const again = message.resume ? undefined : last;
                                  if (last) void submitMessage(wayOn(message, last.body), again);
                                  return;
                                }
                                setFixOpened((ids) => new Set(ids).add(message.id));
                                props.onFixFailure?.(reason);
                              }}
                              onQuickReply={
                                message.author === "bot" && props.messages.at(-1)?.id === message.id
                                  ? (choice) => void submitMessage(choice)
                                  : undefined
                              }
                            />
                          </div>
                          <MessageActions
                            message={message}
                            pickerOpen={openReactionMessageId() === message.id}
                            moreOpen={openMoreMessageId() === message.id}
                            expandedEmoji={expandedEmojiMessageId() === message.id}
                            copied={copiedMessageId() === message.id}
                            onTogglePicker={() => {
                              setOpenReactionMessageId((open) =>
                                open === message.id ? null : message.id,
                              );
                              setOpenMoreMessageId(null);
                              setExpandedEmojiMessageId(null);
                            }}
                            onToggleMore={() => {
                              setOpenMoreMessageId((open) =>
                                open === message.id ? null : message.id,
                              );
                              setOpenReactionMessageId(null);
                              setExpandedEmojiMessageId(null);
                            }}
                            onExpandEmoji={() =>
                              setExpandedEmojiMessageId((open) =>
                                open === message.id ? null : message.id,
                              )
                            }
                            onReact={(emoji) => void reactToMessage(message, emoji)}
                            onReply={() => replyToMessage(message)}
                            onCopy={() => void copyMessage(message)}
                            onCopyPlain={() => void copyMessage(message, true)}
                            speaking={speakingId() === message.id}
                            onReadAloud={() => void readAloud(message)}
                            onBranch={
                              !message.kind || message.kind === "text"
                                ? () => void branchFrom(message)
                                : undefined
                            }
                            branchDisabled={agentActivity() === "Working"}
                            pinned={pins().some((pin) => pin.messageId === message.id)}
                            onTogglePin={() => void togglePin(message.id, message.body)}
                            onRemove={
                              window.sahkarmi.agent.hideMessage
                                ? () => void removeMessage(message.id)
                                : undefined
                            }
                          />
                        </div>
                        <Show when={message.reaction}>
                          {(emoji) => (
                            <button
                              type="button"
                              class="message-reaction-pill"
                              aria-label={frameWord("remove-reaction", { emoji: emoji() })}
                              onClick={() => void reactToMessage(message, null)}
                            >
                              {emoji()}
                            </button>
                          )}
                        </Show>
                      </article>
                    }
                  >
                    <Match when={message.receipt}>
                      <p class="turn-receipt" data-message-id={message.id}>
                        {message.body}
                      </p>
                      <Show when={props.bot?.id}>
                        {(botId) => (
                          <>
                            <Show when={endingFor(message.id.replace(/^receipt-/, ""))}>
                              {(ending) => (
                                <Suspense>
                                  <TaskProof
                                    turnId={message.id.replace(/^receipt-/, "")}
                                    ending={ending()}
                                  />
                                </Suspense>
                              )}
                            </Show>
                            <TaskChanges
                              turn={{ botId: botId(), turnId: message.id.replace(/^receipt-/, "") }}
                            />
                          </>
                        )}
                      </Show>
                    </Match>
                    <Match when={message.kind === "tool" && message.tool}>
                      <Show when={toolRun()}>
                        {(tools) => (
                          <div classList={{ "thinking-entry-animated": animate }}>
                            <Show
                              when={tools().length === 1 && tools()[0]}
                              fallback={
                                <ToolGroupCard
                                  tools={tools()}
                                  botId={props.bot?.id}
                                  worked={
                                    folded() ? { ms: turnFolds().workedMs.get(index()) } : undefined
                                  }
                                />
                              }
                            >
                              {(tool) => <ToolCallCard tool={tool()} botId={props.bot?.id} />}
                            </Show>
                          </div>
                        )}
                      </Show>
                    </Match>
                    <Match when={message.exchange}>
                      {(exchange) => (
                        <article
                          class="exchange-message-entry"
                          classList={{ "exchange-message-entry-animated": animate }}
                        >
                          <ExchangeSystemRow
                            message={message}
                            bots={props.bots}
                            onSelectAgent={(botId) => props.onSelectAgent(botId)}
                          />
                          <Show
                            when={
                              exchange().direction !== "outgoing" && message.attachments?.length
                            }
                          >
                            <div class="exchange-agent-attachments">
                              <AttachmentCards
                                attachments={message.attachments ?? []}
                                onPreview={(attachment) => void previewAttachment(attachment)}
                                onOpenPreview={openPreviewPane}
                                offer
                                onAction={(attachment, action) =>
                                  void attachmentAction(attachment, action)
                                }
                              />
                            </div>
                          </Show>
                        </article>
                      )}
                    </Match>
                    <Match when={message.kind === "thinking"}>
                      <div classList={{ "thinking-entry-animated": animate }}>
                        <ThinkingDisclosure
                          items={message.items ?? []}
                          streaming={Boolean(message.streaming)}
                        />
                      </div>
                    </Match>
                  </Switch>
                </Show>
              );
            }}
          </For>
          <ActivityIndicator
            bot={props.bot}
            activity={shownActivity()}
            now={activityNow()}
            activeSince={activeSince()}
            line={waitsOnPage() ? t("browserWaits") : null}
          />
        </Show>
      </div>

      <div class="composer-wrap">
        {/* What only informs: these lines, the suggestion and the tip show one at a time, the
            first of them (A18; the rule is in room.css). */}
        <Show when={helpAsked()}>
          <div class="help-done-row">
            <Show
              when={helpAsked()?.seen}
              fallback={
                <button type="button" class="help-done-button" onClick={sayHelpDone}>
                  {helpIsSignIn() ? t("helpDoneSignIn") : t("takeoverDone")}
                </button>
              }
            >
              <p class="help-seen" role="status">
                {t("helpSeen", { name: props.bot?.name ?? "" })}
              </p>
            </Show>
          </div>
        </Show>
        {props.memoryLine}
        {/* Point 19: the free AI starts when it is needed; while it wakes, one calm line (a message
            sent now waits for it and is sent once, never an error). */}
        <Show
          when={
            props.bot &&
            providerForModel(props.bot.model) === "opencode" &&
            props.agentStatus.providers?.find((row) => row.id === "opencode")?.state === "checking"
          }
        >
          <p class="free-ai-waking" role="status">
            {t("freeAiWaking")}
          </p>
        </Show>
        <Show when={helpOffer()?.botId === props.bot?.id ? helpOffer() : null}>
          {(shown) => (
            <Suspense>
              <SuggestionChip
                suggestion={shown().found}
                coworker={props.bot?.name}
                ready={shown().ready || shown().acted}
                onAct={(found) => {
                  const offer = shown();
                  setHelpOffer({ ...offer, acted: true });
                  const done = props.onActOnSuggestion?.(found, offer.botId);
                  done?.catch(() => helpOffer()?.found === found && setHelpOffer(offer));
                  return done ?? Promise.resolve(undefined);
                }}
                onCarryOn={carryOnFor(shown())}
                onClose={() => closeOffer(shown().found)}
              />
            </Suspense>
          )}
        </Show>
        {/* A decision waiting for the owner stays docked above the message box: the chat keeps
            growing above it while the coworker works, so the buttons never move under the pointer. */}
        <div class="approval-dock" ref={dockElement}>
          {/* One thing at a time (A18): a sign-in, then a request, then a question, then the rest. */}
          <Show when={dockItem()?.approval} keyed>
            {(approval) => (
              <ul class="approval-list inline-approvals" aria-label={t("approvals")}>
                <ApprovalCard
                  approval={approval}
                  bot={props.bot}
                  onDecide={(id, decision, note) =>
                    props.onDecideApproval?.(id, decision, note) ?? Promise.resolve()
                  }
                  onOpenCoworker={() => undefined}
                  inline
                />
              </ul>
            )}
          </Show>
          <Show when={dockItem()?.secure} keyed>
            {(request) => (
              <SecureInputCard
                request={request}
                onSubmit={(id, value) =>
                  props.onSubmitSecureInput?.(id, value) ?? Promise.resolve()
                }
                onFillFromVault={props.onFillSecureInputFromVault}
                botName={props.bot?.name}
                onTakeOver={(id) => props.onTakeOverSecureInput?.(id)}
                onDismiss={(id) => props.onDismissSecureInput?.(id)}
                onShowPage={openBrowserPage}
              />
            )}
          </Show>
          <Show when={dockItem()?.id === "prompt" ? props.prompt : null}>
            {(prompt) => (
              <PromptCard
                questions={prompt().questions}
                onSubmit={(answers) => props.onAnswerPrompt(answers)}
              />
            )}
          </Show>
          <Show when={dockItems().length > 1}>
            <p class="approval-more" role="status">
              <button type="button" class="link-button" onClick={showNextInDock}>
                {t("taskMoreWaiting", { count: String(dockItems().length - 1) })}
              </button>
              <Show when={props.onOpenView && (props.pendingApprovals?.length ?? 0) > 1}>
                {" · "}
                <button
                  type="button"
                  class="link-button"
                  onClick={() => props.onOpenView?.("approvals")}
                >
                  {t("showAll")}
                </button>
              </Show>
            </p>
          </Show>
          {/* No offer of more work under a failure (A20). */}
          <Show when={dockItems().length === 0 && !failedLast()}>{props.dock}</Show>
        </div>
        <Tip
          id="chat-follow-up"
          folded="tipWriting"
          text="tipChatFollowUp"
          when={
            !props.pendingApprovals?.length &&
            !props.activeTurnId &&
            // Never under a failure: nothing was answered there.
            !failedLast() &&
            shownMessages().some((message) => message.author === "bot" && !message.streaming)
          }
        />
        <Show
          when={
            props.plan?.steps.length && props.plan.turnId === props.activeTurnId ? props.plan : null
          }
        >
          {(plan) => <PlanCard plan={plan()} folded={personNeeded()} />}
        </Show>
        <Show when={awayFromLatest()}>
          <button
            type="button"
            class="jump-to-latest own-look"
            classList={{ "jump-to-latest-unseen": unseenWhileAway() }}
            aria-label={t("jumpToLatest")}
            title={t("jumpToLatest")}
            onClick={jumpToLatest}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              class="size-[16px] fill-none stroke-current"
            >
              <path
                d="M10 4v11m0 0-4.5-4.5M10 15l4.5-4.5"
                stroke-width="1.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
        </Show>
        <For each={currentDraft().attachments}>
          {(attachment) => (
            <div class="composer-attachment">
              <span
                classList={{
                  "file-type-badge": attachment.kind === "file",
                  "attachment-thumb": attachment.kind !== "file",
                }}
              >
                <Show when={attachment.kind === "image"} fallback={fileBadge(attachment)}>
                  <img src={attachment.previewUrl ?? ""} alt="" />
                </Show>
              </span>
              <span>
                <strong>{attachment.name}</strong>
                <small>{formatFileSize(attachment.size)}</small>
              </span>
              <button
                type="button"
                aria-label={t("homeRemoveFile", { name: attachment.name })}
                onClick={() => removeAttachment(attachment.id)}
              >
                <CloseIcon />
              </button>
            </div>
          )}
        </For>
        <Show when={replyTarget()}>
          {(target) => (
            <div class="composer-reply-preview">
              <div>
                <span>
                  {target().author === "you"
                    ? frameWord("replying-you")
                    : frameWord("replying", { name: props.bot?.name ?? "" })}
                </span>
                <p>{target().body || frameWord("attachment")}</p>
              </div>
              <button
                type="button"
                aria-label={frameWord("cancel-reply")}
                onClick={() => updateCurrentDraft({ replyToMessageId: null })}
              >
                <CloseIcon />
              </button>
            </div>
          )}
        </Show>
        <Show when={composerError()}>
          {(error) => (
            <div class="composer-error" role="alert">
              {error()}
            </div>
          )}
        </Show>
        <Show when={scheduleMode()}>
          <div class="schedule-panel">
            <CadencePicker draft={cadenceDraft()} onChange={setCadenceDraft} />
            <ScheduleList
              schedules={props.schedules}
              onToggle={props.onToggleSchedule}
              onDelete={props.onDeleteSchedule}
              onRunNow={props.onRunSchedule}
            />
          </div>
        </Show>
        <Show when={window.sahkarmi.home?.sideAnswer && props.bot}>
          <SideQuestion
            bot={props.bot}
            messages={props.messages}
            working={agentActivity() === "Working"}
          />
        </Show>
        <Show when={scheduleNotice()}>
          <div class="composer-notice" role="status">
            {scheduleNotice()}
          </div>
        </Show>
        <Show when={stuck()}>
          <div class="composer-notice composer-notice-waiting composer-notice-stuck" role="status">
            <span>{t("stuckLine", { duration: silenceLabel() })}</span>
            <button type="button" class="link-button" onClick={() => props.onStop()}>
              {t("stuckStop")}
            </button>
            <button
              type="button"
              class="link-button"
              onClick={() => setKeptWaitingAt(lastUpdateAt())}
            >
              {t("stuckKeepWaiting")}
            </button>
          </div>
        </Show>
        <Show when={stillStarting()}>
          <div class="composer-notice composer-notice-waiting" role="status">
            {t("aiStillStarting", { provider: providerName() })}
          </div>
        </Show>
        <Show when={noInternet() || providerSilent()}>
          <div class="composer-notice composer-notice-waiting" role="status">
            <Show
              when={noInternet()}
              fallback={
                silentStep()
                  ? t("stepSilent", { step: silentStep() ?? "", duration: silenceLabel() })
                  : t("providerSilent", { provider: providerName(), duration: silenceLabel() })
              }
            >
              <strong>{t("noInternet")}</strong>{" "}
              {t("noInternetDetail", { provider: providerName() })}
            </Show>
          </div>
        </Show>
        <div
          class="composer"
          classList={{
            "composer-scheduling": scheduleMode(),
            "composer-off": !canWrite() || onboardingModelRequired(),
          }}
          data-tour="composer"
        >
          <div class="composer-input-label">
            <ComposerEditor
              onSlash={() => openPalette({ chatOnly: true })}
              botId={props.bot?.id}
              bots={props.bots}
              value={currentDraft().text}
              disabled={!canWrite() || onboardingModelRequired()}
              placeholder={composerPlaceholder()}
              ariaLabel={t("messagePlaceholder", { name: props.bot?.name ?? "" })}
              suggestion={shownSuggestion()}
              onAcceptSuggestion={() => {
                if (helpAsked()) {
                  sayHelpDone();
                  return;
                }
                const text = shownSuggestion();
                if (text) updateCurrentDraft({ text });
                setStartKind("suggestion");
                setSuggestion(null);
              }}
              onValueChange={(text) => updateCurrentDraft({ text })}
              onSubmit={() => {
                const draft = currentDraft();
                const empty = !draft.text.trim() && draft.attachments.length === 0;
                if (empty && helpAsked() && !helpAsked()?.seen) sayHelpDone();
                else void submitMessage();
              }}
              onEscape={() => {
                if (props.activeTurnId && !scheduleMode()) props.onStop();
              }}
              onLongPaste={(text) => void attachPastedText(text)}
            />
          </div>
          <div class="composer-toolbar">
            <Show when={props.bot && !scheduleMode()}>
              <span class="plus-anchor">
                <button
                  type="button"
                  class="composer-icon-button composer-more"
                  aria-haspopup="menu"
                  aria-expanded={plusOpen()}
                  aria-label={t("composerMore")}
                  title={t("composerMore")}
                  ref={plusButton}
                  onClick={() => setPlusOpen((open) => !open)}
                >
                  <svg aria-hidden="true" viewBox="0 0 20 20" class="composer-glyph">
                    <path
                      d="M10 4.5v11M4.5 10h11"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.8"
                      stroke-linecap="round"
                    />
                  </svg>
                </button>
                <Show when={plusOpen()}>
                  <PlusMenu
                    keep={() => plusButton}
                    onClose={() => {
                      setPlusOpen(false);
                      plusButton?.focus();
                    }}
                    items={[
                      {
                        label: t("plusAddFile"),
                        icon: "file",
                        disabled: attachmentBusy() || !canWrite() || onboardingModelRequired(),
                        run: () => void chooseAttachments(),
                      },
                      ...(document.querySelector(".side-question-open")
                        ? [
                            {
                              label: t("sideAskOpen"),
                              icon: "side" as const,
                              run: () =>
                                document
                                  .querySelector<HTMLButtonElement>(".side-question-open")
                                  ?.click(),
                            },
                          ]
                        : []),
                      { label: t("plusSchedule"), icon: "clock", run: () => setScheduleMode(true) },
                      {
                        label: t("plusChooseAi"),
                        icon: "ai",
                        pressed: extrasOpen(),
                        run: toggleExtras,
                      },
                      {
                        // C0b: the 1,650 apps, findable without waiting for a suggestion.
                        label: t("plusConnectApps"),
                        icon: "team",
                        run: () => {
                          const go = allCommands().find(
                            (command) => command.id === "go:marketplace",
                          );
                          if (go) runCommand(go);
                        },
                      },
                      {
                        label: t("navOrchestrator"),
                        icon: "team",
                        run: () => {
                          const go = allCommands().find(
                            (command) => command.id === "go:orchestrator",
                          );
                          if (go) runCommand(go);
                        },
                      },
                    ]}
                    hint={t("plusHint")}
                  />
                </Show>
              </span>
            </Show>
            <button
              type="button"
              class="composer-icon-button"
              aria-label={t("attachFile")}
              title={t("attachFile")}
              disabled={attachmentBusy() || !canWrite() || onboardingModelRequired()}
              onClick={() => void chooseAttachments()}
            >
              <PaperclipIcon />
            </button>
            <Show when={props.bot}>
              <Show when={featureOn("simple-home")}>
                <AiOutcomeChoice
                  value={settingsModel()}
                  modelOptions={props.modelOptions}
                  agentStatus={props.agentStatus}
                  disabled={!canWrite()}
                  nameBeside={extrasOpen()}
                  onChange={(model) => void selectAndConfirmModel(model)}
                />
              </Show>
              <Show when={extrasOpen()}>
                <ProviderModelPicker
                  value={settingsModel()}
                  modelOptions={props.modelOptions}
                  agentStatus={props.agentStatus}
                  disabled={!canWrite()}
                  disabledReason={t("modelConnectHint")}
                  onChange={(model) => void selectAndConfirmModel(model)}
                />
                <label
                  class="composer-effort"
                  classList={{
                    "composer-effort-off": !canWrite() || reasoningOptions().length < 2,
                  }}
                  title={
                    reasoningOptions().length < 2
                      ? t("composerEffortSingle")
                      : t("composerEffortHint")
                  }
                >
                  <span class="composer-effort-label">{t("composerEffort")}</span>
                  {/* Inside the pill: not the page's boxed select (two boxes over each other). */}
                  <select
                    class="own-look"
                    value={settingsReasoning()}
                    aria-label={t("composerEffort")}
                    disabled={!canWrite() || reasoningOptions().length < 2}
                    onChange={(event) => {
                      const reasoningEffort = event.currentTarget.value as AgentReasoningEffort;
                      setSettingsReasoning(reasoningEffort);
                      void saveBotPatch({ reasoningEffort });
                    }}
                  >
                    <For each={reasoningOptions()}>
                      {(effort) => <option value={effort}>{reasoningLabel(effort)}</option>}
                    </For>
                  </select>
                </label>
              </Show>
              <Show when={pendingRuntimeDetail()}>
                {(detail) => (
                  <span class="header-model-pending" title={detail()}>
                    {t("afterThisTurn")}
                  </span>
                )}
              </Show>
              <Show when={!canWrite() && props.onOpenAiSettings}>
                <button
                  type="button"
                  class="composer-connect-link"
                  title={t("modelConnectHint")}
                  onClick={() => props.onOpenAiSettings?.()}
                >
                  {t("modelConnect")}
                </button>
              </Show>
            </Show>
            <VoiceRecorder
              disabled={!canWrite() || submitting()}
              startRequest={voiceStartRequest()}
              onAttach={(attachments, transcript) => {
                addAttachments(attachments);
                if (transcript) {
                  setStartKind("voice");
                  noteUsageEvent({
                    name: "feature_used",
                    fields: { feature: "voice", action: "finished" },
                  });
                  updateCurrentDraft({
                    text: currentDraft().text
                      ? `${currentDraft().text.trimEnd()}\n${transcript}`
                      : transcript,
                  });
                }
              }}
              onError={setComposerError}
            />
            <Show when={extrasOpen()}>
              <button
                type="button"
                role="switch"
                class="schedule-toggle"
                classList={{ "schedule-toggle-on": scheduleMode() }}
                aria-checked={scheduleMode()}
                onClick={() => setScheduleMode((value) => !value)}
              >
                <span class="schedule-toggle-track" aria-hidden="true">
                  <span />
                </span>
                {t("runOnSchedule")}
              </button>
            </Show>
            <span class="composer-toolbar-spacer" />
            <Show when={props.activeTurnId && !scheduleMode()}>
              <button
                type="button"
                class="voice-button voice-button-active"
                aria-label={t("cmdStopCoworker", { name: props.bot?.name ?? "" })}
                title={t("stopHint")}
                onClick={() => props.onStop()}
              >
                <StopIcon />
              </button>
            </Show>
            {/* While a coworker works, Send stays: the message waits in its queue. */}
            <Show
              when={
                !props.activeTurnId ||
                scheduleMode() ||
                Boolean(currentDraft().text) ||
                currentDraft().attachments.length > 0
              }
            >
              <button
                type="button"
                class="voice-button send-button"
                classList={{
                  "send-button-ready":
                    (Boolean(currentDraft().text.trim()) ||
                      currentDraft().attachments.length > 0) &&
                    !submitting(),
                  "send-button-busy": submitting(),
                }}
                aria-label={scheduleMode() ? t("scheduleLabel") : frameWord("send")}
                title={sendTitle()}
                disabled={submitting() || !canWrite() || onboardingModelRequired()}
                onClick={() => void submitMessage()}
              >
                <Show
                  when={submitting()}
                  fallback={
                    <Show when={scheduleMode()} fallback={<SendArrowIcon />}>
                      <ClockIcon />
                    </Show>
                  }
                >
                  <span class="send-button-spinner" aria-hidden="true" />
                </Show>
                <span class="send-button-label">{sendLabel()}</span>
              </button>
            </Show>
          </div>
        </div>
      </div>

      <Show when={mediaPreview()}>
        {(preview) => (
          <Dialog
            class="media-modal"
            size="xl"
            title={preview().attachment.name}
            onClose={() => setMediaPreview(null)}
            foot={
              <>
                <button
                  type="button"
                  class="dlg-btn"
                  onClick={() => void attachmentAction(preview().attachment, "reveal")}
                >
                  {revealLabel()}
                </button>
                <button
                  type="button"
                  class="dlg-main"
                  onClick={() => void attachmentAction(preview().attachment, "open")}
                >
                  {t("attachmentOpen")}
                </button>
              </>
            }
          >
            <Switch>
              <Match when={preview().attachment.previewKind === "image"}>
                <img
                  class="media-image"
                  src={preview().attachment.previewUrl ?? ""}
                  alt={preview().attachment.name}
                />
              </Match>
              <Match when={preview().attachment.previewKind === "pdf"}>
                <iframe
                  class="media-document"
                  title={preview().attachment.name}
                  src={preview().attachment.previewUrl ?? ""}
                />
              </Match>
              <Match when={preview().attachment.previewKind === "text"}>
                <pre class="media-text">
                  {preview().loading
                    ? t("boardLoading")
                    : (preview().error ?? preview().text ?? "")}
                </pre>
              </Match>
            </Switch>
          </Dialog>
        )}
      </Show>

      <Show when={screenOpen() && browserCompact()}>
        <aside
          class="browser-compact"
          classList={{ "browser-compact-controlled": Boolean(shownBrowserControl()) }}
          aria-label={t("browserPages")}
        >
          <header class="browser-compact-header">
            <span class="browser-compact-heading">
              <ComputerIcon />
              {t("browser")}
            </span>
            <button
              type="button"
              class="browser-compact-action"
              aria-label={t("browserNewPage")}
              title={t("browserNewPage")}
              onClick={openNewBrowserPage}
            >
              <PlusIcon />
            </button>
            <button
              type="button"
              class="browser-compact-action"
              aria-label={t("browserExpand")}
              title={t("browserExpand")}
              onClick={showBrowserPanel}
            >
              <ExpandIcon />
            </button>
            <button
              type="button"
              class="browser-compact-action"
              aria-label={t("hideBrowser")}
              title={t("hideBrowser")}
              onClick={hideBrowserPanel}
            >
              <CloseIcon />
            </button>
          </header>
          <Show
            when={browserTabs().length > 0}
            fallback={<BrowserStartMenu onAction={runBrowserStartAction} />}
          >
            <BrowserPageList
              tabs={browserTabs()}
              activeTabId={activeBrowserTab()?.id ?? null}
              previews={browserPreviews()}
              controlledTabIds={controlledBrowserTabIds()}
              onOpen={openBrowserPage}
              onClose={props.onCloseBrowserTab}
            />
          </Show>
        </aside>
      </Show>

      <Show when={browserLive()}>
        <aside
          id="browser-side-panel"
          class="browser-panel"
          classList={{
            "browser-panel-controlled": Boolean(shownBrowserControl()),
          }}
          aria-label={t("browser")}
        >
          <PanelResizer
            class="right-panel-resizer"
            label={frameWord("size-right")}
            controls="browser-side-panel"
            direction="right"
            value={browserPanelWidth()}
            defaultValue={browserPanelDefault()}
            min={BROWSER_PANEL_MIN}
            max={maxBrowserPanelWidth}
            onResize={setBrowserPanelWidth}
            onResizeEnd={(value) => savePanelWidth(BROWSER_PANEL_STORAGE_KEY, value)}
          />
          <InspectorTabs current="browser" onSelect={openInspector} />
          <header class="browser-panel-header">
            <div class="browser-tabs">
              <div class="browser-tab-strip" role="tablist" aria-label={frameWord("tabs")}>
                <For each={stripTabs()}>
                  {(tab) => {
                    const title = () =>
                      `${tab.needsYou ? `${t("browserNeedsYou")}: ` : ""}${
                        tab.loading ? t("boardLoading") : tab.title || tab.url
                      }`;
                    const control = () => browserControlForTab(tab);
                    const controller = () => browserControllerForTab(tab);
                    return (
                      <div
                        class="browser-tab-wrap"
                        classList={{ "browser-tab-controlled": Boolean(control()) }}
                      >
                        <button
                          type="button"
                          role="tab"
                          class="browser-tab"
                          classList={{ "browser-tab-active": activeBrowserTab()?.id === tab.id }}
                          aria-selected={props.activeBrowserTabId === tab.id}
                          aria-label={
                            control()
                              ? frameWord("tab-by", {
                                  title: title(),
                                  name: controller()?.name ?? t("boardFilterCoworker"),
                                })
                              : title()
                          }
                          onClick={() => props.onActivateBrowserTab(tab.id)}
                        >
                          <Show when={control()}>
                            {(session) => (
                              <span
                                class="browser-tab-control"
                                classList={{
                                  "browser-tab-control-acting": session().phase === "acting",
                                }}
                                title={`${controller()?.name ?? t("boardFilterCoworker")}: ${browserActionLabel(session().action)}`}
                              >
                                <BrowserControlIcon />
                              </span>
                            )}
                          </Show>
                          <Show when={tab.needsYou}>
                            <span class="browser-tab-needs" aria-hidden="true" />
                          </Show>
                          <span class="browser-tab-title">{title()}</span>
                        </button>
                        <button
                          type="button"
                          class="browser-tab-close"
                          aria-label={frameWord("close", { name: tab.title || t("browser") })}
                          onClick={() => props.onCloseBrowserTab(tab.id)}
                        >
                          <CloseIcon />
                        </button>
                      </div>
                    );
                  }}
                </For>
                <button
                  type="button"
                  class="browser-new-tab"
                  aria-label={frameWord("new-tab")}
                  onClick={() => openNewBrowserPage()}
                >
                  <PlusIcon />
                </button>
              </div>
              <button
                type="button"
                class="browser-more-button"
                aria-expanded={moreTabsOpen()}
                onClick={() => setMoreTabsOpen((open) => !open)}
              >
                {t("browserMoreTabs")}
                {otherTabs().length > 0 ? ` (${otherTabs().length})` : ""}
              </button>
            </div>
            <div class="browser-panel-actions">
              {/* Full screen hides the chat: its approval card and Stop stay in reach here, in
                  the fixed top row, so nothing above the page moves. */}
              <Show
                when={
                  browserFullscreen() &&
                  (props.waitingForApproval || (props.pendingApprovals?.length ?? 0) > 0)
                }
              >
                <button
                  type="button"
                  class="browser-panel-action browser-panel-approval"
                  onClick={() => setBrowserFullscreen(false)}
                >
                  {(props.pendingApprovals?.length ?? 0) > 1
                    ? t("toolKindApprovalMany", { count: String(props.pendingApprovals?.length) })
                    : t("toolKindApprovalOne")}
                </button>
              </Show>
              <Show when={browserFullscreen() && props.activeTurnId}>
                <button
                  type="button"
                  class="browser-panel-action browser-panel-stop"
                  onClick={() => props.onStop()}
                >
                  {t("stop")}
                </button>
              </Show>
              <button
                type="button"
                class="browser-panel-action"
                aria-label={t("browserCompact")}
                title={t("browserCompact")}
                onClick={() => {
                  setBrowserFullscreen(false);
                  setBrowserCompact(true);
                }}
              >
                <CompactIcon />
              </button>
              <button
                type="button"
                class="browser-panel-action"
                aria-pressed={browserFullscreen()}
                aria-label={browserFullscreen() ? t("browserRestore") : t("browserExpand")}
                title={browserFullscreen() ? t("browserRestore") : t("browserExpand")}
                onClick={toggleBrowserFullscreen}
              >
                <Show when={browserFullscreen()} fallback={<ExpandIcon />}>
                  <CollapseIcon />
                </Show>
              </button>
            </div>
          </header>
          <BrowserTidiedLine onShow={() => setMoreTabsOpen(true)} />
          <Show when={moreTabsOpen()}>
            <BrowserMoreTabs
              botId={props.bot?.id ?? null}
              tabs={otherTabs()}
              allTabs={browserTabs()}
              onOpen={(tabId) => {
                setMoreTabsOpen(false);
                openBrowserPage(tabId);
              }}
              onReopen={(url) => {
                setMoreTabsOpen(false);
                void window.sahkarmi.browser
                  .open({
                    url,
                    ownerThreadId: props.bot?.threadId ?? null,
                    ownerBotId: props.bot?.id ?? null,
                  })
                  .catch((error: unknown) => setComposerError(errorText(error)));
              }}
            />
          </Show>
          <div class="browser-toolbar">
            <button
              type="button"
              class="browser-toolbar-button"
              aria-label={t("cmdGoBack")}
              title={`${t("cmdGoBack")} (Alt+Left)`}
              disabled={!activeBrowserTab() || activeBrowserTab()?.canGoBack === false}
              onClick={() => navigateBrowser("back")}
            >
              <BrowserBackIcon />
            </button>
            <button
              type="button"
              class="browser-toolbar-button"
              aria-label={frameWord("forward")}
              title={`${frameWord("forward")} (Alt+Right)`}
              disabled={!activeBrowserTab() || activeBrowserTab()?.canGoForward === false}
              onClick={() => navigateBrowser("forward")}
            >
              <BrowserForwardIcon />
            </button>
            <button
              type="button"
              class="browser-toolbar-button"
              classList={{ "browser-toolbar-loading": Boolean(activeBrowserTab()?.loading) }}
              aria-label={frameWord("reload")}
              title={`${frameWord("reload")} (F5)`}
              onClick={() => {
                if (activeBrowserTab()) navigateBrowser("reload");
                else void openBrowserAddress();
              }}
            >
              <BrowserReloadIcon />
            </button>
            <form
              class="browser-address-bar"
              classList={{ "browser-address-secure": browserAddress().startsWith("https://") }}
              onSubmit={(event) => {
                event.preventDefault();
                void openBrowserAddress(true);
                event.currentTarget.querySelector("input")?.blur();
              }}
            >
              <Show when={browserAddress().startsWith("https://")}>
                <svg
                  class="browser-address-lock"
                  aria-hidden="true"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.4"
                >
                  <rect x="3.5" y="7" width="9" height="6.5" rx="1.4" />
                  <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
                </svg>
              </Show>
              <input
                // No page open: an empty address bar, never a leftover address (owner, 20 Dec).
                value={browserTabs().length ? browserAddress() : ""}
                aria-label={frameWord("address")}
                placeholder={frameWord("address")}
                spellcheck={false}
                autocomplete="off"
                onFocus={(event) => event.currentTarget.select()}
                onInput={(event) => setBrowserAddress(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Escape") return;
                  setBrowserAddress(activeBrowserTab()?.url ?? "");
                  event.currentTarget.blur();
                }}
              />
            </form>
            <Show
              when={props.takeover.humanInControl}
              fallback={
                <button
                  type="button"
                  class="takeover-button"
                  classList={{ "takeover-button-requested": takeoverRequests().length > 0 }}
                  onClick={props.onTakeOverBrowser}
                >
                  {t("takeOver")}
                </button>
              }
            >
              <button
                type="button"
                class="takeover-button takeover-button-active"
                onClick={() => {
                  props.onHandBackBrowser(handBackNote().trim() || null, props.bot?.id ?? null);
                  setHandBackNote("");
                }}
              >
                {takeoverRequests().length > 0 ? t("takeoverDone") : t("handBack")}
              </button>
            </Show>
          </div>
          {/* One status row of one height above the page: the working strip, a takeover request
              and "you're in control" take turns in it, so switching between them never moves
              the page. */}
          <Show
            when={
              props.takeover.humanInControl ||
              takeoverRequests().length > 0 ||
              shownBrowserControl() ||
              pageNote()
            }
          >
            <div class="browser-status-slot">
              <Show
                when={
                  pageNote() &&
                  !props.takeover.humanInControl &&
                  takeoverRequests().length === 0 &&
                  !shownBrowserControl()
                }
              >
                <div class="browser-control-strip browser-failed-strip" role="alert">
                  <span>{frameWord(pageFailed() ? "page-failed" : "other-program")}</span>
                  <Show when={pageFailed()}>
                    <button type="button" onClick={() => navigateBrowser("reload")}>
                      {t("voiceTryAgain")}
                    </button>
                  </Show>
                </div>
              </Show>
              <Show
                when={
                  !props.takeover.humanInControl &&
                  takeoverRequests().length === 0 &&
                  shownBrowserControl()
                }
              >
                {(control) => (
                  <div class="browser-control-strip" role="status">
                    <span class="browser-control-dot" aria-hidden="true" />
                    <strong>{browserControlBot()?.name ?? t("boardFilterCoworker")}</strong>
                    <span>{browserActionLabel(control().action)}</span>
                  </div>
                )}
              </Show>
              <Show when={props.takeover.humanInControl || takeoverRequests().length > 0}>
                <div
                  class="takeover-banner"
                  classList={{ "takeover-banner-active": props.takeover.humanInControl }}
                  role="status"
                >
                  <For each={takeoverRequests()}>
                    {(request) => (
                      <p
                        title={`${request.bot?.name ?? request.botId} ${t("takeoverRequested")}: ${request.reason}`}
                      >
                        <strong>{request.bot?.name ?? request.botId}</strong>{" "}
                        {request.seen
                          ? t("helpSeen", { name: request.bot?.name ?? "" })
                          : `${t("takeoverRequested")}: ${request.byApp ? t("helpByApp") : request.reason}`}
                      </p>
                    )}
                  </For>
                  <Show when={!props.takeover.humanInControl && takeoverRequests().length > 0}>
                    <div class="takeover-banner-actions">
                      <button
                        type="button"
                        class="button-primary"
                        onClick={props.onTakeOverBrowser}
                      >
                        {t("takeOver")}
                      </button>
                      <button
                        type="button"
                        onClick={() => props.onHandBackBrowser(null, props.bot?.id ?? null)}
                      >
                        {t("takeoverDone")}
                      </button>
                      <button
                        type="button"
                        onClick={() => props.onDeclineTakeover?.(props.bot?.id ?? null)}
                      >
                        {t("takeoverDecline")}
                      </button>
                    </div>
                  </Show>
                  <Show when={props.takeover.humanInControl}>
                    <p>{t("youAreInControl")}</p>
                    <input
                      value={handBackNote()}
                      placeholder={t("handBackNote")}
                      aria-label={t("handBackNote")}
                      onInput={(event) => setHandBackNote(event.currentTarget.value)}
                    />
                    <Show when={window.sahkarmi.browser.teachStart}>
                      <TeachPanel />
                    </Show>
                  </Show>
                </div>
              </Show>
            </div>
          </Show>
          <div
            class="browser-surface"
            ref={(element) => {
              browserSurface = element;
            }}
          >
            <Show when={browserTabs().length === 0}>
              <BrowserStartMenu onAction={runBrowserStartAction} />
            </Show>
            <Show when={paneHidden()}>
              <Show when={paneStill()} fallback={<div class="browser-still" aria-hidden="true" />}>
                {(image) => <img class="browser-still" src={image()} alt="" aria-hidden="true" />}
              </Show>
            </Show>
          </div>
        </aside>
      </Show>

      {/* Kept alive once opened (hidden, not unmounted): switching tabs is instant and the
          file stays as it was. */}
      <Show when={previewKept() && props.bot}>
        {(bot) => (
          <aside
            id={previewOpen() ? "inspector-side-panel" : undefined}
            class="inspector-panel preview-panel"
            classList={{ "agent-settings-panel": previewOpen(), "pane-kept": !previewOpen() }}
            aria-label={t("inspectorTabsLabel")}
            aria-hidden={!previewOpen()}
          >
            <InspectorTabs current="preview" onSelect={openInspector} />
            <div class="inspector-body">
              <Suspense fallback={<p class="settings-meta">{t("previewLoading")}</p>}>
                <PreviewPane
                  file={previewFile()}
                  files={chatFiles()}
                  newer={newerPreview()}
                  coworker={bot().name}
                  askedLink={askedLink()}
                  onSelect={openPreviewPane}
                  onAction={(file, action) => void attachmentAction(file, action)}
                  onOpenLink={(url) => {
                    setAskedLink(null);
                    setBrowserAddress(url);
                    void openBrowserAddress(false);
                  }}
                  onDismissLink={() => setAskedLink(null)}
                  onKeepUpdated={
                    props.onOfferSchedule
                      ? (file) =>
                          props.onOfferSchedule?.(bot().id, t("dashboardTask", { name: file.name }))
                      : undefined
                  }
                  onClose={() => setActiveRightPanel("none")}
                />
              </Suspense>
            </div>
          </aside>
        )}
      </Show>

      <Show when={inspectorKept() && props.bot}>
        {(bot) => (
          <aside
            id={filesOpen() || scheduleOpen() ? "inspector-side-panel" : undefined}
            class="inspector-panel"
            classList={{
              "agent-settings-panel": filesOpen() || scheduleOpen(),
              "pane-kept": !(filesOpen() || scheduleOpen()),
            }}
            aria-label={t("inspectorTabsLabel")}
            aria-hidden={!(filesOpen() || scheduleOpen())}
          >
            <InspectorTabs current={filesOpen() ? "files" : "schedule"} onSelect={openInspector} />
            <Show when={filesOpen()}>
              <div class="inspector-body">
                <p class="settings-meta">{t("inspectorFilesHint", { name: bot().name })}</p>
                <button
                  type="button"
                  class="inspector-folder"
                  onClick={() =>
                    void window.sahkarmi.agent.revealInstructions(bot().id).catch(pressFailed)
                  }
                >
                  {t("inspectorOpenFolder", { name: bot().name })}
                </button>
                <SharedFilesView compact />
              </div>
            </Show>
            <Show when={scheduleOpen()}>
              <div class="inspector-body">
                <p class="settings-meta">{t("inspectorScheduleHint", { name: bot().name })}</p>
                <button
                  type="button"
                  class="button-primary inspector-new-schedule"
                  onClick={() => setScheduleMode(true)}
                >
                  {t("inspectorNewSchedule")}
                </button>
                <ScheduleList
                  schedules={props.schedules}
                  onToggle={props.onToggleSchedule}
                  onDelete={props.onDeleteSchedule}
                  onRunNow={props.onRunSchedule}
                />
              </div>
            </Show>
          </aside>
        )}
      </Show>

      <Show when={settingsOpen() && props.bot}>
        <aside
          id="settings-side-panel"
          class="agent-settings-panel"
          aria-label={t("cmdCoworkerSettings")}
        >
          <PanelResizer
            class="right-panel-resizer"
            label={t("spResize")}
            controls="settings-side-panel"
            direction="right"
            value={browserPanelWidth()}
            defaultValue={browserPanelDefault()}
            min={BROWSER_PANEL_MIN}
            max={() =>
              Math.min(
                SETTINGS_PANEL_MAX,
                Math.max(
                  SETTINGS_PANEL_MIN,
                  (conversationPanel?.clientWidth || window.innerWidth) - CONVERSATION_PANEL_MIN,
                ),
              )
            }
            onResize={setBrowserPanelWidth}
            onResizeEnd={(value) => savePanelWidth(BROWSER_PANEL_STORAGE_KEY, value)}
          />
          <InspectorTabs current="settings" onSelect={openInspector} />
          <header class="agent-settings-header">
            <button
              type="button"
              class="agent-settings-nav-button"
              aria-label={t("tourBack")}
              onClick={() => setActiveRightPanel("none")}
            >
              <BackIcon />
            </button>
            <h2>{t("settings")}</h2>
            <button
              type="button"
              class="agent-settings-nav-button"
              aria-label={t("close")}
              onClick={() => setActiveRightPanel("none")}
            >
              <CloseIcon />
            </button>
          </header>
          <div class="agent-settings-content">
            <button
              type="button"
              class="agent-settings-avatar"
              aria-label={t("spEditLook")}
              aria-expanded={avatarPickerOpen()}
              onClick={() => setAvatarPickerOpen((open) => !open)}
            >
              <AgentAvatar model={avatarModel()} bot={props.bot} live />
            </button>
            <Show when={avatarPickerOpen()}>
              <section class="avatar-editor" aria-label={t("crewPickerLabel")}>
                <fieldset class="avatar-crew-grid" aria-label={t("crewPickerLabel")}>
                  <legend>{t("crewPickerLabel")}</legend>
                  <For each={CREW}>
                    {(member) => (
                      <button
                        type="button"
                        class="avatar-crew-choice"
                        classList={{ "avatar-choice-selected": shownCrew() === member.id }}
                        aria-label={t("crewPickRobot", { name: member.name })}
                        aria-pressed={shownCrew() === member.id}
                        title={member.name}
                        onClick={() => {
                          setAvatarModel(member.id);
                          void saveBotPatch({ avatarModel: member.id });
                        }}
                      >
                        <AgentAvatar model={member.id} />
                      </button>
                    )}
                  </For>
                </fieldset>
              </section>
            </Show>
            <label class="agent-settings-field">
              <span>{t("mcpName")}</span>
              <input
                value={settingsName()}
                onInput={(event) => setSettingsName(event.currentTarget.value)}
                onBlur={() =>
                  void saveBotPatch({ name: settingsName().trim() || t("newCoworker") })
                }
              />
            </label>
            <label class="agent-settings-field">
              <span>{t("role")}</span>
              <input
                placeholder={t("spRoleHint")}
                value={settingsTitle()}
                onInput={(event) => setSettingsTitle(event.currentTarget.value)}
                onBlur={() => void saveBotPatch({ role: settingsTitle().trim() })}
              />
            </label>
            <label class="agent-settings-field agent-settings-description">
              <span>{t("spAbout")}</span>
              <textarea
                rows={4}
                placeholder={t("spAboutHint")}
                value={settingsDescription()}
                onInput={(event) => setSettingsDescription(event.currentTarget.value)}
                onBlur={() => void saveBotPatch({ description: settingsDescription() })}
              />
            </label>
            <section
              class="agent-settings-instructions"
              aria-labelledby="agent-instructions-heading"
            >
              <div class="agent-settings-section-heading">
                <strong id="agent-instructions-heading">{t("instructions")}</strong>
                <span>{t("instructionsHint")}</span>
              </div>
              <div class="agent-instructions-bar">
                <code>{instructions()?.file ?? "AGENTS.md"}</code>
                <span class="agent-instructions-folder" title={instructions()?.folder ?? ""}>
                  {instructions()?.folder ?? ""}
                </span>
                <button
                  type="button"
                  class="link-button"
                  onClick={() => {
                    const botId = props.bot?.id;
                    if (botId)
                      void window.sahkarmi.agent
                        .revealInstructions(botId)
                        .catch((error) => setInstructionsError(errorText(error)));
                  }}
                >
                  {t("showInFolder")}
                </button>
                <Show when={!instructionsEditing()}>
                  <button
                    type="button"
                    class="link-button"
                    onClick={() => {
                      setInstructionsDraft(instructions()?.text ?? "");
                      setInstructionsConflict(false);
                      setInstructionsEditing(true);
                    }}
                  >
                    {t("edit")}
                  </button>
                </Show>
              </div>
              <Show
                when={instructionsEditing()}
                fallback={
                  <Show
                    when={instructions()?.text.trim()}
                    fallback={<p class="agent-instructions-empty">{t("instructionsEmpty")}</p>}
                  >
                    <div class="agent-instructions-body">
                      <RichMarkdown
                        body={instructions()?.text ?? ""}
                        inline={(text) => (
                          <RichMessageText
                            body={text}
                            bots={props.bots}
                            onSelectAgent={props.onSelectAgent}
                            onOpenLink={(url) => void openMessageLink(url)}
                          />
                        )}
                      />
                    </div>
                  </Show>
                }
              >
                <textarea
                  class="agent-instructions-editor"
                  rows="12"
                  aria-label={t("instructions")}
                  value={instructionsDraft()}
                  onInput={(event) => setInstructionsDraft(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.preventDefault();
                      setInstructionsEditing(false);
                      setInstructionsConflict(false);
                    } else if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                      event.preventDefault();
                      void saveInstructionsDraft(instructionsConflict());
                    }
                  }}
                />
                <Show when={instructionsConflict()}>
                  <p class="agent-instructions-conflict" role="alert">
                    {t("instructionsConflict")}
                  </p>
                </Show>
                <div class="agent-instructions-actions">
                  <button
                    type="button"
                    class="link-button"
                    disabled={instructionsBusy()}
                    onClick={() => {
                      setInstructionsEditing(false);
                      setInstructionsConflict(false);
                    }}
                  >
                    {t("cancel")}
                  </button>
                  <button
                    type="button"
                    class="primary-button"
                    disabled={instructionsBusy()}
                    onClick={() => void saveInstructionsDraft(instructionsConflict())}
                  >
                    {instructionsConflict() ? t("saveAnyway") : t("save")}
                  </button>
                </div>
              </Show>
              <Show when={instructionsError()}>
                <p class="agent-instructions-conflict" role="alert">
                  {instructionsError()}
                </p>
              </Show>
            </section>
            <section class="agent-settings-model" aria-labelledby="agent-model-heading">
              <div class="agent-settings-section-heading">
                <strong id="agent-model-heading">{t("setGroupAi")}</strong>
                <span>{t("spAiHint")}</span>
              </div>
              <div class="agent-settings-model-controls">
                <div class="agent-settings-model-option">
                  <ProviderModelPicker
                    variant="field"
                    ariaLabel={t("setGroupAi")}
                    value={settingsModel()}
                    agentStatus={props.agentStatus}
                    modelOptions={props.modelOptions}
                    disabled={!canWrite()}
                    disabledReason={t("modelConnectHint")}
                    onChange={(model) => void selectAndConfirmModel(model)}
                  />
                  <Show when={selectedModel()}>
                    {(model) => (
                      <p class="agent-settings-model-description">{model().description}</p>
                    )}
                  </Show>
                </div>
                <label class="agent-settings-model-row agent-settings-thinking-row">
                  <span>{t("composerEffort")}</span>
                  <select
                    value={settingsReasoning()}
                    onChange={(event) => {
                      const reasoningEffort = event.currentTarget.value as AgentReasoningEffort;
                      setSettingsReasoning(reasoningEffort);
                      void saveBotPatch({ reasoningEffort });
                    }}
                  >
                    <For each={reasoningOptions()}>
                      {(effort) => <option value={effort}>{reasoningLabel(effort)}</option>}
                    </For>
                  </select>
                </label>
              </div>
            </section>
            <Show when={settingsSaveError()}>
              {(error) => (
                <p class="agent-settings-save-error" role="alert">
                  {error()}
                </p>
              )}
            </Show>
            <div class="agent-settings-notifications">
              <div>
                <strong>{t("bpNotifications")}</strong>
                <span>{t("spNotifyHint")}</span>
              </div>
              <button
                type="button"
                role="switch"
                class="settings-switch"
                classList={{ "settings-switch-on": settingsNotifications() }}
                aria-label={t("bpNotifications")}
                aria-checked={settingsNotifications()}
                onClick={() => {
                  const notifications = !settingsNotifications();
                  setSettingsNotifications(notifications);
                  void saveBotPatch({ notifications });
                }}
              >
                <span />
              </button>
            </div>
            <Show when={window.sahkarmi.checkin && props.bot}>
              {(bot) => <CheckInSetting botId={bot().id} />}
            </Show>
            <Show when={window.sahkarmi.undo && props.bot}>
              {(bot) => <UndoChanges botId={bot().id} />}
            </Show>
            <Show when={window.sahkarmi.chat && props.bot}>
              {(bot) => <CompressChat botId={bot().id} />}
            </Show>
            {/* A-07: the destructive part comes last. */}
            <Show when={props.onDeleteBot && props.bot}>
              {(bot) => (
                <section class="agent-settings-danger">
                  <strong>{t("dangerZone")}</strong>
                  <Show
                    when={confirmingDelete()}
                    fallback={
                      <button type="button" onClick={() => setConfirmingDelete(true)}>
                        {t("deleteCoworker")}
                      </button>
                    }
                  >
                    <p>{t("deleteCoworkerConfirm", { name: bot().name })}</p>
                    <div class="agent-settings-danger-actions">
                      <button
                        type="button"
                        class="agent-settings-danger-confirm"
                        onClick={() => {
                          setConfirmingDelete(false);
                          props.onDeleteBot?.(bot().id);
                        }}
                      >
                        {t("deleteCoworker")}
                      </button>
                      <button type="button" onClick={() => setConfirmingDelete(false)}>
                        {t("cancel")}
                      </button>
                    </div>
                  </Show>
                </section>
              )}
            </Show>
          </div>
        </aside>
      </Show>
    </main>
  );
}

function BranchIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" width="16" height="16">
      <circle cx="6" cy="5" r="2" fill="none" stroke="currentColor" stroke-width="1.5" />
      <circle cx="6" cy="15" r="2" fill="none" stroke="currentColor" stroke-width="1.5" />
      <circle cx="14" cy="9" r="2" fill="none" stroke="currentColor" stroke-width="1.5" />
      <path d="M6 7v6M6 13c0-3 8-1 8-4" fill="none" stroke="currentColor" stroke-width="1.5" />
    </svg>
  );
}
