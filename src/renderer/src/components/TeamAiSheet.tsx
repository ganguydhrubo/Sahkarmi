import { createMemo, createSignal, For, onMount, Show } from "solid-js";
import {
  type AgentModelId,
  type AgentModelOption,
  type AgentStatus,
  providerForModel,
  type ResourceOverviewItem,
} from "../../../shared/ipc";
import { accessAllows } from "../../../shared/resource-access";
import {
  type AiRecord,
  bestFit,
  isOwnAi,
  spreadAis,
  type TeamAiFacts,
  type TeamAiRow,
  togetherCount,
} from "../../../shared/team-ai";
import type { BotProfile } from "../data";
import { errorText } from "../failure-note";
import { t } from "../i18n";
import { language } from "../preferences";
import { AgentAvatar } from "./AgentAvatar";
import { ProviderModelPicker } from "./ProviderModelPicker";
import { TEAM_AI_WORDS } from "./team-ai-words";
import { Dialog } from "./ui/Dialog";
import WorkNeeds from "./WorkNeeds";
import "./team-ai.css";

/**
 * "AIs for this team" (A12 point 3): one row for each coworker with its AI, three one-tap ways to
 * fill them, one Save. Nothing changes before Save. The second tab shows what each may use and
 * what its role still lacks.
 */
