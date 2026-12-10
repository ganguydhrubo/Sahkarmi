import { createSignal, For, onMount, Show } from "solid-js";
import type {
  OwnAiConnection,
  OwnAiFound,
  OwnAiKeyCheck,
  OwnAiKind,
  SaveOwnAiConnection,
} from "../../../shared/ipc";
import { OWN_AI_PRESETS, ownAiPreset } from "../../../shared/own-ai-presets";
import { type MessageKey, t } from "../i18n";

const KIND_LABEL: Record<OwnAiKind, MessageKey> = {
  ollama: "ownAiKindOllama",
  lmstudio: "ownAiKindLmStudio",
  "openai-compatible": "ownAiKindOther",
};

const DEFAULT_URL: Record<OwnAiKind, string> = {
  ollama: "http://127.0.0.1:11434/v1",
  lmstudio: "http://127.0.0.1:1234/v1",
  "openai-compatible": "https://",
};

const KEY_RESULT: Record<OwnAiKeyCheck["result"], MessageKey> = {
  works: "ownAiKeyWorks",
  "key-ok": "ownAiKeyOk",
  "pick-model": "ownAiKeyPickModel",
  "wrong-key": "ownAiKeyWrong",
  "no-credit": "ownAiKeyNoCredit",
  region: "ownAiKeyRegion",
  "wrong-model": "ownAiKeyModel",
  busy: "ownAiKeyBusy",
  network: "ownAiKeyNetwork",
  other: "ownAiKeyOther",
};

/** "Test key" in plain words; the key itself is never part of it. */
export function keyCheckText(check: OwnAiKeyCheck): string {
  return t(KEY_RESULT[check.result], {
    count: String(check.models.length),
    status: String(check.status ?? ""),
  });
}

function message(cause: unknown): string {
  return String(cause instanceof Error ? cause.message : cause).replace(
    /^Error invoking remote method '[^']+': (Error: )?/,
    "",
  );
}

interface Draft extends SaveOwnAiConnection {
  modelsText: string;
}

function draftFor(kind: OwnAiKind, found?: OwnAiFound): Draft {
  return {
    kind,
    baseUrl: found?.baseUrl ?? DEFAULT_URL[kind],
    name: "",
    key: "",
    modelsText: (found?.models ?? []).join("\n"),
  };
}

