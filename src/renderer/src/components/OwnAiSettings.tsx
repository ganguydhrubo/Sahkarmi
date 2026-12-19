import { createSignal, For, lazy, onCleanup, onMount, Show, Suspense } from "solid-js";
import type {
  OwnAiConnection,
  OwnAiFound,
  OwnAiKeyCheck,
  OwnAiKind,
  SaveOwnAiConnection,
} from "../../../shared/ipc";
import {
  bestModel,
  OWN_AI_PRESETS,
  ownAiPreset,
  presetsForKey,
} from "../../../shared/own-ai-presets";
import { type MessageKey, t, tCount } from "../i18n";

/** Meta Muse route 3: the Muse Glimmer card (loads with Your own AI's list only). */
const MuseGlimmerCard = lazy(() => import("./MuseGlimmerCard"));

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
  "small-plan": "ownAiKeySmallPlan",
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
  const text = t(KEY_RESULT[check.result], {
    count: String(check.models.length),
    status: String(check.status ?? ""),
    limit: String(check.tokensPerMinute ?? ""),
  });
  // The company's error number helps when asking for help; "other" already names it.
  const refused = check.status !== null && check.status >= 400 && check.result !== "other";
  return refused ? `${text} (${check.status})` : text;
}

function message(cause: unknown): string {
  return String(cause instanceof Error ? cause.message : cause).replace(
    /^Error invoking remote method '[^']+': (Error: )?/,
    "",
  );
}

interface Draft extends SaveOwnAiConnection {
  /** The models the coworkers may use (shown as tags). */
  models: string[];
  /** What "Find models" or "Test key" found, offered in the drop-down. */
  offered: string[];
  /** The owner chose to type a name the list does not have. */
  typing: boolean;
  typed: string;
}

function draftFor(kind: OwnAiKind, found?: OwnAiFound): Draft {
  return {
    kind,
    baseUrl: found?.baseUrl ?? DEFAULT_URL[kind],
    name: "",
    key: "",
    models: found?.models ?? [],
    offered: found?.models ?? [],
    typing: false,
    typed: "",
  };
}

/** The value of the drop-down entry that opens the "type a name" box. */
const TYPE_OWN = "__sahkarmi_type_own__";

