import { createSignal, Show } from "solid-js";
import "./next-step-offer.css";
import type { AfterTask } from "../../../shared/intelligence";
import type { ApprovalRequest, CoworkerStatus } from "../../../shared/ipc";
import type { BotMessage } from "../data";
import { featureOn } from "../features";
import {
  chooseOffer,
  currentSignals,
  mayOfferUsual,
  noteAnswer,
  noteShown,
  noteUsualAnswer,
  type OfferId,
  readMemory,
  writeMemory,
} from "../next-steps";
import { language } from "../preferences";
import { requestKey } from "../request-key";
import { momentWord } from "./moment-words";
import { OFFER_TEXT } from "./next-step-offer-text";

const TEXT: Partial<Record<OfferId, { line: string; action: string }>> = {
  "schedule-repeat": { line: "offerScheduleLine", action: "offerScheduleAction" },
  "workflow-team": { line: "offerWorkflowLine", action: "offerWorkflowAction" },
  "office-busy": { line: "offerOfficeLine", action: "offerOfficeAction" },
  "library-file": { line: "offerLibraryLine", action: "offerLibraryAction" },
  "board-results": { line: "offerBoardLine", action: "offerBoardAction" },
  "phone-away": { line: "offerPhoneLine", action: "offerPhoneAction" },
  "skill-repeat": { line: "offerSkillLine", action: "offerSkillAction" },
};

/** Offers that lead to a feature the owner can switch off. */
const NEEDS: Partial<Record<OfferId, string>> = {
  "money-leaks": "money-leaks",
  "value-page": "value-page",
  "rule-guard": "schedules",
};

/** The line and the button of an offer: the first seven from their own file, the rest new. */
function wordsOf(id: OfferId, name: string, say: (key: string) => string) {
  const text = TEXT[id];
  if (text) return { line: say(text.line), action: say(text.action) };
  const key = id as Parameters<typeof momentWord>[0];
  const action = id === "dashboard" ? "make" : id === "chat-long" ? "compress" : "show";
  return { line: momentWord(key, name), action: momentWord(action) };
}

/**
 * One quiet line above the message box (Part F1): the one offer that fits now, with its action
 * and "Not now". Chosen once when it mounts (after a finished task), so it never jumps while read.
 */
export function NextStepOffer(props: {
  botId: string;
  botName?: string;
  coworkers?: number;
  /** What already runs by a schedule: it is not offered to repeat by itself again. */
  scheduled?: string[];
  taskId: string;
  away: boolean;
  statuses: () => Record<string, CoworkerStatus | undefined>;
  messages: () => BotMessage[];
  approvals: () => ApprovalRequest[];
  errorShown: () => boolean;
  live: () => boolean;
  phonePaired: () => boolean;
  /** The job that usually comes next, from the person's own history (C0c point 3). */
  usual?: AfterTask["next"];
  onStartUsual?: (job: NonNullable<AfterTask["next"]>) => void;
  onAccept: (id: OfferId) => void;
  onShown?: (id: OfferId) => void;
}) {
  const now = currentSignals({
    now: Date.now(),
    working: Object.values(props.statuses()).filter((status) => status === "working").length,
    attachments: props
      .messages()
      .flatMap((message) =>
        message.author === "you"
          ? (message.attachments ?? []).map((file) => ({ name: file.name, at: 0 }))
          : [],
      ),
    longTaskAway: props.away,
    phonePaired: props.phonePaired(),
    live: props.live(),
    typing: Boolean(
      (
        document.querySelector(".composer textarea, .composer [contenteditable]")?.textContent ?? ""
      ).trim(),
    ),
    approvalWaiting: props
      .approvals()
      .some((approval) => approval.status === "pending" && approval.botId === props.botId),
    errorShown: props.errorShown(),
    taskId: props.taskId,
    chatLength: props.messages().length,
    coworkers: props.coworkers ?? 1,
    scheduled: (props.scheduled ?? []).map((text) => requestKey(text).key),
  });
  const say = (key: string) =>
    (OFFER_TEXT[language()] ?? OFFER_TEXT.en)?.[key] ?? OFFER_TEXT.en?.[key] ?? "";
  let memory = readMemory();
  const [usual, setUsual] = createSignal(
    props.usual && mayOfferUsual(now, memory, props.usual.key) ? props.usual : null,
  );
  if (usual()) {
    memory = noteShown(memory, now.taskId, now.now);
    writeMemory(memory);
  }
  const answerUsual = (value: "accepted" | "not-now") => {
    const job = usual();
    if (!job) return;
    writeMemory(noteUsualAnswer(readMemory(), job.key, value, Date.now()));
    setUsual(null);
    if (value === "accepted") props.onStartUsual?.(job);
  };
  const first = usual()
    ? null
    : chooseOffer(now, memory, (id) => {
        const need = NEEDS[id];
        return !need || featureOn(need);
      });
  if (first) {
    memory = noteShown(memory, now.taskId, now.now);
    writeMemory(memory);
    void import("../usage-counts").then((counts) => counts.countOffer(first, "shown"));
    props.onShown?.(first);
  }
  const [offer, setOffer] = createSignal<OfferId | null>(first);
  const answer = (id: OfferId, value: "accepted" | "not-now") => {
    writeMemory(noteAnswer(readMemory(), id, value, Date.now()));
    void import("../usage-counts").then((counts) =>
      counts.countOffer(id, value === "accepted" ? "yes" : "not-now"),
    );
    setOffer(null);
    if (value === "accepted") props.onAccept(id);
  };
  const line = (text: string, action: string, onYes: () => void, onNo: () => void) => (
    <aside class="next-step-offer" role="note">
      <span class="next-step-offer-mark" aria-hidden="true">
        ✦
      </span>
      <p>{text}</p>
      <button type="button" class="next-step-offer-go own-look" onClick={onYes}>
        {action}
      </button>
      <button type="button" class="next-step-offer-later own-look" onClick={onNo}>
        {say("offerNotNow")}
      </button>
    </aside>
  );
  return (
    <Show
      when={usual()}
      fallback={
        <Show when={offer()}>
          {(id) =>
            line(
              wordsOf(id(), props.botName ?? "", say).line,
              wordsOf(id(), props.botName ?? "", say).action,
              () => answer(id(), "accepted"),
              () => answer(id(), "not-now"),
            )
          }
        </Show>
      }
    >
      {(job) =>
        line(
          say("offerUsualLine").replace("{title}", job().title),
          say("offerUsualAction"),
          () => answerUsual("accepted"),
          () => answerUsual("not-now"),
        )
      }
    </Show>
  );
}
