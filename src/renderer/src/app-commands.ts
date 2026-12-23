import { type Command, registerCommands } from "./commands";
import type { CenterView } from "./components/Sidebar";
import type { BotProfile } from "./data";
import { featureOn } from "./features";
import { LANGUAGE_OPTIONS, type MessageKey } from "./i18n";
import {
  finishSound,
  keepAwake,
  type LanguageCode,
  setFinishSound,
  setKeepAwake,
  setLanguage,
  showOffice,
} from "./preferences";
import { rememberSettingsSection, SECTIONS, type SettingsSection } from "./settings-section";

/** The screens Ctrl+K can open, with the feature that must be on for each (as in the rail). */
export const GO_TO_VIEWS: Array<{
  view: CenterView;
  label: MessageKey;
  feature?: string;
  aliases?: string[];
  /** Also offered by "/" in the message box. */
  chat?: boolean;
}> = [
  { view: "home", label: "navHome", aliases: ["start", "new job", "হোম", "होम"] },
  { view: "features", label: "navAllFeatures", aliases: ["features", "everything", "all"] },
  { view: "work", label: "hubWork", aliases: ["work hub"] },
  { view: "automate", label: "hubAutomate", aliases: ["automate hub"] },
  { view: "library", label: "hubLibrary", aliases: ["library hub"] },
  { view: "insights", label: "hubInsights", aliases: ["insights hub", "reports"] },
  {
    view: "coworker",
    label: "navCoworkers",
    aliases: ["team", "chat", "টিম", "टीम", "সহকর্মী", "सहकर्मी"],
  },
  { view: "tasks", label: "navTasks", aliases: ["টাস্ক", "टास्क"] },
  { view: "board", label: "navBoard", aliases: ["kanban", "cards", "বোর্ড", "बोर्ड"] },
  {
    view: "orchestrator",
    label: "navOrchestrator",
    aliases: ["team run", "team project"],
    chat: true,
  },
  {
    view: "approvals",
    label: "approvals",
    // Spoken in Bangla and Hindi, the English word is common too (Open Dive, B0).
    aliases: ["allow", "permission", "waiting", "অ্যাপ্রুভাল", "অনুমোদন", "अप्रूवल", "मंज़ूरी"],
  },
  { view: "activity", label: "navActivity", aliases: ["log", "history"] },
  { view: "office", label: "navOffice", aliases: ["pixel"] },
  { view: "memory", label: "navMemory" },
  { view: "knowledge", label: "navKnowledge", feature: "knowledge-base", aliases: ["documents"] },
  { view: "files", label: "sharedFiles", feature: "shared-files", aliases: ["folder"] },
  {
    view: "schedules",
    label: "navSchedules",
    feature: "schedules",
    aliases: ["calendar", "শিডিউল", "সময়সূচি", "शेड्यूल", "समय सारणी"],
  },
  { view: "routines", label: "navRoutines", feature: "schedules", aliases: ["automation"] },
  { view: "workflows", label: "navWorkflows", aliases: ["automation", "canvas"] },
  { view: "usage", label: "navUsage", feature: "model-usage", aliases: ["tokens", "cost"] },
  { view: "performance", label: "performanceTitle", aliases: ["speed", "success rate"] },
  {
    view: "intelligence",
    label: "learnedTitle",
    aliases: ["intelligence", "forecast", "track record"],
  },
  {
    view: "money",
    label: "navMoney",
    feature: "money-leaks",
    aliases: ["leaks", "invoices", "unpaid", "overdue"],
  },
  { view: "business", label: "navBusiness", feature: "business-targets", aliases: ["targets"] },
  { view: "connections", label: "setGroupConnections", aliases: ["apps", "connect", "api"] },
  { view: "marketplace", label: "navMarketplace", feature: "marketplace", aliases: ["store"] },
];

/** Settings places that are features of their own, listed on the All features page too. */
export const FEATURE_SETTINGS = [
  "voice",
  "telegram",
  "ownai",
  "permissions",
  "mcp",
  "vault",
  "skills",
  "devices",
] as const;

export const LIVE_ALIASES = [
  "open dive",
  "dive",
  "call",
  "start a call",
  "hands-on",
  "live",
  "voice",
  "screen",
];

