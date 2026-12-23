import { createMemo, createSignal, For, onMount, Show } from "solid-js";
import {
  type AutomaticRule,
  RULE_ACTIONS,
  RULE_THENS,
  type RuleAction,
  type RuleThen,
  type RuleWhen,
} from "../../../shared/automatic-rules";
import type { BotProfile } from "../data";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { language } from "../preferences";
import { type RuleWord, ruleWords } from "./rule-words";
import "./automatic-rules.css";

type WhenKey = RuleAction | "file" | "any" | "done" | "failed" | "approval" | "switched";
const WHENS: WhenKey[] = [
  ...(Object.keys(RULE_ACTIONS) as RuleAction[]),
  "file",
  "any",
  "done",
  "failed",
  "approval",
  "switched",
];

function keyOf(when: RuleWhen): WhenKey {
  if (when.kind === "before") return when.action;
  if (when.kind === "task-ended") return when.result;
  return when.kind === "file-saved"
    ? "file"
    : when.kind === "approval-asked"
      ? "approval"
      : "switched";
}

function whenOf(key: WhenKey, folder: string): RuleWhen {
  if (key === "file") return { kind: "file-saved", folder };
  if (key === "any" || key === "done" || key === "failed") {
    return { kind: "task-ended", result: key };
  }
  if (key === "approval") return { kind: "approval-asked" };
  if (key === "switched") return { kind: "ai-switched" };
  return { kind: "before", action: key };
}

interface Draft {
  id: string;
  name: string;
  botId: string | null;
  when: WhenKey;
  folder: string;
  act: RuleThen["kind"];
  text: string;
  target: string;
  command: string;
  allowed: boolean;
}

