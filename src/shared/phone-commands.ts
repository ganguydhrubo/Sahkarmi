/**
 * The phone (Telegram) commands, in one place: the bridge registers the menu from this list and
 * the Approvals page shows it under "From your phone". `key` is the app's own message key.
 */
export interface PhoneCommand {
  /** What the owner types, such as "/run <name>". */
  usage: string;
  /** English description for Telegram's own command menu. */
  en: string;
  /** Shown in Telegram's "/" menu. */
  menu?: boolean;
  key: string;
}

export const PHONE_COMMANDS: PhoneCommand[] = [
  { usage: "/coworkers", en: "Pick the coworker to talk to", menu: true, key: "phoneCmdCoworkers" },
  {
    usage: "/status",
    en: "Who you are talking to and what is waiting",
    menu: true,
    key: "phoneCmdStatus",
  },
  { usage: "/stop", en: "Stop what the coworker is doing now", menu: true, key: "phoneCmdStop" },
  { usage: "/use <name>", en: "Talk to another coworker", key: "phoneCmdUse" },
  { usage: "/ceo", en: "Talk to your workspace CEO", menu: true, key: "phoneCmdCeo" },
  { usage: "/routines", en: "Your routines", menu: true, key: "phoneCmdRoutines" },
  { usage: "/run <name>", en: "Start a routine now", key: "phoneCmdRun" },
  { usage: "/flow <name>", en: "Start a workflow", menu: true, key: "phoneCmdFlow" },
  { usage: "/pending", en: "Approvals waiting for you", menu: true, key: "phoneCmdPending" },
  { usage: "/details <id>", en: "Everything about one request", key: "phoneCmdDetails" },
  { usage: "/approve <id>", en: "Allow it", key: "phoneCmdApprove" },
  { usage: "/reject <id>", en: "Refuse it", key: "phoneCmdReject" },
  { usage: "/cancel <id>", en: "Refuse it and tell the coworker to stop", key: "phoneCmdCancel" },
  { usage: "/policy", en: "Your current permission settings", key: "phoneCmdPolicy" },
  { usage: "/help", en: "Show all commands", menu: true, key: "phoneCmdHelp" },
];

/** Telegram's "/" menu. */
export const PHONE_MENU = PHONE_COMMANDS.filter((entry) => entry.menu).map((entry) => ({
  command: entry.usage.slice(1).split(" ")[0] as string,
  description: entry.en,
}));