/** Settings > Your own AI: local models and OpenAI-compatible services with the owner's key. */
export function OwnAiSettings() {
  const [quickKey, setQuickKey] = createSignal("");
  const [quickBusy, setQuickBusy] = createSignal(false);
  const [quickNote, setQuickNote] = createSignal<string | null>(null);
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
    if (!from) findSoon();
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
      models: [...connection.models],
      offered: [...connection.models],
      typing: false,
      typed: "",
      preset: connection.preset,
    });
  }

  /** Picking a company fills its address; its name stays unless the owner typed their own. */
  function choosePreset(id: string) {
    const current = draft();
    if (!current) return;
    const before = ownAiPreset(current.preset);
    const next = ownAiPreset(id);
    // Another company's models never carry over.
    lookup += 1;
    setFinding(false);
    setNote(null);
    setError(null);
    patch({
      preset: next?.id,
      baseUrl: next?.baseUrl ?? (before ? DEFAULT_URL["openai-compatible"] : current.baseUrl),
      name: !current.name || current.name === before?.label ? (next?.label ?? "") : current.name,
      models: [],
      offered: [],
      typing: false,
      typed: "",
    });
    findSoon();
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
        model: current.models[0],
      });
      if (check.models.length > 0) offer(check.models);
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

  /** Fills the drop-down; a single model is chosen at once, from a longer list the owner picks. */
  function offer(models: string[]) {
    const current = draft();
    if (!current) return;
    patch({
      offered: models,
      models: current.models.length > 0 || models.length !== 1 ? current.models : models,
    });
  }

  function addModel(name: string) {
    const current = draft();
    const model = name.trim();
    if (!current || !model) return;
    patch({
      models: current.models.includes(model) ? current.models : [...current.models, model],
      typed: "",
      typing: false,
    });
  }

  function removeModel(name: string) {
    const current = draft();
    if (current) patch({ models: current.models.filter((model) => model !== name) });
  }

  /**
   * A pasted key: when its shape belongs to one company, that company is chosen for the owner;
   * when several use the same shape, they are offered as buttons. Then the models are looked up.
   */
  function keyTyped(value: string) {
    patch({ key: value });
    const current = draft();
    if (!current || current.kind !== "openai-compatible") return findSoon();
    const matches = presetsForKey(value);
    const only = matches.length === 1 ? matches[0] : undefined;
    if (only && only.id !== current.preset) return choosePreset(only.id);
    findSoon();
  }

  /** Only the newest look-up may fill the list (the owner may switch company meanwhile). */
  let lookup = 0;
  let autoTimer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(autoTimer));

  /**
   * Finds the models without a button press: for a model on this PC, a company whose list is
   * public, or once a key is pasted. Quiet when it is only guessing (no key typed yet).
   */
  function findSoon() {
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => {
      const current = draft();
      if (!current) return;
      const preset = ownAiPreset(current.preset);
      const local = current.kind !== "openai-compatible";
      const key = (current.key ?? "").trim();
      const savedKey = Boolean(list().find((item) => item.id === editingId())?.hasKey);
      if (local) void findModels(true);
      else if (preset && !preset.noModelList && (key.length >= 8 || savedKey || preset.keyPath))
        void findModels(!key);
    }, 600);
  }

  async function findModels(quiet = false) {
    const ownAi = api();
    const current = draft();
    if (!ownAi || !current) return;
    const mine = ++lookup;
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
      if (mine !== lookup) return;
      offer(models);
      setNote(t("ownAiModelsFound", { count: String(models.length) }));
    } catch (cause) {
      if (mine === lookup && !quiet) setError(message(cause));
    } finally {
      if (mine === lookup) setFinding(false);
    }
  }

  /**
   * One tap: a pasted key whose shape names one company is looked up, its best chat model is
   * picked, the key is tried on that model and the connection is saved, with no other press.
   * A key of unknown shape opens the usual form with the key already in it.
   */
  async function quickConnect() {
    const ownAi = api();
    const key = quickKey().trim();
    if (!ownAi || key.length < 8) return;
    const matches = presetsForKey(key);
    const preset = matches.length === 1 ? matches[0] : undefined;
    if (!preset) {
      startNew("openai-compatible");
      patch({ key });
      keyTyped(key);
      setQuickNote(t("ownAiQuickUnknown"));
      return;
    }
    setQuickBusy(true);
    setError(null);
    setQuickNote(t("ownAiQuickWorking"));
    try {
      const models = await ownAi.findModels({
        kind: "openai-compatible",
        baseUrl: preset.baseUrl,
        key,
        preset: preset.id,
      });
      const model = bestModel(models, preset.id);
      if (!model) throw new Error(t("ownAiQuickNoModel"));
      const check = await ownAi.testKey({
        kind: "openai-compatible",
        baseUrl: preset.baseUrl,
        preset: preset.id,
        key,
        model,
      });
      if (!["works", "key-ok", "small-plan", "pick-model"].includes(check.result)) {
        setQuickNote(null);
        setError(keyCheckText(check));
        return;
      }
      setList(
        await ownAi.save({
          kind: "openai-compatible",
          name: preset.label,
          baseUrl: preset.baseUrl,
          preset: preset.id,
          key,
          models: [model],
        }),
      );
      setQuickKey("");
      const plan = check.result === "small-plan" ? ` ${keyCheckText(check)}` : "";
      setQuickNote(`${t("ownAiQuickDone", { name: preset.label, model })}${plan}`);
    } catch (cause) {
      setQuickNote(null);
      setError(message(cause));
    } finally {
      setQuickBusy(false);
    }
  }

  async function save() {
    const ownAi = api();
    const current = draft();
    if (!ownAi || !current) return;
    setBusy(true);
    setError(null);
    try {
      const { offered: _offered, typing: _typing, typed, ...rest } = current;
      // A name still in the box counts, so it is not lost when Save is pressed first.
      const models = typed.trim() ? [...rest.models, typed.trim()] : rest.models;
      setList(await ownAi.save({ ...rest, models }));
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
  /** Companies the pasted key's own shape points to (nothing is sent anywhere to find out). */
  const guess = () => {
    const current = draft();
    return current && current.kind === "openai-compatible" ? presetsForKey(current.key ?? "") : [];
  };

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
                      {tCount("ownAiModelCount", connection.models.length)}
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
              <form
                class="own-ai-quick"
                onSubmit={(event) => {
                  event.preventDefault();
                  void quickConnect();
                }}
              >
                <strong>{t("ownAiQuickTitle")}</strong>
                <p class="settings-meta">{t("ownAiQuickWhy")}</p>
                <div class="own-ai-quick-row">
                  <input
                    type="password"
                    autocomplete="off"
                    spellcheck={false}
                    value={quickKey()}
                    placeholder={t("ownAiQuickPlaceholder")}
                    aria-label={t("ownAiQuickPlaceholder")}
                    onInput={(event) => setQuickKey(event.currentTarget.value)}
                  />
                  <button
                    type="submit"
                    class="button-primary"
                    disabled={quickBusy() || quickKey().trim().length < 8}
                  >
                    {quickBusy() ? t("ownAiQuickWorking") : t("ownAiQuickConnect")}
                  </button>
                </div>
                <Show when={quickNote()}>
                  <p class="settings-meta" role="status">
                    {quickNote()}
                  </p>
                </Show>
              </form>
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
              <Suspense>
                <MuseGlimmerCard />
              </Suspense>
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
                      onClick={() => {
                        lookup += 1;
                        patch({
                          kind,
                          preset: undefined,
                          baseUrl:
                            current().preset ||
                            current().baseUrl === DEFAULT_URL[current().kind] ||
                            !current().baseUrl
                              ? DEFAULT_URL[kind]
                              : current().baseUrl,
                          models: [],
                          offered: [],
                        });
                        findSoon();
                      }}
                    >
                      {t(KIND_LABEL[kind])}
                    </button>
                  )}
                </For>
              </fieldset>
              <label>
                {t("ownAiKey")}
                <input
                  type="password"
                  value={current().key ?? ""}
                  autocomplete="off"
                  placeholder={
                    editingId()
                      ? t("ownAiKeyKeep")
                      : isLocalKind()
                        ? t("ownAiKeyLocal")
                        : t("ownAiKeyPaste")
                  }
                  onInput={(event) => keyTyped(event.currentTarget.value)}
                />
              </label>
              <Show when={guess().length > 1}>
                <fieldset class="own-ai-guess" aria-label={t("ownAiKeyCouldBe")}>
                  <span>{t("ownAiKeyCouldBe")}</span>
                  <For each={guess()}>
                    {(preset) => (
                      <button
                        type="button"
                        aria-pressed={current().preset === preset.id}
                        onClick={() => choosePreset(preset.id)}
                      >
                        {preset.label}
                      </button>
                    )}
                  </For>
                </fieldset>
              </Show>
              <Show when={guess().length === 1 && guess()[0]?.id === current().preset}>
                <p class="settings-meta" role="status">
                  {t("ownAiKeyDetected", { name: draftPreset()?.label ?? "" })}
                </p>
              </Show>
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
              <fieldset class="own-ai-models">
                <legend>{t("ownAiModelList")}</legend>
                <Show when={current().models.length > 0}>
                  <ul class="own-ai-model-tags">
                    <For each={current().models}>
                      {(model) => (
                        <li>
                          <code>{model}</code>
                          <button
                            type="button"
                            aria-label={t("ownAiModelRemove", { name: model })}
                            onClick={() => removeModel(model)}
                          >
                            ×
                          </button>
                        </li>
                      )}
                    </For>
                  </ul>
                </Show>
                <Show when={current().offered.length > 0 && !current().typing}>
                  <select
                    aria-label={t("ownAiModelPick")}
                    value=""
                    onChange={(event) => {
                      const value = event.currentTarget.value;
                      event.currentTarget.value = "";
                      if (value === TYPE_OWN) patch({ typing: true });
                      else addModel(value);
                    }}
                  >
                    <option value="">{t("ownAiModelPick")}</option>
                    <For
                      each={current().offered.filter((model) => !current().models.includes(model))}
                    >
                      {(model) => <option value={model}>{model}</option>}
                    </For>
                    <option value={TYPE_OWN}>{t("ownAiModelType")}</option>
                  </select>
                </Show>
                <Show when={current().offered.length === 0 || current().typing}>
                  <div class="own-ai-model-typed">
                    <input
                      aria-label={t("ownAiModelType")}
                      value={current().typed}
                      spellcheck={false}
                      autocomplete="off"
                      placeholder={draftPreset()?.noModelList ? "" : "llama3.2"}
                      onInput={(event) => patch({ typed: event.currentTarget.value })}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter") return;
                        event.preventDefault();
                        addModel(current().typed);
                      }}
                    />
                    <button type="button" onClick={() => addModel(current().typed)}>
                      {t("ownAiModelAdd")}
                    </button>
                  </div>
                </Show>
              </fieldset>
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
