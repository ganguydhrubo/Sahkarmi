import { createMemo, createSignal, For, onMount, Show } from "solid-js";
import { openDiveOn } from "../../../shared/open-dive";
import { FEATURE_SETTINGS, GO_TO_VIEWS, LIVE_ALIASES, SECTION_ALIASES } from "../app-commands";
import { featureOn } from "../features";
import { type HubId, hubOf } from "../hubs";
import { type MessageKey, t } from "../i18n";
import { language, showOffice } from "../preferences";
import { SECTIONS } from "../settings-section";
import { INTENT_TEXT, type IntentText } from "./features-intent-text";
import { ft } from "./features-text";
import type { CenterView } from "./Sidebar";
import "./features-view.css";

/**
 * All features: every feature once, with what it does for you, whether it is on, off or still
 * needs setting up, and one button that opens it at the right spot. Built from the same lists
 * as Ctrl+K (GO_TO_VIEWS for places, FEATURE_SETTINGS for settings), so the two cannot differ.
 */
const ICONS: Partial<Record<string, string>> = {
  home: "M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z",
  work: "M4 6h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Zm4 0V4q0-1 1-1h6q1 0 1 1v2M2 10q10 6 20 0m-10 2v3",
  automate: "M13 2 4 14h7l-1 8 10-13h-8Z",
  library: "M4 3v18M9 3v18M14 5l6 16",
  insights: "M3 3v18h19M8 16v-5m5 5V5m5 11V9",
  coworker:
    "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM16 3.5a4 4 0 0 1 0 7.3m2 4a5 5 0 0 1 4 5V21",
  tasks: "M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5",
  board: "M3 3h18v18H3ZM8 7v9m4-9v5m4-5v7",
  orchestrator: "M2 8 12 3 22 8 12 13ZM2 12l10 5 10-5M2 16l10 5 10-5",
  approvals: "M12 2q4 3 9 4 0 13-9 16Q3 19 3 6q5-1 9-4Zm-4 10 3 3 5-6",
  activity: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2",
  office: "M4 21V3h11v18m0-12h6v12M2 21h20M8 7h3m-3 4h3m-3 4h3",
  memory: "M6 3h12l-2 3v5l3 4H5l3-4V6Zm6 12v7",
  knowledge: "M5 2h9l5 5v15H5ZM14 2v6h5M8 12h8m-8 4h6",
  files: "M2 5q0-2 2-2h5l3 3h8q2 0 2 2v10q0 2-2 2H4q-2 0-2-2Zm0 4h20",
  schedules:
    "M4 5h16q1 0 1 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 1-2Zm3-3v6m10-6v6M3 11h18m-13 4h.3m4 0h.3m4 0h.3",
  routines: "M3 5v6h6M3 11a9 9 0 1 1 2 7",
  workflows: "M3 3h7v7H3Zm11 11h7v7h-7zM7 10v5q0 2 2 2h5",
  usage: "M3 3h18v18H3Zm0 6h18M3 15h18M10 9v12",
  connections: "M9 2v5m6-5v5M6 7h12v4a6 6 0 0 1-12 0Zm6 10v5",
  intelligence: "M2 12q10-16 20 0-10 16-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
  business: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
  marketplace: "M3 10 5 3h14l2 7q-2 6-6 1-3 5-6 0-4 5-6-1Zm2 4v7h14v-7m-9 7v-5h4v5",
  live: "M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-10v6",
  voice: "M9 5a3 3 0 1 1 6 0v7a3 3 0 1 1-6 0ZM5 11v1a7 7 0 1 0 14 0v-1m-7 8v3",
  telegram: "M2 11 22 2l-9 20-2-9Zm9 2L22 2",
  ownai: "M10 3q1 9 9 10-8 1-9 9-1-8-9-9 8-1 9-10ZM19 2v6m-3-3h6",
  permissions: "M5 10h14v11H5Zm3 0V6a4 4 0 0 1 8 0v4m-4 5v2",
  mcp: "M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z",
  vault: "M5 2h9l5 5v15H5ZM14 2v6h5",
  skills: "M3 21l1-6L17 2l5 5L9 20Zm11-16 5 5",
  devices: "M6 2h12v20H6Zm5 16h2",
};

type State = "on" | "off" | "setup";

/** The design's groups (grid.png): the main places first, then each hub, then Settings. */
type Group = "workspace" | HubId | "settings";

