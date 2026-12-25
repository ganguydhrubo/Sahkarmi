import { createEffect, createSignal, For, type JSX, on, Show } from "solid-js";
import type {
  AgentModelId,
  AgentModelOption,
  AgentStatus,
  AppInfo,
  UpdateStatus,
} from "../../../shared/ipc";
import type { BotProfile } from "../data";
import { errorText } from "../failure-note";
import { featureOn } from "../features";
import { LANGUAGE_OPTIONS, type MessageKey, t } from "../i18n";
import {
  type MenuStyle,
  menuStyle,
  pinnedPlaces,
  RAIL_PLACES,
  type RailPlace,
  railByUse,
  setMenuStyle,
  setRailByUse,
  togglePinnedPlace,
} from "../place-order";
import {
  finishSound,
  type HomeReader,
  homeReader,
  keepAwake,
  type LanguageCode,
  language,
  nextStepsOn,
  nextSuggestion,
  officeCalm,
  type SendKey,
  sendKey,
  setFinishSound,
  setHomeReader,
  setKeepAwake,
  setLanguage,
  setNextStepsOn,
  setNextSuggestion,
  setOfficeCalm,
  setSendKey,
  setShowOffice,
  setTrade,
  setUiSize,
  showOffice,
  trade,
  type UiSize,
  uiSize,
} from "../preferences";
import { setShortcutTips, shortcutTips } from "../shortcut-tips";
import { TRADES, tradeName } from "../trade-names";

/** The rail places' names, as the rail shows them. */
const PLACE_LABELS: Record<RailPlace, MessageKey> = {
  home: "navHome",
  coworkers: "navCoworkers",
  work: "hubWork",
  approvals: "approvals",
  automate: "hubAutomate",
  library: "hubLibrary",
  insights: "hubInsights",
  connections: "setGroupConnections",
};

import {
  isSettingsSection,
  SECTION_GROUPS,
  SECTIONS,
  SETTINGS_SECTION_KEY,
  type SectionItem,
  type SettingsSection,
  SIMPLE_SECTIONS,
  settingsSectionFor,
  settingsSectionRequest,
} from "../settings-section";
import { proOfferOn, refreshSiteNotes } from "../site-notes-store";
import { AboutCard } from "./AboutCard";
import { AccountHealth, BackupOrder } from "./AiBackupHealth";
import { AssignmentsSettings } from "./AssignmentsSettings";
import { BrowserProfilesSettings } from "./BrowserProfilesSettings";
import { DevicesSettings } from "./DevicesSettings";
import { FeaturesSettings } from "./FeaturesSettings";
import { GuidanceSettings } from "./GuidanceSettings";
import { IntelligenceSettings } from "./IntelligenceSettings";
import { McpSettings } from "./McpSettings";
import { ModelSuggestions } from "./ModelSuggestions";
import { MyChromeSettings } from "./MyChromeSettings";
import NewCoworkerAi from "./NewCoworkerAi";
import { OwnAiSettings } from "./OwnAiSettings";
import { PermissionsSettings } from "./PermissionsSettings";
import { PhoneSettings } from "./PhoneSettings";
import { ProOffer } from "./ProOffer";
import { ProviderConnect } from "./ProviderConnect";
import { SkillsSettings } from "./SkillsSettings";
import { StorageView } from "./StorageView";
import { Tip } from "./Tip";
import { UpdateControl, UpdateFacts } from "./UpdateControl";
import { VaultSettings } from "./VaultSettings";
import { VoiceSettings } from "./VoiceSettings";
import "./settings-look.css";

