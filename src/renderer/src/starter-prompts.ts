import { createSignal } from "solid-js";
import type { AgentTemplate } from "../../shared/agent-catalog/types";
import type { BotProfile } from "./data";
import { language } from "./preferences";
import { STARTER_WORDS } from "./starter-words";

/**
 * The Marketplace catalog (hundreds of coworkers) is loaded only when a coworker made from it
 * is shown, not with the first screen. Until it arrives the role's prompts are shown.
 */
const [findTemplate, setFindTemplate] = createSignal<
  ((id: string) => AgentTemplate | undefined) | null
>(null);
let catalogLoading = false;

function templateFor(id: string): AgentTemplate | undefined {
  const find = findTemplate();
  if (find) return find(id);
  if (!catalogLoading) {
    catalogLoading = true;
    void import("../../shared/agent-catalog")
      .then((catalog) => setFindTemplate(() => catalog.findAgentTemplate))
      .catch(() => {
        catalogLoading = false;
      });
  }
  return undefined;
}

/** First tasks for the built-in team, keyed by role. Plain business tasks, never jargon. */
const BY_ROLE: Record<string, string[]> = {
  orchestrator: [
    "Plan my week and share the work across the team",
    "Ask the team how this month is going",
    "What should I focus on today?",
  ],
  accounts: [
    "Match my purchase list with my suppliers' bills",
    "List the customers whose payment is overdue",
    "Prepare this month's tax summary",
  ],
  sales: [
    "Draft WhatsApp follow-ups for my open leads",
    "Which leads should I call first today?",
    "Write a quotation for a bulk order",
  ],
  support: [
    "Draft a calm reply to an upset customer",
    "Sort today's customer messages by priority",
    "Write a simple return and refund policy",
  ],
  research: [
    "Compare three suppliers for cotton fabric",
    "What tax applies to ready-made clothes in my country?",
    "Find competitors selling dresses online",
  ],
  content: [
    "Write an Instagram post for our next sale",
    "Give me 5 WhatsApp broadcast ideas",
    "Write a product description for a cotton dress",
  ],
  code: [
    "Review a file for bugs and explain them simply",
    "Explain what this script does",
    "Write tests for a function",
  ],
  ops: [
    "Check which items need reordering",
    "Turn my meeting notes into action items",
    "Plan tomorrow's deliveries",
  ],
  security: [
    "Check my Shared folder for exposed passwords",
    "Make a password safety checklist for my staff",
    "Review which apps can access my accounts",
  ],
};

const GENERAL = ["What can you help me with?", "Summarise a document for me", "Plan my day"];

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Three things the owner can ask this coworker straight away. */
export function starterPrompts(bot: BotProfile | undefined): string[] {
  const now = language();
  if (now !== "en") {
    // The Marketplace's own lists are written in English; the role's tasks are not.
    const roles = Object.keys(BY_ROLE);
    const known = bot ? roles.indexOf(bot.role.trim().toLowerCase()) : -1;
    const row = known < 0 ? roles.length : known;
    return STARTER_WORDS[now].split("|").slice(row * 3, row * 3 + 3);
  }
  if (!bot) return GENERAL;
  const template = bot.template ? templateFor(bot.template.id) : undefined;
  if (template?.outputs.length) {
    return template.outputs
      .slice(0, 3)
      .map((output) => `Make ${output} for me`)
      .map(capitalise);
  }
  return BY_ROLE[bot.role.trim().toLowerCase()] ?? GENERAL;
}