const GROUPS: { id: Group; label: MessageKey }[] = [
  { id: "workspace", label: "featuresGroupWorkspace" },
  { id: "work", label: "hubWork" },
  { id: "automate", label: "hubAutomate" },
  { id: "library", label: "hubLibrary" },
  { id: "insights", label: "hubInsights" },
  { id: "settings", label: "settings" },
];

interface Entry {
  id: string;
  group: Group;
  aliases?: readonly string[] | undefined;
  icon: string;
  name: string;
  line: string;
  state: State;
  open: () => void;
}

export default function FeaturesView(props: {
  setView: (view: CenterView) => void;
  openSettings: (section: string) => void;
  startLive: () => void;
}) {
  const [query, setQuery] = createSignal("");
  // Settings that still need the owner (phone not linked, no own AI, no voice downloaded).
  const [needsSetup, setNeedsSetup] = createSignal<ReadonlySet<string>>(new Set());
  onMount(() => {
    void Promise.all([
      window.sahkarmi.telegram
        ?.status?.()
        .then((status) => (status.paired ? null : "telegram"))
        .catch(() => null),
      window.sahkarmi.ownAi
        ?.list?.()
        .then((list) => (list.length > 0 ? null : "ownai"))
        .catch(() => null),
      window.sahkarmi.voice
        ?.getState?.()
        .then((state) =>
          state.models.some((model) => model.installed) || state.systemVoiceLanguages?.length
            ? null
            : "voice",
        )
        .catch(() => null),
    ]).then((found) =>
      setNeedsSetup(new Set(found.filter((id) => typeof id === "string") as string[])),
    );
  });

  const entries = createMemo<Entry[]>(() => {
    const places: Entry[] = GO_TO_VIEWS.filter(
      (entry) => entry.view !== "features" && (entry.view !== "office" || showOffice()),
    ).map((entry) => {
      const off = entry.feature !== undefined && !featureOn(entry.feature);
      return {
        id: `go:${entry.view}`,
        group: hubOf(entry.view) ?? "workspace",
        aliases: entry.aliases,
        icon: ICONS[entry.view] ?? "M4 4h16v16H4Z",
        name: t(entry.label),
        line: ft(entry.view as Exclude<typeof entry.view, "settings" | "features">),
        state: off ? "off" : "on",
        open: () => (off ? props.openSettings("features") : props.setView(entry.view)),
      };
    });
    const settings: Entry[] = FEATURE_SETTINGS.flatMap((id) => {
      const section = SECTIONS.find((item) => item.id === id);
      if (!section || (id === "devices" && !featureOn("devices"))) return [];
      return [
        {
          id: `settings:${id}`,
          group: "settings",
          aliases: SECTION_ALIASES[id],
          icon: ICONS[id] ?? "M4 4h16v16H4Z",
          name: t(section.label),
          line: t(section.description),
          state: needsSetup().has(id) ? "setup" : "on",
          open: () => props.openSettings(id),
        } satisfies Entry,
      ];
    });
    const live: Entry = {
      id: "live",
      group: "workspace",
      aliases: LIVE_ALIASES,
      icon: ICONS.live ?? "M4 4h16v16H4Z",
      name: t("lvTitle"),
      line: ft("live"),
      state: "on",
      open: () => props.startLive(),
    };
    return [...(openDiveOn() ? [live] : []), ...places, ...settings];
  });

  const [group, setGroup] = createSignal<Group | "all">("all");
  /** Part F7: the page opens on what the owner wants to do; every feature stays one tab away. */
  const [tab, setTab] = createSignal<"intent" | "all">("intent");
  const words = (): IntentText => INTENT_TEXT[language()] ?? (INTENT_TEXT.en as IntentText);
  const INTENTS: { key: "daily" | "team" | "watch" | "teach" | "voice"; ids: string[] }[] = [
    { key: "daily", ids: ["go:schedules", "go:routines", "go:workflows"] },
    { key: "team", ids: ["go:orchestrator", "go:board"] },
    { key: "watch", ids: ["go:office", "go:board", "go:activity"] },
    { key: "teach", ids: ["go:knowledge", "go:files", "go:memory"] },
    // Its words are about talking to a coworker that sees the screen.
    ...(openDiveOn()
      ? [{ key: "voice" as const, ids: ["live", "settings:voice", "settings:telegram"] }]
      : []),
  ];
  const shown = createMemo(() => {
    const words = query().trim().toLocaleLowerCase();
    const inGroup = entries().filter((entry) => group() === "all" || entry.group === group());
    if (!words) return inGroup;
    return inGroup.filter((entry) =>
      `${entry.name} ${entry.line} ${entry.aliases?.join(" ") ?? ""}`
        .toLocaleLowerCase()
        .includes(words),
    );
  });

  const stateText = (state: State) =>
    state === "off" ? ft("off") : state === "setup" ? ft("setup") : ft("on");
  const buttonText = (state: State) =>
    state === "off" ? ft("turnOn") : state === "setup" ? ft("setUp") : ft("open");

  const row = (entry: Entry) => (
    <li class="features-item" data-state={entry.state} data-feature={entry.id}>
      <button
        type="button"
        class="features-row own-look"
        data-group={entry.group}
        aria-label={`${buttonText(entry.state)}: ${entry.name}`}
        onClick={() => entry.open()}
      >
        <span class="features-icon" aria-hidden="true">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="19"
            height="19"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linejoin="round"
            stroke-linecap="round"
          >
            <path d={entry.icon} />
          </svg>
        </span>
        <span class="features-text">
          <strong>{entry.name}</strong>
          <small>{entry.line}</small>
        </span>
        <Show
          when={entry.state !== "on"}
          fallback={
            <svg class="features-chevron" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M8 5l5 5-5 5" />
            </svg>
          }
        >
          <span class="features-state" title={stateText(entry.state)}>
            {buttonText(entry.state)}
          </span>
        </Show>
      </button>
    </li>
  );

  return (
    <section class="features-view" aria-labelledby="features-title">
      <header class="features-head">
        <h1 id="features-title">{ft("title")}</h1>
        <p>{ft("intro")}</p>
        {/* No shortcut chip here: Ctrl+K opens the app-wide search, not this field. */}
        <div class="features-search-box">
          <input
            type="search"
            class="features-search"
            placeholder={ft("search")}
            aria-label={ft("search")}
            value={query()}
            onInput={(event) => setQuery(event.currentTarget.value)}
          />
        </div>
        <fieldset
          class="features-groups"
          aria-label={ft("title")}
          hidden={tab() === "intent" && !query().trim()}
        >
          <button
            type="button"
            class="own-look"
            aria-pressed={group() === "all"}
            onClick={() => setGroup("all")}
          >
            {t("featuresGroupAll")}
          </button>
          <For each={GROUPS.filter((item) => item.id !== "workspace")}>
            {(item) => (
              <button
                type="button"
                class="own-look"
                aria-pressed={group() === item.id}
                onClick={() => setGroup(item.id)}
              >
                {t(item.label)}
              </button>
            )}
          </For>
        </fieldset>
      </header>
      <div class="features-tabs" role="tablist" aria-label={ft("title")}>
        <button
          type="button"
          role="tab"
          class="own-look"
          aria-selected={tab() === "intent" && !query().trim()}
          onClick={() => {
            setQuery("");
            setTab("intent");
          }}
        >
          {words().tabIntent}
        </button>
        <button
          type="button"
          role="tab"
          class="own-look"
          aria-selected={tab() === "all" || Boolean(query().trim())}
          onClick={() => setTab("all")}
        >
          {words().tabAll}
        </button>
      </div>
      <Show when={tab() === "intent" && !query().trim()}>
        <div class="features-intents">
          <For each={INTENTS}>
            {(intent) => {
              const places = () =>
                intent.ids.flatMap((id) => entries().filter((entry) => entry.id === id));
              return (
                <section class="features-intent" aria-label={words()[intent.key][0]}>
                  <h2>{words()[intent.key][0]}</h2>
                  <p>{words()[intent.key][1]}</p>
                  <ul class="features-list">
                    <For each={places()}>{row}</For>
                  </ul>
                </section>
              );
            }}
          </For>
        </div>
      </Show>
      <Show
        when={(tab() === "all" || query().trim()) && shown().length > 0}
        fallback={
          <Show when={tab() === "all" || query().trim()}>
            <p class="features-none">{ft("none")}</p>
          </Show>
        }
      >
        <For each={GROUPS}>
          {(item) => (
            <Show when={shown().some((entry) => entry.group === item.id)}>
              <section class="features-group" aria-label={t(item.label)}>
                <h2 class="features-group-title">{t(item.label)}</h2>
                <ul class="features-list">
                  <For each={shown().filter((entry) => entry.group === item.id)}>{row}</For>
                </ul>
              </section>
            </Show>
          )}
        </For>
      </Show>
    </section>
  );
}
