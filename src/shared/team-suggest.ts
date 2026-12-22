import type { AgentTemplate } from "./agent-catalog/types";

/**
 * C1, a team in 60 seconds: one line about the person's work ("I run a clothes shop and sell on
 * Instagram", "আমার একটা কোচিং সেন্টার আছে") becomes three coworkers from the Marketplace
 * catalog, picked on this PC without an AI, so it works before any AI is connected. Words in
 * Hindi and Bangla (both scripts and Roman) map to the catalog's English words first.
 */

/** Everyday words in Hindi and Bangla (and Hinglish) for the catalog's English words. */
const SAME_AS: Record<string, string[]> = {
  shop: ["dukaan", "dukan", "दुकान", "দোকান", "store", "retail"],
  sell: ["bechna", "bechte", "बेचना", "বিক্রি", "becho", "sales", "selling"],
  accounts: ["hisab", "hisaab", "हिसाब", "হিসাব", "khata", "खाता", "খাতা", "accounting", "books"],
  gst: ["जीएसटी", "জিএসটি", "tax", "taxes", "invoice", "bill", "बिल", "বিল"],
  customers: ["grahak", "ग्राहक", "গ্রাহক", "khoddar", "খদ্দের", "clients", "customer"],
  stock: ["maal", "माल", "মাল", "inventory", "godown", "गोदाम"],
  social: ["instagram", "facebook", "whatsapp", "youtube", "post", "reels"],
  school: ["coaching", "কোচিং", "कोचिंग", "tuition", "টিউশন", "ट्यूशन", "students", "teacher"],
  hiring: ["staff", "kormi", "কর্মী", "कर्मचारी", "recruit", "naukri", "नौकरी"],
  payment: ["paisa", "पैसा", "টাকা", "taka", "dues", "udhaar", "उधार", "বাকি"],
  research: ["khoj", "खोज", "খোঁজ", "market", "competitors"],
  write: ["likhna", "लिखना", "লেখা", "content", "blog", "articles"],
  translate: ["anuvad", "अनुवाद", "অনুবাদ", "language"],
  meeting: ["meetings", "मीटिंग", "মিটিং", "notes"],
};

const STOP = new Set([
  "i",
  "a",
  "an",
  "the",
  "my",
  "our",
  "and",
  "or",
  "for",
  "of",
  "in",
  "on",
  "to",
  "we",
  "is",
  "am",
  "are",
  "run",
  "have",
  "do",
  "with",
  "at",
  "from",
  "mera",
  "meri",
  "mere",
  "hai",
  "ek",
  "aur",
  "मेरा",
  "मेरी",
  "है",
  "एक",
  "और",
  "আমার",
  "একটা",
  "আছে",
  "এবং",
  "করি",
]);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((word) => word.length > 1 && !STOP.has(word));
}

/** The line's words, with everyday Hindi and Bangla words also given in the catalog's English. */
export function workWords(line: string): Set<string> {
  const found = new Set<string>();
  for (const word of words(line)) {
    found.add(word);
    for (const [english, others] of Object.entries(SAME_AS)) {
      if (word === english || others.includes(word)) found.add(english);
    }
  }
  return found;
}

function score(template: AgentTemplate, wanted: Set<string>): number {
  const name = new Set(words(`${template.name} ${template.role}`));
  const body = new Set(
    words(`${template.summary} ${template.jobFunctions.join(" ")} ${template.category}`),
  );
  let total = 0;
  for (const word of wanted) {
    // A word that names the job counts more than one in its description; plurals and stems match.
    const stem = (text: string) => (text.length > 5 ? text.slice(0, 6) : text);
    const hit = (set: Set<string>) =>
      [...set].some((other) => other === word || stem(other) === stem(word));
    if (hit(name)) total += 3;
    else if (hit(body)) total += 1;
  }
  return total;
}

/**
 * Three coworkers for the line, at most one per category so the team covers more of the work.
 * With nothing recognised, the featured coworkers come first (never an empty team).
 */
export function suggestTeam(
  line: string,
  catalog: readonly AgentTemplate[],
  count = 3,
): AgentTemplate[] {
  const wanted = workWords(line);
  const usable = catalog;
  const ranked = usable
    .map((template, index) => ({ template, index, score: score(template, wanted) }))
    .sort((left, right) => right.score - left.score || left.index - right.index);
  const picked: AgentTemplate[] = [];
  const categories = new Set<string>();
  for (const { template, score: points } of ranked) {
    if (points === 0 || categories.has(template.category)) continue;
    picked.push(template);
    categories.add(template.category);
    if (picked.length === count) return picked;
  }
  for (const template of usable.filter((item) => item.featured)) {
    if (picked.length === count) break;
    if (!picked.includes(template)) picked.push(template);
  }
  for (const template of usable) {
    if (picked.length === count) break;
    if (!picked.includes(template)) picked.push(template);
  }
  return picked;
}
