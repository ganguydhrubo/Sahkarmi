import { createMemo, createSignal, For, onMount, Show } from "solid-js";
import { FEATURE_SETTINGS, GO_TO_VIEWS } from "../app-commands";
import { featureOn } from "../features";
import { t } from "../i18n";
import { showOffice } from "../preferences";
import { SECTIONS } from "../settings-section";
import { type FeatureLine, ft } from "./features-text";
import type { CenterView } from "./Sidebar";
import "./features-view.css";

/**
 * All features: every feature once, with what it does for you, whether it is on, off or still
 * needs setting up, and one button that opens it at the right spot. Built from the same lists
 * as Ctrl+K (GO_TO_VIEWS for places, FEATURE_SETTINGS for settings), so the two cannot differ.
 */
const ICONS: Partial<Record<string, string>> = {
  home: "🏠",
  work: "🧰",
  automate: "⚙️",
  library: "📚",
  insights: "📈",
  coworker: "👥",
  tasks: "✅",
  board: "🗂️",
  orchestrator: "🧭",
  approvals: "✋",
  activity: "🕘",
  office: "🏢",
  memory: "🧠",
  knowledge: "📄",
  files: "📁",
  schedules: "⏰",
  routines: "🔁",
  workflows: "🔀",
  usage: "📊",
  intelligence: "💡",
  business: "🎯",
  marketplace: "🛍️",
  live: "🎙️",
  voice: "🗣️",
  telegram: "📱",
  ownai: "🔑",
  permissions: "🛡️",
  mcp: "🔌",
  vault: "🔐",
  skills: "🧩",
  devices: "💻",
};

type State = "on" | "off" | "setup";

interface Entry {
  id: string;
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
        icon: ICONS[entry.view] ?? "•",
        name: t(entry.label),
        line: ft(entry.view as FeatureLine),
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
          icon: ICONS[id] ?? "•",
          name: t(section.label),
          line: t(section.description),
          state: needsSetup().has(id) ? "setup" : "on",
          open: () => props.openSettings(id),
        } satisfies Entry,
      ];
    });
    const live: Entry = {
      id: "live",
      icon: ICONS.live ?? "•",
      name: t("lvTitle"),
      line: ft("live"),
      state: "on",
      open: () => props.startLive(),
    };
    return [live, ...places, ...settings];
  });

  const shown = createMemo(() => {
    const words = query().trim().toLocaleLowerCase();
    if (!words) return entries();
    return entries().filter((entry) =>
      `${entry.name} ${entry.line}`.toLocaleLowerCase().includes(words),
    );
  });

  const stateText = (state: State) =>
    state === "off" ? ft("off") : state === "setup" ? ft("setup") : ft("on");
  const buttonText = (state: State) =>
    state === "off" ? ft("turnOn") : state === "setup" ? ft("setUp") : ft("open");

  return (
    <section class="features-view" aria-labelledby="features-title">
      <header class="features-head">
        <h1 id="features-title">{ft("title")}</h1>
        <p>{ft("intro")}</p>
        <input
          type="search"
          class="features-search"
          placeholder={ft("search")}
          aria-label={ft("search")}
          value={query()}
          onInput={(event) => setQuery(event.currentTarget.value)}
        />
      </header>
      <Show when={shown().length > 0} fallback={<p class="features-none">{ft("none")}</p>}>
        <ul class="features-list">
          <For each={shown()}>
            {(entry) => (
              <li class="features-item" data-state={entry.state} data-feature={entry.id}>
                <span class="features-icon" aria-hidden="true">
                  {entry.icon}
                </span>
                <span class="features-text">
                  <strong>{entry.name}</strong>
                  <small>{entry.line}</small>
                </span>
                <span class="features-state">{stateText(entry.state)}</span>
                <button
                  type="button"
                  class="features-open"
                  aria-label={`${buttonText(entry.state)}: ${entry.name}`}
                  onClick={() => entry.open()}
                >
                  {buttonText(entry.state)}
                </button>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </section>
  );
}
