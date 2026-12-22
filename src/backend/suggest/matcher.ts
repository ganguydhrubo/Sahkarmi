import { AGENT_CATALOG } from "../../shared/agent-catalog";
import { KNOWN_API_SERVICES } from "../../shared/known-api-services";
import { CONNECTOR_PRESETS } from "../../shared/mcp-presets";
import { SKILL_PACKS } from "../../shared/skill-packs";
import { COMPOSIO_CATALOG } from "../integrations/composio-catalog";

/**
 * C0b: what would help with a message, from the five catalogs the app already has: connected
 * apps (Composio), skill packs, ready outside tools (MCP), known web APIs and ready coworkers.
 * On this PC, no model call, nothing leaves the PC. One best suggestion, or none.
 */
export type SuggestionKind = "app" | "pack" | "mcp" | "api" | "coworker";

export interface Suggestion {
  kind: SuggestionKind;
  id: string;
  name: string;
  /** Why, in a few English words for the log; the window words it in the person's language. */
  why: "named" | "work";
  /** The app needs its own plan, a Composio key or a key of the person's (said before Connect). */
  needsKey: boolean;
}

export interface SuggestContext {
  /** Apps, packs, tools and coworkers already connected or added: never suggested again. */
  have?: ReadonlySet<string>;
  /** Suggestions closed twice or "Not now" in the last 30 days. */
  muted?: ReadonlySet<string>;
}

/** App names as people write them in Hindi and Bangla, and common short forms. */
const APP_ALIASES: Record<string, string[]> = {
  gmail: ["জিমেইল", "जीमेल", "g mail", "google mail"],
  whatsapp: ["হোয়াটসঅ্যাপ", "হোয়াটসঅ্যাপে", "व्हाट्सएप", "व्हाट्सऐप", "wa", "whatsapp e"],
  youtube: ["ইউটিউব", "ইউটিউবে", "यूट्यूब", "यूट्यूब पर"],
  instagram: ["ইনস্টাগ্রাম", "ইনস্টাগ্রামে", "इंस्टाग्राम", "insta"],
  facebook: ["ফেসবুক", "ফেসবুকে", "फेसबुक", "fb"],
  googlesheets: ["google sheet", "গুগল শিট", "गूगल शीट", "sheets"],
  googlecalendar: ["calendar", "ক্যালেন্ডার", "कैलेंडर"],
  googledrive: ["drive", "গুগল ড্রাইভ", "गूगल ड्राइव"],
  slack: ["স্ল্যাক", "स्लैक"],
  shopify: ["শপিফাই", "शॉपिफाई"],
  razorpay: ["রেজরপে", "रेज़रपे", "रेजरपे"],
  linkedin: ["লিংকডইন", "लिंक्डइन"],
  telegram: ["টেলিগ্রাম", "टेलीग्राम"],
  zoom: ["জুম", "ज़ूम"],
  notion: ["নোশন", "नोशन"],
};

/** Work described without naming an app, and what fits it best. Words in en, hi, bn. */
const WORK: Array<{ words: RegExp; kind: SuggestionKind; id: string }> = [
  { words: /\bgstr?\b|জিএসটি|जीएसटी/i, kind: "coworker", id: "gst-accountant" },
  {
    words: /payment reminder|remind (?:customers|clients) to pay|udhaar|উধার|বাকি টাকা|बकाया|उधार वसूल/i,
    kind: "coworker",
    id: "payment-reminders",
  },
  {
    words:
      /\bpdf\b.*\b(?:word|docx|excel)\b|convert (?:this|the) (?:file|document)|পিডিএফ.*ওয়ার্ড|पीडीएफ.*वर्ड/i,
    kind: "mcp",
    id: "document-converter",
  },
  { words: /\btally\b|টালি|टैली/i, kind: "mcp", id: "tally-accounts" },
  { words: /\bgstin\b|pin ?code|ifsc|পিন কোড|पिन कोड/i, kind: "mcp", id: "india-lookups" },
  {
    words:
      /website (?:is )?(?:broken|slow|not loading)|site (?:is )?down|ওয়েবসাইট.*(?:চলছে না|খুলছে না)|वेबसाइट.*(?:नहीं खुल|धीमी)/i,
    kind: "mcp",
    id: "website-debugging",
  },
  { words: /\b(?:pull request|git repo|repository|commit)\b/i, kind: "app", id: "github" },
  {
    words: /schedule a meeting|book a meeting|set up a call|মিটিং (?:ঠিক|বুক)|मीटिंग (?:तय|बुक)/i,
    kind: "app",
    id: "googlecalendar",
  },
  {
    words: /\bspreadsheet\b|\bexcel sheet\b|স্প্রেডশিট|स्प्रेडशीट/i,
    kind: "app",
    id: "googlesheets",
  },
  {
    words:
      /email (?:all )?(?:my )?(?:customers|clients)|send (?:an )?emails? to|মেইল পাঠাও|ईमेल भेजो|e ?mail pathao/i,
    kind: "app",
    id: "gmail",
  },
  {
    words: /social media posts?|posts? for (?:my )?(?:shop|page)|সোশ্যাল মিডিয়া|सोशल मीडिया/i,
    kind: "coworker",
    id: "social-media-writer",
  },
  {
    words: /\b(?:stock|inventory)\b.*\b(?:low|reorder|count)\b|স্টক|स्टॉक/i,
    kind: "coworker",
    id: "inventory-planner",
  },
  {
    words: /\bhire\b|hiring|job (?:post|ad)|নিয়োগ|भर्ती/i,
    kind: "coworker",
    id: "hiring-partner",
  },
  {
    words: /meeting notes|minutes of (?:the )?meeting|মিটিংয়ের নোট|मीटिंग के नोट्स/i,
    kind: "coworker",
    id: "meeting-notes",
  },
  {
    words: /\bweather\b|আবহাওয়া|मौसम/i,
    kind: "api",
    id: "weatherapi",
  },
  {
    words: /exchange rate|dollar (?:to|in) (?:rupees|inr)|ডলারের দাম|डॉलर का भाव/i,
    kind: "api",
    id: "exchangerate",
  },
];

