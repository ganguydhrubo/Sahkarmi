import "./lapsed-approvals.css";
import { createSignal, For, Show } from "solid-js";
import type { ApprovalRequest } from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { t } from "../i18n";
import { LAPSED_WORD_KEYS, LAPSED_WORDS } from "../lapsed-words";
import { language } from "../preferences";

const SEEN_KEY = "sahkarmi:lapsed-approvals-seen";
const DAY_MS = 86_400_000;

function word(key: (typeof LAPSED_WORD_KEYS)[number], values: Record<string, string> = {}): string {
  const text = LAPSED_WORDS[language()].split("|")[LAPSED_WORD_KEYS.indexOf(key)] ?? key;
  return text.replace(/\{(\w+)\}/g, (_all, name: string) => values[name] ?? "");
}

function readSeen(): string[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}
// Shared by Home and Approvals: closed in one place, gone in both.
const [seen, setSeen] = createSignal<string[]>(readSeen());
function close(id: string): void {
  const next = [...seen().filter((one) => one !== id), id].slice(-200);
  setSeen(next);
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(next));
  } catch {
    // Closed for this visit only.
  }
}

/** Requests whose time ran out in the last day and that the owner has not closed yet. */
export function lapsedApprovals(
  approvals: readonly ApprovalRequest[],
  closed: readonly string[],
  now = Date.now(),
): ApprovalRequest[] {
  return approvals.filter(
    (one) =>
      one.status === "expired" &&
      one.decidedAt !== null &&
      now - Date.parse(one.decidedAt) < DAY_MS &&
      !closed.includes(one.id),
  );
}

/**
 * A request nobody answered left "Waiting" and stood only in History: the work was not done and
 * nothing said so (A20 point 4). One line for each, with one button that asks again.
 */
export default function LapsedApprovals(props: {
  approvals: readonly ApprovalRequest[];
  bots: readonly BotProfile[];
  /** Home shows the newest one only. */
  most?: number;
  onAskAgain: (botId: string, text: string) => unknown;
}) {
  const shown = () =>
    lapsedApprovals(props.approvals, seen())
      .filter((one) => props.bots.some((bot) => bot.id === one.botId))
      .sort((a, b) => (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""))
      .slice(0, props.most ?? 5);
  return (
    <Show when={shown().length > 0}>
      <ul class="approval-list lapsed-approvals">
        <For each={shown()}>
          {(one) => (
            <li class="approval-card approval-ask">
              <span class="approval-ask-text">
                <strong>{props.bots.find((bot) => bot.id === one.botId)?.name}</strong>
                <span>{word("line", { what: one.title })}</span>
              </span>
              <button
                type="button"
                class="button-primary"
                onClick={() => {
                  close(one.id);
                  props.onAskAgain(one.botId, word("message", { what: one.title }));
                }}
              >
                {word("again")}
              </button>
              <button type="button" class="link-button" onClick={() => close(one.id)}>
                {t("close")}
              </button>
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
}
