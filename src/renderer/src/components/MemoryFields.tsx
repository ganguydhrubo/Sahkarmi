import { For, Show } from "solid-js";
import {
  localDay,
  MEMORY_REACHES,
  type MemoryAct,
  type MemoryMore,
  type MemoryReach,
} from "../../../shared/agent-memory";
import type { AgentMemory } from "../../../shared/ipc";
import { memoryWord } from "../memory-words";
import { speechLocale } from "../preferences";

const REACH_WORDS = {
  workspace: "workspace",
  owner: "owner",
  coworker: "coworker",
  party: "only-party",
  chat: "chat",
} as const;

/** A calendar day in the person's own way of writing it. */
export function dayText(day: string): string {
  const at = new Date(day.length === 10 ? `${day}T00:00:00` : day);
  if (Number.isNaN(at.getTime())) return day;
  return new Intl.DateTimeFormat(speechLocale(), {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(at);
}

function periodText(one: Pick<MemoryMore, "validFrom" | "validUntil">): string {
  return [
    one.validFrom && `${memoryWord("from")} ${dayText(one.validFrom)}`,
    one.validUntil && `${memoryWord("until")} ${dayText(one.validUntil)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** What a memory knows about itself, and what the owner can do with it (F10). */
export function MemoryExtras(props: {
  memory: AgentMemory;
  against: string[];
  coworker?: string;
  onAct: (act: MemoryAct) => void;
}) {
  const more = () => props.memory.more ?? {};
  const confirmed = () => !!more().confirmedAt;
  const facts = () =>
    [
      more().off ? memoryWord("isOff") : "",
      more().party ?? "",
      periodText(more()),
      more().reach
        ? `${memoryWord(REACH_WORDS[more().reach ?? "workspace"])}${props.coworker ? `: ${props.coworker}` : ""}`
        : "",
      more().unsure ? memoryWord("unsure") : "",
      more().source ? `${memoryWord("source")}: ${more().source}` : "",
      confirmed() ? memoryWord("confirmed", { day: dayText(more().confirmedAt ?? "") }) : "",
    ].filter(Boolean);
  return (
    <>
      <Show when={facts().length > 0}>
        <p class="memory-updated" dir="auto">
          {facts().join(" · ")}
        </p>
      </Show>
      <Show when={props.against.length > 0}>
        <p class="memory-waiting" dir="auto">
          {memoryWord("disagree", { name: props.against.join(", ") })}
        </p>
      </Show>
      <Show when={more().waiting}>
        {(waiting) => (
          <div class="memory-waiting">
            <p dir="auto">
              {confirmed()
                ? memoryWord("change", {
                    text: [waiting().content, periodText(waiting())].filter(Boolean).join(" · "),
                  })
                : memoryWord("waiting")}
            </p>
            <button
              type="button"
              class="memory-more"
              onClick={() => props.onAct({ do: "confirm" })}
            >
              {memoryWord("yes")}
            </button>{" "}
            <button type="button" class="memory-more" onClick={() => props.onAct({ do: "reject" })}>
              {memoryWord("no")}
            </button>
          </div>
        )}
      </Show>
      <Show when={more().versions?.length}>
        <details class="memory-versions">
          <summary>{memoryWord("earlier")}</summary>
          <ul>
            <For each={more().versions}>
              {(one, index) => (
                <li>
                  <span dir="auto">{one.content}</span>{" "}
                  <span class="memory-updated">{periodText(one) || dayText(one.at)}</span>{" "}
                  <button
                    type="button"
                    class="memory-more"
                    onClick={() => props.onAct({ do: "restore", version: index() })}
                  >
                    {memoryWord("back")}
                  </button>
                </li>
              )}
            </For>
          </ul>
        </details>
      </Show>
    </>
  );
}

/** The extras of the memory being written, folded until they are wanted. */
export function MemoryFields(props: {
  more: MemoryMore;
  bots: Array<{ id: string; name: string }>;
  onChange: (more: MemoryMore) => void;
}) {
  const set = (change: MemoryMore) => props.onChange({ ...props.more, ...change });
  const input = (key: "party" | "source" | "validFrom" | "validUntil", type: string) => (
    <label class="memory-field">
      <span>{memoryWord(key === "validFrom" ? "from" : key === "validUntil" ? "until" : key)}</span>
      <input
        type={type}
        value={props.more[key] ?? ""}
        onChange={(event) => set({ [key]: event.currentTarget.value.trim() || undefined })}
      />
    </label>
  );
  // One chat is chosen by the coworker who is in it; here it can only be kept.
  const reaches = () =>
    MEMORY_REACHES.filter((one) => one !== "chat" || props.more.reach === "chat");
  return (
    <details class="memory-versions" open={Object.keys(props.more).length > 0}>
      <summary>{memoryWord("more")}</summary>
      {input("party", "text")}
      {input("validFrom", "date")}
      {input("validUntil", "date")}
      {input("source", "text")}
      <label class="memory-field">
        <span>{memoryWord("reach")}</span>
        <select
          value={props.more.reach ?? "workspace"}
          onChange={(event) => {
            const reach = event.currentTarget.value as MemoryReach;
            set({
              reach: reach === "workspace" ? undefined : reach,
              reachId: reach === "coworker" ? props.bots[0]?.id : undefined,
            });
          }}
        >
          <For each={reaches()}>
            {(one) => <option value={one}>{memoryWord(REACH_WORDS[one])}</option>}
          </For>
        </select>
      </label>
      <Show when={props.more.reach === "coworker"}>
        <label class="memory-field">
          <span>{memoryWord("coworker")}</span>
          <select
            value={props.more.reachId ?? ""}
            onChange={(event) => set({ reachId: event.currentTarget.value })}
          >
            <For each={props.bots}>{(bot) => <option value={bot.id}>{bot.name}</option>}</For>
          </select>
        </label>
      </Show>
      <label class="memory-check">
        <input
          type="checkbox"
          checked={!!props.more.unsure}
          onChange={(event) => set({ unsure: event.currentTarget.checked || undefined })}
        />
        {memoryWord("unsure")}
      </label>
    </details>
  );
}

export const today = () => localDay(new Date());