/** Extra words for settings places whose names do not say everything they hold. */
export const SECTION_ALIASES: Partial<Record<SettingsSection, string[]>> = {
  general: ["look", "size", "keyboard", "send key"],
  voice: ["microphone", "speak", "dictation", "read aloud"],
  telegram: ["phone", "telegram", "email", "whatsapp", "host", "tailscale", "wifi", "pair"],
  vault: ["passwords", "logins"],
  ai: ["model", "claude", "chatgpt", "gemini", "codex", "backup"],
  ownai: ["ollama", "lm studio", "api key", "own ai"],
  permissions: ["approval", "ask", "allow"],
  mcp: ["connector", "server", "tools"],
  devices: ["phone", "pair"],
  updates: ["update", "version"],
  data: ["privacy", "usage data"],
  about: ["version", "licence", "founder"],
};

export interface AppCommandDeps {
  bots: () => BotProfile[];
  setView: (view: CenterView) => void;
  selectBot: (botId: string) => void;
  editBot: (botId: string) => void;
  markUnread: (botId: string) => void;
  setBotMuted: (botId: string, muted: boolean) => void;
  createCoworker: () => void;
  toggleSidebar: () => void;
  startTour: () => void;
  openHelp: () => void;
  checkUpdates: () => void;
  /** Hands-on Live with the last coworker (as the Hands-on shortcut does). */
  startLive?: () => void;
  refreshModels: () => void;
  /** For spoken commands (Hands-on): the screen now, workspaces, routines, features. */
  view?: () => CenterView;
  workspaces?: () => { id: string; name: string }[];
  activeWorkspaceId?: () => string;
  selectWorkspace?: (workspaceId: string) => Promise<void>;
  createWorkspace?: (name: string) => Promise<void>;
  renameWorkspace?: (workspaceId: string, name: string) => Promise<void>;
  routines?: () => { id: string; name: string }[];
  runRoutine?: (routineId: string) => Promise<void>;
  setFeature?: (featureId: string, enabled: boolean) => Promise<void>;
  sendToBot?: (botId: string, text: string) => Promise<boolean>;
  stopBot?: (botId: string) => void;
  isWorking?: (botId: string) => boolean;
  schedules?: () => { id: string; name: string }[];
  runSchedule?: (scheduleId: string) => unknown;
  /** Spoken only, after the owner's OK on the approval card. */
  deleteBot?: (botId: string) => Promise<void>;
}

/** Features no command may switch: the safety core (approvals, permissions, the task queue). */
export const LOCKED_FEATURES = new Set(["approvals", "permissions", "task-queue"]);

/** The views a command opened, newest last, so "go back" returns to the one before. */
export const backStack: CenterView[] = [];

let registeredDeps: AppCommandDeps | null = null;
/** What App gave, for the spoken-only commands that load later (voice-commands.ts). */
export function appCommandDeps(): AppCommandDeps | null {
  return registeredDeps;
}