/** A small coloured picture for each settings place, so the list reads at a glance. */
const SECTION_ICONS: Partial<Record<SettingsSection, { tone: string; path: string }>> = {
  general: { tone: "#64748B", path: "M4 7h9m4 0h3M4 17h3m4 0h9M15 5v4M9 15v4" },
  voice: {
    tone: "#E5484D",
    path: "M12 15a3 3 0 0 0 3-3V7a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm6-3a6 6 0 0 1-12 0m6 6v3",
  },
  host: {
    tone: "#0EA5E9",
    path: "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm3 15h2",
  },
  telegram: { tone: "#2AABEE", path: "M21 4 3 11l6 2.5L11.5 20 21 4zM9 13.5 21 4" },
  mychrome: {
    tone: "#1A73E8",
    path: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-5.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM12 8.5h8.5M9 13.8 4.8 6.5M15 13.8l-4.3 7.1",
  },
  ownai: {
    tone: "#4F46E5",
    path: "M5 5h14v10H5V5zm4 14h6m-3-4v4M9 9h.01M15 9h.01M9.5 12.5h5",
  },
  profiles: {
    tone: "#0F766E",
    path: "M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7zm0 3h18M7 7.5h.01M10 7.5h.01",
  },
  devices: {
    tone: "#0369A1",
    path: "M4 5h16v10H4V5zm5 14h6m-3-4v4M8 9l2 2 4-4",
  },
  vault: {
    tone: "#B45309",
    path: "M6 10V7a6 6 0 0 1 12 0v3M5 10h14v11H5V10zm7 4v3",
  },
  ai: {
    tone: "#7C3AED",
    path: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM19 16l.7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16z",
  },
  permissions: {
    tone: "#16A34A",
    path: "M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3zm-3 9 2 2 4-4",
  },
  skills: {
    tone: "#F59E0B",
    path: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4zm0 13a3 3 0 0 1 3-3h11",
  },
  mcp: { tone: "#0891B2", path: "M9 3v5m6-5v5M7 8h10v3a5 5 0 0 1-10 0V8zm5 8v5" },
  assignments: {
    tone: "#3346A6",
    path: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm-6 9a6 6 0 0 1 12 0m1-9.2a3 3 0 1 0-1-5.8m2 15h4a5 5 0 0 0-4.5-5",
  },
  intelligence: {
    tone: "#DB2777",
    path: "M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z",
  },
  features: {
    tone: "#EA580C",
    path: "M8 7h8a5 5 0 0 1 0 10H8A5 5 0 0 1 8 7zm8 2.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  },
  updates: { tone: "#2563EB", path: "M12 4v11m0 0 4-4m-4 4-4-4M5 19h14" },
  data: { tone: "#475569", path: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6v-9z" },
  storage: {
    tone: "#0D9488",
    path: "M5 6c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3zm0 0v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3",
  },
  pro: {
    tone: "#D97706",
    path: "M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3z",
  },
  about: { tone: "#1F2A5C", path: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-10v6m0-9.5v.5" },
};

const ALL_SETTINGS_KEY = "sahkarmi:settings-all";

function storedShowAll(): boolean {
  try {
    // Every section by default, as in the design; "Show fewer" is kept as the person's choice.
    return window.localStorage.getItem(ALL_SETTINGS_KEY) !== "0";
  } catch {
    return true;
  }
}
const SECTION_KEY = SETTINGS_SECTION_KEY;

/** The section asked for last (an alias such as "host" kept as asked; see settingsSectionFor). */
function storedSection(): SettingsSection {
  try {
    const value = window.localStorage.getItem(SECTION_KEY) ?? "";
    return isSettingsSection(value) ? value : "general";
  } catch {
    return "general";
  }
}

interface SettingsViewProps {
  /** AI tools and new models (ProviderUpdates), shown under Updates; the rail pill opens it. */
  aiUpdates?: JSX.Element;
  appInfo: AppInfo | null;
  agentStatus: AgentStatus;
  updateStatus: UpdateStatus;
  bots: BotProfile[];
  modelOptions: AgentModelOption[];
  onUpdateModel: (botId: string, model: AgentModelId) => Promise<void>;
  onOpenPermissions: () => void;
  onUpdateAction: () => Promise<void>;
}

const UI_SIZES: Array<{ value: UiSize; label: MessageKey }> = [
  { value: "compact", label: "uiSizeCompact" },
  { value: "normal", label: "uiSizeNormal" },
];
const ON_OFF: Array<{ value: "on" | "off"; label: MessageKey }> = [
  { value: "on", label: "switchOn" },
  { value: "off", label: "switchOff" },
];
const MENU_STYLES: Array<{ value: MenuStyle; label: MessageKey }> = [
  { value: "simple", label: "menuSimple" },
  { value: "full", label: "menuFull" },
];
const HOME_READERS: Array<{ value: HomeReader; label: MessageKey }> = [
  { value: "free", label: "homeReaderFree" },
  { value: "coworker", label: "homeReaderCoworker" },
];
const SEND_KEYS: Array<{ value: SendKey; label: MessageKey }> = [
  { value: "enter", label: "sendKeyEnter" },
  { value: "ctrl-enter", label: "sendKeyCtrlEnter" },
];

export function SettingsView(props: SettingsViewProps) {
  // The Pro row depends on the website's file: ask for it when Settings opens.
  void refreshSiteNotes("settings");
  const [message, setMessage] = createSignal<string | null>(null);
  const [section, setSectionShown] = createSignal<SettingsSection>(
    settingsSectionFor(storedSection()),
  );
  // Part E: which Settings section is opened (counts only).
  createEffect(() => {
    const opened = section();
    void import("../usage-counts").then((counts) => counts.countSettings(opened));
  });
  // "host" opens Phone on its Same Wi-Fi tab, where the Host settings live now.
  const [phoneWay, setPhoneWay] = createSignal<"telegram" | "wifi" | undefined>(
    storedSection() === "host" ? "wifi" : undefined,
  );
  const setSection = (asked: SettingsSection) => {
    if (asked === "host") setPhoneWay("wifi");
    setSectionShown(settingsSectionFor(asked));
  };
  // Simple view: fewer places in the menu. Nothing is removed; "Show all settings" brings back
  // every one, and a section opened from elsewhere (for example Permissions) always shows.
  const [showAll, setShowAll] = createSignal(storedShowAll());
  const simple = () => featureOn("simple-home") && !showAll();
  // Typing in the search box looks through every place, its name and what it holds.
  const [query, setQuery] = createSignal("");
  const wanted = () => query().trim().toLocaleLowerCase();
  const matches = (item: SectionItem) =>
    [item.label, item.description, ...(item.alsoFinds ?? [])]
      .map((key) => t(key))
      .join(" ")
      .toLocaleLowerCase()
      .includes(wanted());
  const visibleGroups = () =>
    SECTION_GROUPS.map((group) => ({
      ...group,
      items: wanted()
        ? group.items.filter(matches)
        : simple()
          ? group.items.filter((item) => SIMPLE_SECTIONS.includes(item.id) || item.id === section())
          : group.items,
    }))
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            (item.id !== "devices" || featureOn("devices")) && (item.id !== "pro" || proOfferOn()),
        ),
      }))
      .filter((group) => group.items.length > 0);
  function toggleShowAll() {
    const next = !showAll();
    setShowAll(next);
    try {
      window.localStorage.setItem(ALL_SETTINGS_KEY, next ? "1" : "0");
    } catch {
      // The choice is a convenience; every setting is still reachable.
    }
  }

  // The list is longer than its box: the chosen line is always in view, however it was chosen.
  createEffect(() => {
    const id = `settings-tab-${section()}`;
    queueMicrotask(() =>
      document.getElementById(id)?.scrollIntoView?.({ block: "nearest", inline: "nearest" }),
    );
  });

  function select(next: SettingsSection) {
    setSection(next);
    try {
      window.localStorage.setItem(SECTION_KEY, next);
    } catch {
      // Remembering the section is a convenience only.
    }
  }

  // A section asked for while Settings is already open (Ctrl+K, a link in another screen).
  createEffect(
    on(
      settingsSectionRequest,
      (request) => {
        if (request && isSettingsSection(request.section)) setSection(request.section);
      },
      { defer: true },
    ),
  );

  const panel = (id: SettingsSection, content: () => JSX.Element) => {
    const item = SECTIONS.find((entry) => entry.id === id);
    return (
      <Show when={section() === id}>
        <div
          class="settings-panel"
          role="tabpanel"
          id={`settings-${id}`}
          aria-labelledby={`settings-tab-${id}`}
        >
          <Show when={item}>
            {(entry) => (
              <header class="settings-panel-header">
                <Show when={SECTION_ICONS[id]}>
                  {(icon) => (
                    <span
                      class="settings-panel-icon"
                      style={{ "--tile": icon().tone }}
                      aria-hidden="true"
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d={icon().path} />
                      </svg>
                    </span>
                  )}
                </Show>
                <div class="settings-panel-title">
                  <h2>{t(entry().label)}</h2>
                  <p>{t(entry().description)}</p>
                </div>
              </header>
            )}
          </Show>
          {content()}
        </div>
      </Show>
    );
  };

  const segmented = <T extends string>(
    label: MessageKey,
    options: Array<{ value: T; label: MessageKey }>,
    current: () => T,
    choose: (value: T) => void,
  ) =>
    (options as unknown) === ON_OFF ? (
      <label class="settings-switch">
        <input
          type="checkbox"
          role="switch"
          aria-checked={current() === "on"}
          aria-label={t(label)}
          checked={current() === "on"}
          onChange={(event) => choose((event.currentTarget.checked ? "on" : "off") as T)}
        />
      </label>
    ) : (
      <fieldset class="segmented">
        <legend class="sr-only">{t(label)}</legend>
        <For each={options}>
          {(option) => (
            <button
              type="button"
              aria-pressed={current() === option.value}
              classList={{ "segmented-active": current() === option.value }}
              onClick={() => choose(option.value)}
            >
              {t(option.label)}
            </button>
          )}
        </For>
      </fieldset>
    );

  /** One setting: its name and help on the left, the control on the right (or below it). */
  const row = (
    label: MessageKey,
    hint: MessageKey | null,
    control: JSX.Element | null,
    stacked = false,
  ) => (
    <div class="settings-row" classList={{ "settings-row-stacked": stacked }}>
      <div class="settings-row-text">
        <h3>{t(label)}</h3>
        <Show when={hint}>{(key) => <p class="settings-meta">{t(key())}</p>}</Show>
      </div>
      <Show when={control}>
        <div class="settings-row-control">{control}</div>
      </Show>
    </div>
  );

  function run(action: () => Promise<unknown>) {
    setMessage(null);
    void action().catch((cause) => setMessage(errorText(cause)));
  }

  return (
    <section class="center-view settings-view" aria-labelledby="settings-heading">
      <header class="center-view-header window-drag">
        <h1 id="settings-heading">{t("settings")}</h1>
      </header>
      <div class="center-view-body settings-layout">
        <div
          class="settings-nav"
          data-scroll-x
          role="tablist"
          aria-orientation="vertical"
          aria-label={t("settings")}
        >
          <label class="settings-search">
            <span class="sr-only">{t("settingsSearch")}</span>
            <input
              type="search"
              value={query()}
              placeholder={t("settingsSearch")}
              onInput={(event) => setQuery(event.currentTarget.value)}
              onKeyDown={(event) => {
                const first = visibleGroups()[0]?.items[0];
                if (event.key === "Enter" && wanted() && first) select(first.id);
              }}
            />
          </label>
          <Show when={wanted() && visibleGroups().length === 0}>
            <p class="settings-search-none" role="status">
              {t("settingsSearchNone")}
            </p>
          </Show>
          <For each={visibleGroups()}>
            {(group) => (
              <div class="settings-nav-group" role="presentation">
                <span class="settings-nav-label" aria-hidden="true">
                  {t(group.label)}
                </span>
                <For each={group.items}>
                  {(item) => (
                    <button
                      type="button"
                      role="tab"
                      id={`settings-tab-${item.id}`}
                      aria-selected={section() === item.id}
                      aria-controls={`settings-${item.id}`}
                      classList={{ "settings-nav-active": section() === item.id }}
                      onClick={() => select(item.id)}
                    >
                      <Show when={SECTION_ICONS[item.id]}>
                        {(icon) => (
                          <span
                            class="settings-nav-icon"
                            style={{ "--tile": icon().tone }}
                            aria-hidden="true"
                          >
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                              <path d={icon().path} />
                            </svg>
                          </span>
                        )}
                      </Show>
                      <span class="settings-nav-text">{t(item.label)}</span>
                    </button>
                  )}
                </For>
              </div>
            )}
          </For>
          <Show when={featureOn("simple-home")}>
            <button
              type="button"
              class="settings-show-all"
              aria-pressed={showAll()}
              onClick={toggleShowAll}
            >
              {showAll() ? t("settingsShowFewer") : t("settingsShowAll")}
            </button>
          </Show>
        </div>
        <div class="settings-content">
          {panel("general", () => (
            <>
              <section class="settings-card">
                <h2>{t("setCardLook")}</h2>
                {row(
                  "uiSizeLabel",
                  "uiSizeHint",
                  segmented("uiSizeLabel", UI_SIZES, uiSize, setUiSize),
                )}
              </section>
              <section class="settings-card">
                <h2>{t("setCardLanguage")}</h2>
                {row(
                  "languageLabel",
                  "languageHint",
                  <select
                    class="settings-language"
                    aria-label={t("languageLabel")}
                    value={language()}
                    onChange={(event) => setLanguage(event.currentTarget.value as LanguageCode)}
                  >
                    <For each={LANGUAGE_OPTIONS}>
                      {(option) => (
                        <option value={option.code} lang={option.code}>
                          {option.label}
                        </option>
                      )}
                    </For>
                  </select>,
                )}
              </section>
              <section class="settings-card">
                <h2>{t("homeChooseTrade")}</h2>
                {row(
                  "homeChooseTrade",
                  "startTradeHint",
                  <select
                    class="settings-language"
                    aria-label={t("homeChooseTrade")}
                    value={trade() ?? "other"}
                    onChange={(event) =>
                      setTrade(event.currentTarget.value as (typeof TRADES)[number])
                    }
                  >
                    <For each={TRADES}>
                      {(id) => <option value={id}>{tradeName(id, language())}</option>}
                    </For>
                  </select>,
                )}
              </section>
              <section class="settings-card">
                <h2>{t("setCardKeyboard")}</h2>
                {row(
                  "sendKeyLabel",
                  null,
                  segmented("sendKeyLabel", SEND_KEYS, sendKey, setSendKey),
                  true,
                )}
                {row("shortcutsLabel", "shortcutsHint", null)}
                {row(
                  "shortcutTipsLabel",
                  "shortcutTipsHint",
                  segmented(
                    "shortcutTipsLabel",
                    ON_OFF,
                    () => (shortcutTips() ? "on" : "off"),
                    (value) => setShortcutTips(value === "on"),
                  ),
                  true,
                )}
              </section>
              <GuidanceSettings />
              <section class="settings-card">
                <h2>{t("railCard")}</h2>
                {row(
                  "menuStyleLabel",
                  "menuStyleHint",
                  segmented("menuStyleLabel", MENU_STYLES, menuStyle, setMenuStyle),
                  true,
                )}
                {row(
                  "railByUseLabel",
                  "railByUseHint",
                  segmented(
                    "railByUseLabel",
                    ON_OFF,
                    () => (railByUse() ? "on" : "off"),
                    (value) => setRailByUse(value === "on"),
                  ),
                  true,
                )}
                {row(
                  "railPinnedLabel",
                  "railPinnedHint",
                  <fieldset class="rail-pin-chips" aria-label={t("railPinnedLabel")}>
                    <For each={RAIL_PLACES}>
                      {(place) => (
                        <button
                          type="button"
                          class="rail-pin-chip"
                          aria-pressed={pinnedPlaces().includes(place)}
                          onClick={() => togglePinnedPlace(place)}
                        >
                          {t(PLACE_LABELS[place])}
                        </button>
                      )}
                    </For>
                  </fieldset>,
                  true,
                )}
              </section>
              <section class="settings-card">
                <h2>{t("homeReaderCard")}</h2>
                {row(
                  "homeReaderLabel",
                  "homeReaderHint",
                  segmented("homeReaderLabel", HOME_READERS, homeReader, setHomeReader),
                  true,
                )}
                {row(
                  "nextSuggestionLabel",
                  "nextSuggestionHint",
                  segmented(
                    "nextSuggestionLabel",
                    ON_OFF,
                    () => (nextSuggestion() ? "on" : "off"),
                    (value) => setNextSuggestion(value === "on"),
                  ),
                  true,
                )}
                {row(
                  "nextStepsLabel",
                  "nextStepsHint",
                  segmented(
                    "nextStepsLabel",
                    ON_OFF,
                    () => (nextStepsOn() ? "on" : "off"),
                    (value) => setNextStepsOn(value === "on"),
                  ),
                  true,
                )}
              </section>
              <section class="settings-card">
                <h2>{t("comfortCard")}</h2>
                {row(
                  "finishSoundLabel",
                  "finishSoundHint",
                  segmented(
                    "finishSoundLabel",
                    ON_OFF,
                    () => (finishSound() ? "on" : "off"),
                    (value) => setFinishSound(value === "on"),
                  ),
                  true,
                )}
                {row(
                  "keepAwakeLabel",
                  "keepAwakeHint",
                  segmented(
                    "keepAwakeLabel",
                    ON_OFF,
                    () => (keepAwake() ? "on" : "off"),
                    (value) => setKeepAwake(value === "on"),
                  ),
                  true,
                )}
              </section>
              <section class="settings-card">
                <h2>{t("officeCard")}</h2>
                {row(
                  "showOfficeLabel",
                  "showOfficeHint",
                  segmented(
                    "showOfficeLabel",
                    ON_OFF,
                    () => (showOffice() ? "on" : "off"),
                    (value) => setShowOffice(value === "on"),
                  ),
                  true,
                )}
                {row(
                  "officeMotionLabel",
                  "officeMotionHint",
                  segmented(
                    "officeMotionLabel",
                    ON_OFF,
                    () => (officeCalm() ? "on" : "off"),
                    (value) => setOfficeCalm(value === "on"),
                  ),
                  true,
                )}
              </section>
            </>
          ))}

          {panel("ai", () => (
            <>
              <AccountHealth
                agentStatus={props.agentStatus}
                bots={props.bots}
                onShowBackup={() =>
                  document
                    .getElementById("backup-order")
                    ?.scrollIntoView({ behavior: "smooth", block: "center" })
                }
              />
              <BackupOrder agentStatus={props.agentStatus} />
              <NewCoworkerAi modelOptions={props.modelOptions} agentStatus={props.agentStatus} />
              <section class="settings-card">
                <h2>{t("providers")}</h2>
                <p>{t("connectIntro")}</p>
                <Tip id="models" text="tipModels" />
                <ProviderConnect agentStatus={props.agentStatus} />
                <p class="settings-meta provider-permissions-link">
                  <button type="button" class="link-button" onClick={props.onOpenPermissions}>
                    {t("connectPermissionsLink")}
                  </button>
                </p>
              </section>
              <section class="settings-card">
                <h2>{t("setOwnAi")}</h2>
                <p>{t("setDescOwnAi")}</p>
                <div class="settings-buttons">
                  <button type="button" class="button-primary" onClick={() => select("ownai")}>
                    {t("ownAiOpen")}
                  </button>
                </div>
              </section>
              <section class="settings-card">
                <h2>{t("suggestTitle")}</h2>
                <Show
                  when={featureOn("model-suggestions")}
                  fallback={<p class="settings-meta">{t("suggestOff")}</p>}
                >
                  <ModelSuggestions
                    bots={props.bots}
                    agentStatus={props.agentStatus}
                    modelOptions={props.modelOptions}
                    onApply={props.onUpdateModel}
                  />
                </Show>
              </section>
            </>
          ))}

          {panel("ownai", () => (
            <section class="settings-card">
              <OwnAiSettings />
            </section>
          ))}

          {panel("devices", () => (
            <section class="settings-card">
              <DevicesSettings />
            </section>
          ))}

          {panel("profiles", () => (
            <section class="settings-card">
              <BrowserProfilesSettings bots={props.bots} />
            </section>
          ))}

          {panel("vault", () => (
            <section class="settings-card">
              <VaultSettings />
            </section>
          ))}

          {panel("permissions", () => (
            <section class="settings-card">
              <PermissionsSettings bots={props.bots} />
            </section>
          ))}

          {panel("voice", () => (
            <section class="settings-card">
              <VoiceSettings />
              <h3>{t("voiceNotesTitle")}</h3>
              <p>{t("voiceSettingsNotes")}</p>
              <p class="settings-meta">{t("voiceSettingsPrivacy")}</p>
              <p class="settings-meta">{t("voiceTranscriptHonest")}</p>
              <p class="settings-meta">
                {featureOn("live-dictation") ? t("voiceDictationOn") : t("voiceDictationOff")}
              </p>
            </section>
          ))}

          {panel("skills", () => (
            <section class="settings-card">
              <SkillsSettings />
            </section>
          ))}

          {panel("mcp", () => (
            <section class="settings-card">
              <McpSettings />
            </section>
          ))}

          {panel("assignments", () => (
            <section class="settings-card">
              <AssignmentsSettings />
            </section>
          ))}

          {panel("intelligence", () => (
            <IntelligenceSettings />
          ))}

          {panel("telegram", () => (
            <section class="settings-card">
              <PhoneSettings bots={props.bots} initial={phoneWay()} />
            </section>
          ))}

          {panel("mychrome", () => (
            <section class="settings-card">
              <MyChromeSettings />
            </section>
          ))}

          {panel("features", () => (
            <section class="settings-card">
              <FeaturesSettings />
            </section>
          ))}

          {panel("updates", () => (
            <>
              <section class="settings-card">
                <Show
                  when={props.updateStatus.phase !== "unsupported"}
                  fallback={
                    <Show when={!["store", "scoop"].includes(props.updateStatus.origin ?? "")}>
                      <p class="settings-meta">{props.updateStatus.message}</p>
                    </Show>
                  }
                >
                  <p class="settings-meta">{t("updateAutomatic")}</p>
                  <UpdateControl status={props.updateStatus} onAction={props.onUpdateAction} />
                </Show>
                <UpdateFacts status={props.updateStatus} />
                <Show when={props.updateStatus.phase !== "unsupported"}>
                  <p class="settings-meta">{t("updatePermissionHint")}</p>
                </Show>
              </section>
              <Show when={props.aiUpdates}>
                <section class="settings-card">{props.aiUpdates}</section>
              </Show>
            </>
          ))}

          {panel("data", () => (
            <section class="settings-card">
              <p class="settings-meta">{t("dataStoredLocally")}</p>
              <div class="settings-buttons">
                <button
                  type="button"
                  onClick={() => run(() => window.sahkarmi.maintenance.exportData())}
                >
                  {t("exportData")}
                </button>
                <button
                  type="button"
                  onClick={() => run(() => window.sahkarmi.maintenance.exportDiagnostics())}
                >
                  {t("exportDiagnostics")}
                </button>
              </div>
            </section>
          ))}

          {panel("storage", () => (
            <StorageView />
          ))}

          {panel("pro", () => (
            <ProOffer from="settings" />
          ))}

          {panel("about", () => (
            <AboutCard version={props.appInfo?.version ?? null} />
          ))}
        </div>

        <Show when={message()}>
          <p class="center-view-error" role="alert">
            {message()}
          </p>
        </Show>
      </div>
    </section>
  );
}