/** Automate › Routines: the owner's automatic rules (A11 G4). */
export default function AutomaticRules(props: {
  workspaceId: string;
  bots: BotProfile[];
  routines: ReadonlyArray<{ id: string; name: string }>;
}) {
  const w = (key: RuleWord) => ruleWords(language())(key);
  const [rules, setRules] = createSignal<AutomaticRule[]>([]);
  const [draft, setDraft] = createSignal<Draft | null>(null);
  const [workflows, setWorkflows] = createSignal<Array<{ id: string; name: string }>>([]);
  const [error, setError] = createSignal<string | null>(null);
  const team = () => props.bots.filter((bot) => bot.workspaceId === props.workspaceId);

  onMount(() => {
    void window.sahkarmi.rules
      ?.list(props.workspaceId)
      .then(setRules)
      .catch(() => undefined);
    void Promise.resolve(window.sahkarmi.workflows?.list?.())
      .then((state) => setWorkflows(state?.workflows ?? []))
      .catch(() => undefined);
  });

  const fresh = (over: Partial<Draft> = {}): Draft => ({
    id: crypto.randomUUID(),
    name: "",
    botId: null,
    when: "send",
    folder: "",
    act: "tell",
    text: "",
    target: "",
    command: "",
    allowed: false,
    ...over,
  });
  const ready = createMemo((): Draft[] => [
    fresh({ name: w("readySend"), when: "send", text: w("readySendText") }),
    fresh({ name: w("readyDelete"), when: "delete", act: "ask" }),
    fresh({ name: w("readyPost"), when: "post", act: "block" }),
    fresh({ name: w("readyFile"), when: "file", text: w("readyFileText") }),
    fresh({ name: w("readyFailed"), when: "failed", act: "notify" }),
    fresh({ name: w("readySwitched"), when: "switched", act: "notify" }),
  ]);
  const acts = (when: WhenKey) =>
    RULE_THENS[whenOf(when, "").kind].filter(
      (kind) =>
        (kind !== "routine" || props.routines.length > 0) &&
        (kind !== "workflow" || workflows().length > 0),
    );
  const change = (over: Partial<Draft>) =>
    setDraft((current) => {
      if (!current) return current;
      const next = { ...current, ...over };
      if (!acts(next.when).includes(next.act)) next.act = acts(next.when)[0];
      if (over.command !== undefined && over.command !== current.command) next.allowed = false;
      const targets = next.act === "routine" ? props.routines : workflows();
      if (
        (next.act === "routine" || next.act === "workflow") &&
        !targets.some((item) => item.id === next.target)
      ) {
        next.target = targets[0]?.id ?? "";
      }
      return next;
    });
  const complete = (item: Draft) =>
    Boolean(item.name.trim()) &&
    (item.when !== "file" || Boolean(item.folder)) &&
    (item.act !== "tell" || Boolean(item.text.trim())) &&
    (item.act !== "check" || (Boolean(item.command.trim()) && item.allowed));

  async function keep(rule: AutomaticRule) {
    setError(null);
    try {
      setRules(await window.sahkarmi.rules.save(rule));
      setDraft(null);
    } catch (cause) {
      setError(errorText(cause));
    }
  }
  function save(item: Draft) {
    const command = item.command.trim();
    const act: RuleThen =
      item.act === "tell"
        ? { kind: "tell", text: item.text }
        : item.act === "routine" || item.act === "workflow"
          ? { kind: item.act, id: item.target }
          : item.act === "check"
            ? { kind: "check", command, approved: command }
            : { kind: item.act };
    void keep({
      id: item.id,
      name: item.name.trim(),
      workspaceId: props.workspaceId,
      botId: item.botId,
      when: whenOf(item.when, item.folder),
      act,
      enabled: true,
    });
  }
  function edit(rule: AutomaticRule) {
    const { act, when } = rule;
    setDraft(
      fresh({
        id: rule.id,
        name: rule.name,
        botId: rule.botId,
        when: keyOf(when),
        folder: when.kind === "file-saved" ? when.folder : "",
        act: act.kind,
        text: act.kind === "tell" ? act.text : "",
        target: act.kind === "routine" || act.kind === "workflow" ? act.id : "",
        command: act.kind === "check" ? act.command : "",
        allowed: act.kind === "check" && act.approved === act.command,
      }),
    );
  }
  async function remove(rule: AutomaticRule) {
    try {
      await window.sahkarmi.rules.delete(rule.id);
      setRules((current) => current.filter((item) => item.id !== rule.id));
    } catch (cause) {
      setError(errorText(cause));
    }
  }
  const about = (rule: AutomaticRule) =>
    [
      `${w(keyOf(rule.when))} → ${w(rule.act.kind)}`,
      rule.botId ? team().find((bot) => bot.id === rule.botId)?.name : null,
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <section class="settings-card automatic-rules" aria-labelledby="automatic-rules-title">
      <h2 id="automatic-rules-title">{w("title")}</h2>
      <p class="settings-meta">{w("hint")}</p>
      <ul class="automatic-rules-list">
        <For each={rules()}>
          {(rule) => (
            <li>
              <label>
                <input
                  type="checkbox"
                  checked={rule.enabled}
                  onChange={(event) => {
                    const on = event.currentTarget.checked;
                    // A command that was never allowed is read first.
                    if (on && rule.act.kind === "check" && rule.act.approved === null) {
                      event.currentTarget.checked = false;
                      edit(rule);
                    } else void keep({ ...rule, enabled: on });
                  }}
                />
                <span>
                  <strong>{rule.name}</strong>
                  <small>{about(rule)}</small>
                </span>
              </label>
              <button type="button" class="link-button" onClick={() => edit(rule)}>
                {t("edit")}
              </button>
              <button
                type="button"
                class="link-button"
                aria-label={`${w("remove")}: ${rule.name}`}
                onClick={() => void remove(rule)}
              >
                {w("remove")}
              </button>
            </li>
          )}
        </For>
      </ul>
      <Show when={error()}>
        <p class="center-view-error" role="alert">
          {error()}
        </p>
      </Show>
      <Show
        when={draft()}
        fallback={
          <div class="automatic-rules-ready">
            <button type="button" onClick={() => setDraft(fresh())}>
              + {w("add")}
            </button>
            <For each={ready().filter((item) => !rules().some((rule) => rule.name === item.name))}>
              {(item) => (
                <button type="button" class="chip-button" onClick={() => setDraft(item)}>
                  {item.name}
                </button>
              )}
            </For>
          </div>
        }
      >
        {(item) => (
          <form
            class="automatic-rules-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (complete(item())) save(item());
            }}
          >
            <label class="voice-field">
              <span>{w("name")}</span>
              <input
                value={item().name}
                maxLength={120}
                onInput={(event) => change({ name: event.currentTarget.value })}
              />
            </label>
            <label class="voice-field">
              <span>{w("who")}</span>
              <select
                value={item().botId ?? ""}
                onChange={(event) => change({ botId: event.currentTarget.value || null })}
              >
                <option value="">{w("everyone")}</option>
                <For each={team()}>{(bot) => <option value={bot.id}>{bot.name}</option>}</For>
              </select>
            </label>
            <label class="voice-field">
              <span>{w("when")}</span>
              <select
                value={item().when}
                onChange={(event) => change({ when: event.currentTarget.value as WhenKey })}
              >
                <For each={WHENS}>{(key) => <option value={key}>{w(key)}</option>}</For>
              </select>
            </label>
            <Show when={item().when === "file"}>
              <button
                type="button"
                onClick={async () => {
                  const folder = await window.sahkarmi.routines.pickFolder();
                  if (folder) change({ folder });
                }}
              >
                {item().folder || w("folder")}
              </button>
            </Show>
            <label class="voice-field">
              <span>{w("then")}</span>
              <select
                value={item().act}
                onChange={(event) => change({ act: event.currentTarget.value as Draft["act"] })}
              >
                <For each={acts(item().when)}>
                  {(kind) => (
                    <option value={kind} selected={kind === item().act}>
                      {w(kind)}
                    </option>
                  )}
                </For>
              </select>
            </label>
            <Show when={item().act === "tell"}>
              <label class="voice-field">
                <span>{w("words")}</span>
                <textarea
                  rows="3"
                  maxLength={2000}
                  value={item().text}
                  onInput={(event) => change({ text: event.currentTarget.value })}
                />
              </label>
            </Show>
            <Show when={item().act === "routine" || item().act === "workflow"}>
              <select
                aria-label={w(item().act as RuleWord)}
                value={item().target}
                onChange={(event) => change({ target: event.currentTarget.value })}
              >
                <For each={item().act === "routine" ? props.routines : workflows()}>
                  {(target) => <option value={target.id}>{target.name}</option>}
                </For>
              </select>
            </Show>
            <Show when={item().act === "check"}>
              <label class="voice-field">
                <span>{w("code")}</span>
                <input
                  dir="ltr"
                  class="automatic-rules-code"
                  value={item().command}
                  maxLength={1000}
                  spellcheck={false}
                  onInput={(event) => change({ command: event.currentTarget.value })}
                />
              </label>
              <Show when={item().command.trim()}>
                <label class="automatic-rules-allow">
                  <input
                    type="checkbox"
                    checked={item().allowed}
                    onChange={(event) => change({ allowed: event.currentTarget.checked })}
                  />
                  <span>{w("allow")}</span>
                </label>
              </Show>
            </Show>
            <div class="settings-buttons">
              <button type="submit" class="button-primary" disabled={!complete(item())}>
                {w("save")}
              </button>
              <button type="button" onClick={() => setDraft(null)}>
                {w("cancel")}
              </button>
            </div>
          </form>
        )}
      </Show>
    </section>
  );
}
