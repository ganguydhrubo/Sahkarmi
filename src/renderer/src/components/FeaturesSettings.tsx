import { createSignal, For, Show } from "solid-js";
import {
  FEATURE_CATEGORIES,
  type FeatureAvailability,
  type FeatureCategory,
  type FeatureManifestPreview,
} from "../../../shared/ipc";
import { errorText } from "../failure-note";
import { applyFeatures, features } from "../features";
import { type MessageKey, t } from "../i18n";
import { showToast } from "../toast";
import { appNote } from "./app-note-words";
import { BudgetSettingsPanel } from "./BudgetSettingsPanel";
import { EngineSettingsPanel } from "./EngineSettingsPanel";
import { type FeatureText, featureWords } from "./feature-words";

const CATEGORY_KEYS: Record<FeatureCategory, MessageKey> = {
  core: "featCore",
  providers: "featProviders",
  workspace: "featWorkspace",
  business: "featBusiness",
  labs: "featLabs",
};
const AVAILABILITY_KEYS: Record<FeatureAvailability, MessageKey> = {
  available: "availAvailable",
  "needs-setup": "availSetup",
  unavailable: "availUnavailable",
  "coming-later": "availLater",
};

type FeaturesPart = "features" | "engine" | "budgets" | "catalogue";

const PARTS: { id: FeaturesPart; label: MessageKey }[] = [
  { id: "features", label: "setFeatures" },
  { id: "engine", label: "fsTabEngine" },
  { id: "budgets", label: "fsTabBudgets" },
  { id: "catalogue", label: "fsTabCatalogue" },
];

