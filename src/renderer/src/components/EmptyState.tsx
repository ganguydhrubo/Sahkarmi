import { type JSX, Show } from "solid-js";
import "./empty-action.css";

/**
 * An empty page that says what the page is for: a quiet first line, the promise in bold, one
 * sentence of how, and (when there is one) the single thing to press. Faint sample rows sit
 * behind it so the page does not look broken or unfinished. The sample is decoration only.
 */
export function EmptyState(props: {
  lead: string;
  promise: string;
  body: string;
  action?: JSX.Element;
  /** One quiet line instead of the big picture: for a page that has other things to show. */
  compact?: boolean;
}) {
  if (props.compact) {
    return (
      <p class="empty-state-line">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="8" />
          <path d="M6.5 10.2l2.4 2.4 4.6-5" />
        </svg>
        <strong>{props.lead}</strong>
        <span>{props.promise}</span>
      </p>
    );
  }
  return (
    <div class="empty-state">
      <div class="empty-state-sample" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <p class="empty-state-title">
        <span class="empty-state-lead">{props.lead}</span>
        <strong>{props.promise}</strong>
      </p>
      <p class="center-view-empty">{props.body}</p>
      <Show when={props.action}>
        <div class="empty-state-action">{props.action}</div>
      </Show>
    </div>
  );
}

/** A page with nothing in it yet: the one sentence, and the one thing to press. */
export function EmptyAction(props: { text: string; label: string; onAction: () => void }) {
  return (
    <div class="empty-action">
      <p class="center-view-empty">{props.text}</p>
      <button type="button" onClick={() => props.onAction()}>
        {props.label}
      </button>
    </div>
  );
}

/** Puts the cursor in the first field that matches, as if the owner clicked it. */
export function focusField(selector: string): void {
  const field = document.querySelector<HTMLElement>(selector);
  field?.scrollIntoView({ block: "center" });
  field?.focus();
}