/** Places, settings, coworkers and app switches: everything App.tsx can do from Ctrl+K. */
export function appCommands(deps: AppCommandDeps): Command[] {
  const goTo: Command[] = GO_TO_VIEWS.filter(
    (entry) =>
      (!entry.feature || featureOn(entry.feature)) && (entry.view !== "office" || showOffice()),
  ).map((entry) => ({
    id: `go:${entry.view}`,
    labelKey: entry.label,
    breadcrumbKey: "cmdGroupGoTo",
    aliases: entry.aliases,
    chat: entry.chat,
    run: () => {
      const now = deps.view?.();
      if (now && now !== entry.view) backStack.push(now);
      deps.setView(entry.view);
    },
    undo: () => {
      const previous = backStack.pop();
      if (previous) deps.setView(previous);
    },
  }));

  const settings: Command[] = SECTIONS.filter(
    (item) => item.id !== "devices" || featureOn("devices"),
  ).map((item) => ({
    id: `settings:${item.id}`,
    labelKey: item.label,
    breadcrumbKey: "settings",
    shortcut: item.id === "general" ? "Ctrl+," : undefined,
    aliases: SECTION_ALIASES[item.id],
    run: () => {
      rememberSettingsSection(item.id);
      deps.setView("settings");
    },
  }));

  const coworkers: Command[] = deps.bots().flatMap((bot) => {
    const name = bot.role ? `${bot.name} (${bot.role})` : bot.name;
    const muted = bot.notifications === false;
    return [
      {
        id: `bot:mute:${bot.id}`,
        labelKey: muted ? "cmdUnmute" : "cmdMute",
        labelValues: { name },
        breadcrumbKey: "cmdGroupCoworker",
        aliases: ["notifications", "silence"],
        run: () => deps.setBotMuted(bot.id, !muted),
      },
      {
        id: `bot:unread:${bot.id}`,
        labelKey: "cmdMarkUnread",
        labelValues: { name },
        breadcrumbKey: "cmdGroupCoworker",
        run: () => deps.markUnread(bot.id),
      },
      {
        id: `bot:edit:${bot.id}`,
        labelKey: "cmdEditCoworker",
        labelValues: { name },
        breadcrumbKey: "cmdGroupCoworker",
        aliases: ["rename", "instructions", "avatar"],
        run: () => deps.editBot(bot.id),
      },
    ] satisfies Command[];
  });

  const app: Command[] = [
    {
      id: "app:new-coworker",
      labelKey: "newCoworker",
      breadcrumbKey: "cmdGroupApp",
      shortcut: "Ctrl+N",
      aliases: ["add", "create", "agent"],
      run: deps.createCoworker,
    },
    {
      id: "app:sidebar",
      labelKey: "cmdToggleSidebar",
      breadcrumbKey: "cmdGroupApp",
      aliases: ["panel", "team list"],
      run: deps.toggleSidebar,
    },
    {
      id: "app:finish-sound",
      labelKey: finishSound() ? "cmdFinishSoundOff" : "cmdFinishSoundOn",
      breadcrumbKey: "cmdGroupApp",
      aliases: ["chime", "sound", "mute chime"],
      run: () => setFinishSound(!finishSound()),
    },
    {
      id: "app:keep-awake",
      labelKey: keepAwake() ? "cmdKeepAwakeOff" : "keepAwakeLabel",
      breadcrumbKey: "cmdGroupApp",
      aliases: ["sleep", "awake", "power"],
      run: () => setKeepAwake(!keepAwake()),
    },
    {
      id: "app:help",
      labelKey: "helpButton",
      breadcrumbKey: "cmdGroupApp",
      aliases: ["question", "how"],
      run: deps.openHelp,
    },
    {
      id: "app:tour",
      labelKey: "helpShowMeAround",
      breadcrumbKey: "cmdGroupApp",
      aliases: ["tour", "guide"],
      run: deps.startTour,
    },
    {
      id: "app:check-updates",
      labelKey: "checkUpdates",
      breadcrumbKey: "cmdGroupApp",
      aliases: ["update", "version"],
      run: deps.checkUpdates,
    },
    {
      id: "app:refresh-models",
      labelKey: "cmdRefreshModels",
      breadcrumbKey: "cmdGroupApp",
      aliases: ["models", "new models"],
      run: deps.refreshModels,
    },
    ...LANGUAGE_OPTIONS.map(
      (option): Command => ({
        id: `app:language:${option.code}`,
        labelKey: "cmdLanguage",
        labelValues: { name: option.label },
        breadcrumbKey: "cmdGroupApp",
        aliases: ["language", option.code],
        run: () => setLanguage(option.code as LanguageCode),
      }),
    ),
  ];

  const live: Command[] = deps.startLive
    ? [
        {
          id: "live:start",
          labelKey: "lvTitle",
          breadcrumbKey: "cmdGroupGoTo",
          aliases: LIVE_ALIASES,
          run: () => deps.startLive?.(),
        },
      ]
    : [];
  return [...live, ...goTo, ...settings, ...coworkers, ...app];
}

/** Registers the app-wide commands; returns the function that removes them. */
export function registerAppCommands(deps: AppCommandDeps): () => void {
  registeredDeps = deps;
  return registerCommands("app", () => appCommands(deps));
}