export function FeaturesSettings() {
  /** The design's four parts (features.png), one at a time. */
  const [part, setPart] = createSignal<FeaturesPart>("features");
  const [query, setQuery] = createSignal("");
  const matches = (feature: FeatureText) => {
    const words = query().trim().toLocaleLowerCase();
    const shown = featureWords(feature);
    return (
      !words ||
      `${feature.name} ${feature.description} ${shown.name} ${shown.description}`
        .toLocaleLowerCase()
        .includes(words)
    );
  };
  const [manifest, setManifest] = createSignal("");
  const [preview, setPreview] = createSignal<FeatureManifestPreview | null>(null);
  const [error, setError] = createSignal<string | null>(null);

  async function run(action: () => Promise<void>) {
    try {
      await action();
      setError(null);
    } catch (cause) {
      setError(errorText(cause));
    }
  }

  async function chooseFile(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    if (file.size > 64 * 1024) {
      setError(t("manifestTooLarge"));
      return;
    }
    setManifest(await file.text());
    setPreview(null);
  }

  return (
    <div class="features-settings">
      <fieldset class="settings-parts" aria-label={t("setFeatures")}>
        <For each={PARTS}>
          {(item) => (
            <button
              type="button"
              class="own-look"
              aria-pressed={part() === item.id}
              onClick={() => setPart(item.id)}
            >
              {t(item.label)}
            </button>
          )}
        </For>
      </fieldset>
      <Show when={error()}>
        <p class="center-view-error" role="alert">
          {error()}
        </p>
      </Show>
      <Show when={part() === "engine"}>
        <EngineSettingsPanel />
      </Show>
      <Show when={part() === "budgets"}>
        <BudgetSettingsPanel />
      </Show>
      <Show when={part() === "features"}>
        <p class="settings-meta">{t("featuresIntro")}</p>
        <input
          type="search"
          class="settings-parts-search"
          placeholder={t("fsSearch")}
          aria-label={t("fsSearch")}
          value={query()}
          onInput={(event) => setQuery(event.currentTarget.value)}
        />
        <For each={FEATURE_CATEGORIES}>
          {(category) => (
            <Show
              when={features().some((feature) => feature.category === category && matches(feature))}
            >
              <h3>{t(CATEGORY_KEYS[category])}</h3>
              <ul class="feature-list">
                <For
                  each={features().filter(
                    (feature) => feature.category === category && matches(feature),
                  )}
                >
                  {(feature) => (
                    <li class="feature-row">
                      <div>
                        <strong>{featureWords(feature).name}</strong>
                        {/* Only a feature that is not simply available says so (design). */}
                        <Show when={feature.availability !== "available"}>
                          <span
                            class={`feature-availability feature-availability-${feature.availability}`}
                          >
                            {t(AVAILABILITY_KEYS[feature.availability])}
                          </span>
                        </Show>
                        <p>{featureWords(feature).description}</p>
                        <Show when={feature.reason}>
                          <small>{appNote(feature.reason ?? "")}</small>
                        </Show>
                      </div>
                      <Show
                        when={feature.canDisable}
                        fallback={
                          <span class="settings-meta">
                            {feature.origin === "catalogue"
                              ? t("featureNotInstalled")
                              : t("featureAlwaysOn")}
                          </span>
                        }
                      >
                        <button
                          type="button"
                          role="switch"
                          class="feature-switch"
                          aria-checked={feature.enabled}
                          aria-label={featureWords(feature).name}
                          onClick={() => {
                            // The switch flips at once (P1-9); a failed save flips it back.
                            const before = features();
                            applyFeatures(
                              before.map((item) =>
                                item.id === feature.id
                                  ? { ...item, enabled: !feature.enabled }
                                  : item,
                              ),
                            );
                            void run(async () => {
                              try {
                                applyFeatures(
                                  await window.sahkarmi.features.setEnabled(
                                    feature.id,
                                    !feature.enabled,
                                  ),
                                );
                              } catch (cause) {
                                applyFeatures(before);
                                showToast({ text: t("toastSaveFailed"), tone: "error" });
                                throw cause;
                              }
                            });
                          }}
                        >
                          <span />
                        </button>
                      </Show>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          )}
        </For>
      </Show>

      <Show when={part() === "catalogue"}>
        <h3>{t("manifestTitle")}</h3>
        <p class="settings-meta">{t("manifestIntro")}</p>
        <div class="manifest-import">
          <label class="manifest-file">
            <span>{t("manifestChoose")}</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={(event) => void chooseFile(event)}
            />
          </label>
          <textarea
            rows={5}
            spellcheck={false}
            aria-label={t("manifestTitle")}
            placeholder='{"schema":"sahkarmi.features/1","version":"2026.11","features":[…]}'
            value={manifest()}
            onInput={(event) => {
              setManifest(event.currentTarget.value);
              setPreview(null);
            }}
          />
          <div class="settings-buttons">
            <button
              type="button"
              disabled={!manifest().trim()}
              onClick={() =>
                void run(async () => {
                  setPreview(await window.sahkarmi.features.previewManifest(manifest()));
                })
              }
            >
              {t("manifestPreview")}
            </button>
            <button
              type="button"
              class="button-primary"
              disabled={!preview()?.ok}
              onClick={() =>
                void run(async () => {
                  applyFeatures(await window.sahkarmi.features.applyManifest(manifest()));
                  setPreview(null);
                  setManifest("");
                })
              }
            >
              {t("manifestApply")}
            </button>
            <button
              type="button"
              class="button-danger-quiet"
              onClick={() =>
                void run(async () => applyFeatures(await window.sahkarmi.features.resetCatalogue()))
              }
            >
              {t("manifestReset")}
            </button>
          </div>
          <Show when={preview()}>
            {(value) => (
              <div class="manifest-preview" role="status">
                <Show
                  when={value().ok}
                  fallback={
                    <ul class="manifest-errors">
                      <For each={value().errors}>{(message) => <li>{message}</li>}</For>
                    </ul>
                  }
                >
                  <p>{t("manifestVersion", { version: value().catalogueVersion ?? "—" })}</p>
                  <ul>
                    <For each={value().changed}>
                      {(item) => (
                        <li>
                          {item.change}: <strong>{item.name}</strong>
                        </li>
                      )}
                    </For>
                    <For each={value().added}>
                      {(item) => (
                        <li>
                          {t("manifestAnnounced")}: <strong>{item.name}</strong>
                        </li>
                      )}
                    </For>
                    <For each={value().ignored}>
                      {(item) => (
                        <li class="settings-meta">
                          {item.id}: {appNote(item.reason)}
                        </li>
                      )}
                    </For>
                  </ul>
                  <Show when={value().changed.length + value().added.length === 0}>
                    <p class="settings-meta">{t("manifestNoChanges")}</p>
                  </Show>
                </Show>
              </div>
            )}
          </Show>
        </div>
      </Show>
    </div>
  );
}