/** Settings > Your own AI: local models and OpenAI-compatible services with the owner's key. */
export function OwnAiSettings() {
  const api = () => window.sahkarmi.ownAi;
  const [list, setList] = createSignal<OwnAiConnection[]>([]);
  const [found, setFound] = createSignal<OwnAiFound[] | null>(null);
  const [draft, setDraft] = createSignal<Draft | null>(null);
  const [editingId, setEditingId] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [detecting, setDetecting] = createSignal(false);
  const [finding, setFinding] = createSignal(false);
  const [testing, setTesting] = createSignal(false);
  const [note, setNote] = createSignal<string | null>(null);
  const [error, setError] = createSignal<string | null>(null);

  onMount(() => {
    void api()
      ?.list()
      .then(setList)
      .catch((cause) => setError(message(cause)));
  });

  async function detect() {
    const ownAi = api();
    if (!ownAi) return;
    setDetecting(true);
    setError(null);
    try {
      setFound(await ownAi.detect());
    } catch (cause) {
      setError(message(cause));
    } finally {
      setDetecting(false);
    }
  }

  function startNew(kind: OwnAiKind = "ollama", from?: OwnAiFound) {
    setEditingId(null);
    setNote(null);
    setDraft(draftFor(kind, from));
  }

  function startEdit(connection: OwnAiConnection) {
    setEditingId(connection.id);
    setNote(null);
    setDraft({
      id: connection.id,
      kind: connection.kind,
      baseUrl: connection.baseUrl,
      name: connection.name,
      key: "",
      modelsText: connection.models.join("\n"),
      preset: connection.preset,
    });
  }

  /** Picking a company fills its address; its name stays unless the owner typed their own. */
  function choosePreset(id: string) {
    const current = draft();
    if (!current) return;
    const before = ownAiPreset(current.preset);
    const next = ownAiPreset(id);
    patch({
      preset: next?.id,
      baseUrl: next?.baseUrl ?? (before ? DEFAULT_URL["openai-compatible"] : current.baseUrl),
      name: !current.name || current.name === before?.label ? (next?.label ?? "") : current.name,
    });
  }

  async function testKey() {
    const ownAi = api();
    const current = draft();
    if (!ownAi || !current) return;
    setTesting(true);
    setError(null);
    setNote(null);
    try {
      const check = await ownAi.testKey({
        kind: current.kind,
        baseUrl: current.baseUrl,
        preset: current.preset,
        key: current.key || undefined,
        id: editingId() ?? undefined,
        model: current.modelsText.split(/[\n,]/)[0]?.trim() || undefined,
      });
      if (check.models.length > 0 && !current.modelsText.trim()) {
        patch({ modelsText: check.models.join("\n") });
      }
      if (check.result === "works" || check.result === "key-ok") setNote(keyCheckText(check));
      else setError(keyCheckText(check));
    } catch (cause) {
      setError(message(cause));
    } finally {
      setTesting(false);
    }
  }

  const patch = (change: Partial<Draft>) =>
    setDraft((current) => (current ? { ...current, ...change } : current));

  async function findModels() {
    const ownAi = api();
    const current = draft();
    if (!ownAi || !current) return;
    setFinding(true);
    setError(null);
    setNote(null);
    try {
      const models = await ownAi.findModels({
        kind: current.kind,
        baseUrl: current.baseUrl,
        key: current.key || undefined,
        id: editingId() ?? undefined,
        preset: current.preset,
      });
      patch({ modelsText: models.join("\n") });
      setNote(t("ownAiModelsFound", { count: String(models.length) }));
    } catch (cause) {
      setError(message(cause));
    } finally {
      setFinding(false);
    }
  }

  async function save() {
    const ownAi = api();
    const current = draft();
    if (!ownAi || !current) return;
    setBusy(true);
    setError(null);
    try {
      const { modelsText, ...rest } = current;
      setList(
        await ownAi.save({
          ...rest,
          models: modelsText.split(/[\n,]/).map((model) => model.trim()),
        }),
      );
      setDraft(null);
      setEditingId(null);
      setNote(t("ownAiHowTo"));
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  async function remove(connection: OwnAiConnection) {
    const ownAi = api();
    if (!ownAi || !window.confirm(t("ownAiDeleteConfirm"))) return;
    try {
      setList(await ownAi.remove(connection.id));
    } catch (cause) {
      setError(message(cause));
    }
  }

  const isLocalKind = () => draft()?.kind !== "openai-compatible";
  const draftPreset = () => ownAiPreset(draft()?.preset);

  return (
    <Show when={api()}>
      <div class="own-ai-settings">
        <p>{t("ownAiIntro")}</p>
        <p class="settings-meta">{t("ownAiHowTo")}</p>

        <Show when={list().length > 0} fallback={<p class="settings-meta">{t("ownAiEmpty")}</p>}>
          <ul class="vault-list">
            <For each={list()}>
              {(connection) => (
                <li class="vault-item">
                  <span class="vault-item-text">
                    <strong>{connection.name}</strong>
                    <small>
                      {ownAiPreset(connection.preset)?.label ?? t(KIND_LABEL[connection.kind])} ·{" "}
                      {connection.baseUrl}
                    </small>
                    <small>
                      {t("ownAiModelCount", { count: String(connection.models.length) })}
                      {connection.hasKey ? ` · ${t("ownAiKeySaved")}` : ""} ·{" "}
                      <code>{connection.providerId}</code>
                    </small>
                  </span>
                  <button type="button" disabled={busy()} onClick={() => startEdit(connection)}>
                    {t("ownAiEdit")}
                  </button>
                  <button type="button" disabled={busy()} onClick={() => void remove(connection)}>
                    {t("ownAiDelete")}
                  </button>
                </li>
              )}
            </For>
          </ul>
        </Show>

        <Show
          when={draft()}
          fallback={
            <>
              <div class="settings-buttons">
                <button type="button" class="button-primary" onClick={() => startNew()}>
                  {t("ownAiAdd")}
                </button>
                <button type="button" disabled={detecting()} onClick={() => void detect()}>
                  {detecting() ? t("ownAiDetecting") : t("ownAiDetect")}
                </button>
              </div>
              <Show when={found()}>
                {(results) => (
                  <Show
                    when={results().length > 0}
                    fallback={<p class="settings-meta">{t("ownAiFoundNone")}</p>}
                  >
                    <ul class="vault-list">
                      <For each={results()}>
                        {(result) => (
                          <li class="vault-item">
                            <span class="vault-item-text">
                              <strong>
                                {t("ownAiFound", {
                                  name: t(KIND_LABEL[result.kind]),
                                  count: String(result.models.length),
                                })}
                              </strong>
                              <small>{result.models.slice(0, 6).join(", ")}</small>
                            </span>
                            <button type="button" onClick={() => startNew(result.kind, result)}>
                              {t("ownAiAddFound")}
                            </button>
                          </li>
                        )}
                      </For>
                    </ul>
                  </Show>
                )}
              </Show>
            </>
          }
        >
          {(current) => (
            <form
              class="vault-form"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <h3>{editingId() ? t("ownAiEditTitle") : t("ownAiAdd")}</h3>
              <fieldset class="segmented segmented-wrap own-ai-kinds">
                <legend class="sr-only">{t("ownAiKind")}</legend>
                <For each={["ollama", "lmstudio", "openai-compatible"] as OwnAiKind[]}>
                  {(kind) => (
                    <button
                      type="button"
                      aria-pressed={current().kind === kind}
                      classList={{ "segmented-active": current().kind === kind }}
                      onClick={() =>
                        patch({
                          kind,
                          preset: undefined,
                          baseUrl:
                            current().preset ||
                            current().baseUrl === DEFAULT_URL[current().kind] ||
                            !current().baseUrl
                              ? DEFAULT_URL[kind]
                              : current().baseUrl,
                        })
                      }
                    >
                      {t(KIND_LABEL[kind])}
                    </button>
                  )}
                </For>
              </fieldset>
              <Show when={current().kind === "openai-compatible"}>
                <label>
                  {t("ownAiCompany")}
                  <select
                    value={current().preset ?? ""}
                    onChange={(event) => choosePreset(event.currentTarget.value)}
                  >
                    <For each={OWN_AI_PRESETS}>
                      {(preset) => <option value={preset.id}>{preset.label}</option>}
                    </For>
                    <option value="">{t("ownAiCompanyOther")}</option>
                  </select>
                </label>
              </Show>
              <label>
                {t("ownAiName")}
                <input
                  value={current().name ?? ""}
                  onInput={(event) => patch({ name: event.currentTarget.value })}
                />
              </label>
              <Show
                when={draftPreset()}
                fallback={
                  <label>
                    {t("ownAiAddress")}
                    <input
                      value={current().baseUrl}
                      spellcheck={false}
                      autocomplete="off"
                      onInput={(event) => patch({ baseUrl: event.currentTarget.value })}
                    />
                  </label>
                }
              >
                {(preset) => (
                  <p class="settings-meta">
                    {t("ownAiKeyWhere")} <code>{preset().docs}</code>
                  </p>
                )}
              </Show>
              <label>
                {t("ownAiKey")}
                <input
                  type="password"
                  value={current().key ?? ""}
                  autocomplete="off"
                  placeholder={
                    editingId() ? t("ownAiKeyKeep") : isLocalKind() ? t("ownAiKeyLocal") : "sk-…"
                  }
                  onInput={(event) => patch({ key: event.currentTarget.value })}
                />
              </label>
              <Show when={editingId() && list().find((item) => item.id === editingId())?.hasKey}>
                <label class="own-ai-check">
                  <input
                    type="checkbox"
                    checked={current().clearKey === true}
                    onChange={(event) => patch({ clearKey: event.currentTarget.checked })}
                  />
                  {t("ownAiKeyClear")}
                </label>
              </Show>
              <label>
                {t("ownAiModels")}
                <textarea
                  rows={4}
                  value={current().modelsText}
                  spellcheck={false}
                  placeholder="llama3.2"
                  onInput={(event) => patch({ modelsText: event.currentTarget.value })}
                />
              </label>
              <div class="settings-buttons">
                <button type="button" disabled={finding()} onClick={() => void findModels()}>
                  {finding() ? t("ownAiFindingModels") : t("ownAiFindModels")}
                </button>
                <Show when={!isLocalKind()}>
                  <button type="button" disabled={testing()} onClick={() => void testKey()}>
                    {testing() ? t("ownAiTestingKey") : t("ownAiTestKey")}
                  </button>
                </Show>
                <button type="submit" class="button-primary" disabled={busy()}>
                  {t("ownAiSave")}
                </button>
                <button
                  type="button"
                  disabled={busy()}
                  onClick={() => {
                    setDraft(null);
                    setEditingId(null);
                  }}
                >
                  {t("ownAiCancel")}
                </button>
              </div>
            </form>
          )}
        </Show>

        <Show when={note()}>
          <p class="settings-meta" role="status">
            {note()}
          </p>
        </Show>
        <Show when={error()}>
          <p class="center-view-error" role="alert">
            {error()}
          </p>
        </Show>
        <p class="settings-meta">{t("ownAiPrivacy")}</p>
      </div>
    </Show>
  );
}
