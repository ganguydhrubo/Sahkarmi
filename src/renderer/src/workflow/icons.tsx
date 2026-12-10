import { Match, Switch } from "solid-js";
import type { WorkflowNodeType } from "../../../shared/workflow-graph";

/** Small line icons for each kind of box, drawn on a 16-unit grid in the current colour. */
export function BoxIcon(props: { type: WorkflowNodeType }) {
  return (
    <svg viewBox="0 0 16 16" class="wfc-icon" aria-hidden="true">
      <Switch>
        <Match when={props.type === "start"}>
          <path d="M5 3.5v9l7-4.5z" />
        </Match>
        <Match when={props.type === "coworker"}>
          <circle cx="8" cy="5.6" r="2.6" />
          <path d="M3.2 13c.6-2.4 2.5-3.6 4.8-3.6s4.2 1.2 4.8 3.6" />
        </Match>
        <Match when={props.type === "ask"}>
          <path d="M3 4.2A1.7 1.7 0 0 1 4.7 2.5h6.6A1.7 1.7 0 0 1 13 4.2v4.6a1.7 1.7 0 0 1-1.7 1.7H7.2L4.4 13v-2.5A1.7 1.7 0 0 1 3 8.8z" />
          <path d="M6.6 5.4a1.5 1.5 0 1 1 2 1.4c-.4.2-.6.5-.6.9" />
        </Match>
        <Match when={props.type === "if"}>
          <path d="M8 2.2l5.8 5.8L8 13.8 2.2 8z" />
          <path d="M6.4 8h3.2" />
        </Match>
        <Match when={props.type === "wait"}>
          <circle cx="8" cy="8" r="5.6" />
          <path d="M8 4.8V8l2.2 1.4" />
        </Match>
        <Match when={props.type === "phone"}>
          <rect x="4.4" y="1.8" width="7.2" height="12.4" rx="1.6" />
          <path d="M7 11.8h2" />
        </Match>
        <Match when={props.type === "email"}>
          <rect x="2" y="3.5" width="12" height="9" rx="1.6" />
          <path d="M2.6 4.4L8 8.6l5.4-4.2" />
        </Match>
        <Match when={props.type === "end"}>
          <path d="M4 13.5V2.8M4 3h7.4l-1.6 2.4L11.4 8H4" />
        </Match>
        <Match when={props.type === "note"}>
          <path d="M3 3h10v6.5L9.5 13H3z" />
          <path d="M9.5 13V9.5H13" />
        </Match>
      </Switch>
    </svg>
  );
}