interface AppEntry {
  slug: string;
  name: string;
  rank: number;
  needsKey: boolean;
  /** Lower-case names to look for: the name, the slug and the aliases. */
  forms: string[];
}

let apps: AppEntry[] | null = null;

/** Apps whose names are ordinary words ("Canvas", "Exa", "Gong") only count with an alias. */
function appIndex(): AppEntry[] {
  apps ??= COMPOSIO_CATALOG.filter(([, name]) => name.length >= 4)
    .map(([slug, name, , , auth, rank]) => ({
      slug,
      name,
      rank: rank || 99_999,
      needsKey: auth === "api-key",
      forms: [name.toLowerCase(), ...(APP_ALIASES[slug] ?? [])],
    }))
    .sort((left, right) => left.rank - right.rank);
  return apps;
}

/**
 * App names that are also everyday words ("Make", "Reply", "Line", "Tally"): never a match on
 * their own name, only through an alias or a work rule.
 */
const PLAIN_WORDS = new Set(
  (
    "make reply line share post send check list plan start notes task tasks forms docs mail email " +
    "chat sheet table data help files file link links page pages team sales lead leads stock " +
    "write text call meet ask close open box square wave clear canvas drive zoom linear monday " +
    "excel calendar sheets apollo tally gong exa bit bolt base front loop pulse spike flow " +
    "segment signal stream sync track trello-board grow buffer focus notion people folk"
  ).split(" "),
);

/** Each name as a ready pattern: a whole word in Latin; inside a word in Indic scripts. */
const patterns = new Map<string, RegExp | null>();
/** True for Bangla, Hindi and other non-Latin letters. */
const NON_LATIN = /[\u0370-\uffff]/;
function named(text: string, form: string): boolean {
  if (form.length < 2) return false;
  // Bangla and Hindi add endings to a name (জিমেইলে, ফেসবুকে): the name is found inside.
  if (NON_LATIN.test(form)) return text.includes(form);
  let pattern = patterns.get(form);
  if (!pattern) {
    const escaped = form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    pattern = new RegExp(`(?<![\\p{L}\\p{M}])${escaped}(?![\\p{L}\\p{M}])`, "iu");
    patterns.set(form, pattern);
  }
  return pattern.test(text);
}

function nameOf(kind: SuggestionKind, id: string): string | null {
  if (kind === "app") return appIndex().find((app) => app.slug === id)?.name ?? null;
  if (kind === "coworker") return AGENT_CATALOG.find((agent) => agent.id === id)?.name ?? null;
  if (kind === "mcp") return CONNECTOR_PRESETS.find((preset) => preset.id === id)?.title ?? null;
  if (kind === "pack") return SKILL_PACKS.find((pack) => pack.id === id)?.title ?? null;
  return KNOWN_API_SERVICES.find((service) => service.id === id)?.provider ?? null;
}

export function suggestFor(message: string, context: SuggestContext = {}): Suggestion | null {
  const text = message.toLowerCase();
  const skip = (id: string) => context.have?.has(id) || context.muted?.has(id);
  // 1. An app named in the message (the best-ranked if several).
  for (const app of appIndex()) {
    if (skip(app.slug)) continue;
    const hit = app.forms.some((form, index) => {
      // The app's own name counts only when it is not also a plain English word.
      if (index === 0 && PLAIN_WORDS.has(form)) return false;
      return named(text, form);
    });
    if (hit) {
      return { kind: "app", id: app.slug, name: app.name, why: "named", needsKey: app.needsKey };
    }
  }
  // 2. The kind of work described.
  for (const rule of WORK) {
    if (skip(rule.id) || !rule.words.test(message)) continue;
    const name = nameOf(rule.kind, rule.id);
    if (!name) continue;
    const needsKey =
      rule.kind === "api" ||
      (rule.kind === "app" && Boolean(appIndex().find((app) => app.slug === rule.id)?.needsKey));
    return { kind: rule.kind, id: rule.id, name, why: "work", needsKey };
  }
  return null;
}
