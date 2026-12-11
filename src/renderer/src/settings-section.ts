import { createSignal } from "solid-js";
import type { MessageKey } from "./i18n";

export type SettingsSection =
  | "general"
  | "ai"
  | "permissions"
  | "skills"
  | "mcp"
  | "assignments"
  | "intelligence"
  | "voice"
  | "telegram"
  | "mychrome"
  | "vault"
  | "profiles"
  | "devices"
  | "ownai"
  | "host"
  | "features"
  | "updates"
  | "data"
  | "storage"
  | "pro"
  | "about";

export interface SectionItem {
  id: SettingsSection;
  label: MessageKey;
  description: MessageKey;
  /** Words of a place merged into this one, so Settings search still finds it there. */
  alsoFinds?: MessageKey[];
}

/** Settings sections, grouped the way people look for them: their own setup, the team, the app. */
export const SECTION_GROUPS: Array<{ label: MessageKey; items: SectionItem[] }> = [
  {
    label: "setGroupPersonal",
    items: [
      { id: "general", label: "setGeneral", description: "setDescGeneral" },
      { id: "voice", label: "setVoice", description: "setDescVoice" },
      // Phone holds Telegram, Email and Same Wi-Fi (the Host); "host" opens its third tab.
      {
        id: "telegram",
        label: "setPhone",
        description: "setDescPhone",
        alsoFinds: ["setHost", "setDescHost"],
      },
    ],
  },
  {
    label: "setGroupAi",
    items: [
      { id: "ai", label: "setAi", description: "setDescAi" },
      { id: "ownai", label: "setOwnAi", description: "setDescOwnAi" },
      { id: "permissions", label: "setPermissions", description: "setDescPermissions" },
      { id: "assignments", label: "assignmentsTitle", description: "setDescAssignments" },
      { id: "intelligence", label: "setIntelligence", description: "setDescIntelligence" },
    ],
  },
  {
    label: "setGroupTools",
    items: [
      { id: "mychrome", label: "setMyChrome", description: "setDescMyChrome" },
      { id: "vault", label: "setVault", description: "setDescVault" },
      { id: "profiles", label: "setBrowserProfiles", description: "setDescBrowserProfiles" },
      { id: "skills", label: "setSkills", description: "setDescSkills" },
      { id: "mcp", label: "setMcp", description: "setDescMcp" },
    ],
  },
  {
    label: "setGroupApp",
    items: [
      { id: "features", label: "setFeatures", description: "setDescFeatures" },
      { id: "devices", label: "setDevices", description: "setDescDevices" },
      { id: "updates", label: "updates", description: "setDescUpdates" },
      { id: "data", label: "dataPrivacy", description: "setDescData" },
      { id: "storage", label: "setStorage", description: "setDescStorage" },
      // Shown only while the website's notes file has the Pro offer on (SettingsView filters it).
      { id: "pro", label: "proRow", description: "proFromLimit" },
      { id: "about", label: "about", description: "setDescAbout" },
    ],
  },
];
export const SECTIONS: SectionItem[] = SECTION_GROUPS.flatMap((group) => group.items);
/** The settings most owners need. Everything else is one tap away under "Show all settings". */
export const SIMPLE_SECTIONS: SettingsSection[] = [
  "general",
  "voice",
  "telegram",
  "ai",
  "ownai",
  "devices",
  "updates",
  "pro",
  "about",
];

/** Shared with SettingsView, which reads it when it opens. */
export const SETTINGS_SECTION_KEY = "sahkarmi:settings-section";

const [request, setRequest] = createSignal<{ section: string } | null>(null);

/** The latest "open this section" ask; an open Settings page follows it (Ctrl+K, links). */
export const settingsSectionRequest = request;

/** Makes Settings open on a given section the next time it is shown, or now if it is open. */
export function rememberSettingsSection(section: string): void {
  try {
    window.localStorage.setItem(SETTINGS_SECTION_KEY, section);
  } catch {
    // Remembering the section is a convenience only.
  }
  setRequest({ section });
}

/** Old section ids that now open inside another section (P1-6: the Host is Phone › Same Wi-Fi). */
export const SECTION_ALIASES: Partial<Record<SettingsSection, SettingsSection>> = {
  host: "telegram",
};

/** A section id, or an alias of one, that Settings can open. */
export function isSettingsSection(value: string): value is SettingsSection {
  return SECTIONS.some((item) => item.id === value) || value in SECTION_ALIASES;
}

/** The section that shows for an id: an alias opens its new home. */
export function settingsSectionFor(id: SettingsSection): SettingsSection {
  return SECTION_ALIASES[id] ?? id;
}