export default function TeamAiSheet(props: {
  workspaceId: string;
  workspaceName: string;
  bots: BotProfile[];
  leadBotId: string | null;
  modelOptions: AgentModelOption[];
  agentStatus: AgentStatus;
  /** Coworkers doing a task right now. */
  working: ReadonlySet<string>;
  /** Just made together: their rows are filled in with the best fit at once. */
  fresh?: readonly string[];
  onSave: (botId: string, model: AgentModelId) => Promise<void>;
  onClose: () => void;
  returnFocus?: () => HTMLElement | null | undefined;
}) {
  const words = () => TEAM_AI_WORDS[language()] ?? TEAM_AI_WORDS.en;
  const members = () => props.bots.filter((bot) => bot.workspaceId === props.workspaceId);
  const [facts, setFacts] = createSignal<
    (TeamAiFacts & { records: Record<string, AiRecord> }) | null
  >(null);
  const [resources, setResources] = createSignal<ResourceOverviewItem[]>([]);
  const [draft, setDraft] = createSignal<Record<string, AgentModelId>>({});
  const [tab, setTab] = createSignal<"ais" | "apps">("ais");
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  const now = (bot: BotProfile) => (bot.pendingRuntime?.model ?? bot.model) as AgentModelId;
  const chosen = (bot: BotProfile) => draft()[bot.id] ?? now(bot);
  const rows = (): TeamAiRow[] =>
    members().map((bot) => ({
      botId: bot.id,
      about: `${bot.role} ${bot.description ?? ""}`,
      lead: bot.id === props.leadBotId,
      model: now(bot),
      record: facts()?.records[bot.id],
    }));
  const changed = createMemo(() => members().filter((bot) => chosen(bot) !== now(bot)));

  onMount(() => {
    void window.sahkarmi.agent
      .teamAis?.(props.workspaceId)
      .then((found) => {
        setFacts(found);
        const fresh = rows().filter((row) => props.fresh?.includes(row.botId));
        if (fresh.length > 0 && Object.keys(draft()).length === 0) setDraft(bestFit(fresh, found));
      })
      .catch(() => undefined);
    void window.sahkarmi.assignments
      ?.overview?.()
      .then(setResources)
      .catch(() => undefined);
  });

  const setAll = (model: AgentModelId) =>
    setDraft(
      Object.fromEntries(
        members().map((bot) => [bot.id, isOwnAi(now(bot)) && !isOwnAi(model) ? now(bot) : model]),
      ),
    );
  const together = () => {
    const known = facts();
    if (!known || members().length < 2) return null;
    const n = togetherCount(members().map(chosen), known, providerForModel);
    return words().together.replace("{n}", String(n)).replace("{m}", String(members().length));
  };
  const uses = (bot: BotProfile) =>
    resources().filter(
      (item) =>
        item.available &&
        accessAllows(item.access, {
          botId: bot.id,
          workspaceId: bot.workspaceId,
          provider: providerForModel(chosen(bot)),
          isCeo: bot.id === props.leadBotId,
        }),
    );

  async function save() {
    setSaving(true);
    setError(null);
    try {
      for (const bot of changed()) await props.onSave(bot.id, chosen(bot));
      props.onClose();
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setSaving(false);
    }
  }

  const picker = (value: AgentModelId, label: string, onChange: (model: AgentModelId) => void) => (
    <ProviderModelPicker
      variant="field"
      ariaLabel={label}
      value={value}
      modelOptions={props.modelOptions}
      agentStatus={props.agentStatus}
      disabled={saving()}
      onChange={onChange}
    />
  );

  return (
    <Dialog
      title={words().title}
      subtitle={props.workspaceName}
      size="lg"
      onClose={props.onClose}
      returnFocus={props.returnFocus}
      foot={
        <>
          <button type="button" class="dlg-btn" onClick={props.onClose}>
            {t("cancel")}
          </button>
          <button
            type="button"
            class="dlg-main"
            disabled={saving() || changed().length === 0}
            onClick={() => void save()}
          >
            {t("save")}
          </button>
        </>
      }
    >
      <div class="team-ai-tabs" role="tablist">
        <For each={["ais", "apps"] as const}>
          {(id) => (
            <button
              type="button"
              role="tab"
              class="chip-button"
              aria-selected={tab() === id}
              onClick={() => setTab(id)}
            >
              {words()[id]}
            </button>
          )}
        </For>
      </div>
      <Show when={error()}>
        {(line) => (
          <p class="center-view-error" role="alert">
            {line()}
          </p>
        )}
      </Show>
      <Show
        when={tab() === "ais"}
        fallback={
          <ul class="team-ai-rows">
            <For each={members()}>
              {(bot) => (
                <li class="team-ai-row team-ai-row-apps">
                  <AgentAvatar bot={bot} />
                  <div class="team-ai-who">
                    <strong>{bot.name}</strong>
                    <small>
                      <Show when={uses(bot).length > 0} fallback={words().nothing}>
                        {words().uses}{" "}
                        {uses(bot)
                          .slice(0, 8)
                          .map((item) => item.name)
                          .join(", ")}
                        <Show when={uses(bot).length > 8}> +{uses(bot).length - 8}</Show>
                      </Show>
                    </small>
                    <WorkNeeds
                      steps={[
                        {
                          id: bot.id,
                          text: `${bot.role}. ${bot.description ?? ""}`,
                          botId: bot.id,
                        },
                      ]}
                    />
                  </div>
                </li>
              )}
            </For>
          </ul>
        }
      >
        <div class="team-ai-fill">
          <button
            type="button"
            class="chip-button"
            disabled={!facts() || saving()}
            onClick={() => setDraft(bestFit(rows(), facts() as TeamAiFacts))}
          >
            {words().best}
          </button>
          <button
            type="button"
            class="chip-button"
            disabled={!facts() || saving()}
            onClick={() => setDraft(spreadAis(rows(), facts() as TeamAiFacts))}
          >
            {words().spread}
          </button>
          <span>{words().setAll}</span>
          {picker(members()[0] ? chosen(members()[0]) : "opencode-free", words().setAll, setAll)}
        </div>
        <Show when={together()}>
          {(line) => (
            <p class="settings-meta" role="status">
              {line()}
            </p>
          )}
        </Show>
        <ul class="team-ai-rows">
          <For each={members()}>
            {(bot) => (
              <li class="team-ai-row">
                <AgentAvatar bot={bot} />
                <div class="team-ai-who">
                  <strong>{bot.name}</strong>
                  <small>
                    {props.working.has(bot.id) && chosen(bot) !== now(bot)
                      ? words().busy
                      : bot.role}
                  </small>
                </div>
                {picker(chosen(bot), `${bot.name}: AI`, (model) =>
                  setDraft((current) => ({ ...current, [bot.id]: model })),
                )}
                <Show when={chosen(bot) !== now(bot)}>
                  <button
                    type="button"
                    class="link-button"
                    aria-label={`${t("undo")}: ${bot.name}`}
                    onClick={() => setDraft((current) => ({ ...current, [bot.id]: now(bot) }))}
                  >
                    {t("undo")}
                  </button>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </Dialog>
  );
}
