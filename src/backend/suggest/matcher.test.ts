// @vitest-environment node
import { describe, expect, it } from "vitest";
import { workWords } from "../../shared/suggest-words";
import { suggestFor } from "./matcher";

/** As the app asks: with the words of the language the message is written in. */
const suggestIn = async (message: string, language = "en") =>
  suggestFor(message, { words: await workWords(language, message) });

const NAMING_AN_APP: Array<[string, string]> = [
  ["Send this to my Slack channel", "slack"],
  ["Post this offer on Instagram", "instagram"],
  ["Add these orders to Google Sheets", "googlesheets"],
  ["Check my Gmail for the invoice from Mehta", "gmail"],
  ["Upload the video to YouTube", "youtube"],
  ["Reply to the customers on WhatsApp", "whatsapp"],
  ["Create a Trello card for this", "trello"],
  ["Put the files in Dropbox", "dropbox"],
  ["List my Shopify orders from today", "shopify"],
  ["Make a Razorpay payment link for 500 rupees", "razorpay"],
  ["Share this on LinkedIn", "linkedin"],
  ["Add the meeting to Google Calendar", "googlecalendar"],
  ["gmail e mail pathao Rahul ke", "gmail"],
  ["জিমেইলে ইনভয়েসটা খুঁজে দাও", "gmail"],
  ["ফেসবুকে পোস্টটা দাও", "facebook"],
  ["ইউটিউবে ভিডিওটা আপলোড করো", "youtube"],
  ["यह ऑफर इंस्टाग्राम पर डालो", "instagram"],
  ["व्हाट्सएप पर ग्राहक को जवाब दो", "whatsapp"],
  ["Mailchimp se newsletter bhejo", "mailchimp"],
  ["HubSpot me naya lead add karo", "hubspot"],
];

const DESCRIBING_WORK: Array<[string, string]> = [
  ["Prepare my GST return for this month", "gst-accountant"],
  ["Remind customers to pay their dues", "payment-reminders"],
  ["Convert this PDF to Word", "document-converter"],
  ["Pull the sales numbers from Tally", "tally-accounts"],
  ["Check this GSTIN and the pin code", "india-lookups"],
  ["Our website is not loading since morning", "website-debugging"],
  ["Schedule a meeting with the supplier on Friday", "googlecalendar"],
  ["Make a spreadsheet of all the orders", "googlesheets"],
  ["Email all my customers about the Diwali sale", "gmail"],
  ["Write social media posts for my shop", "social-media-writer"],
  ["Stock of rice is low, plan the reorder", "inventory-planner"],
  ["I need to hire two delivery boys", "hiring-partner"],
  ["Write the meeting notes from today's call", "meeting-notes"],
  ["What is the weather in Kolkata tomorrow", "weatherapi"],
  ["What is the exchange rate of dollar to rupees", "exchangerate"],
  ["এই মাসের জিএসটি রিটার্ন তৈরি করো", "gst-accountant"],
  ["সোশ্যাল মিডিয়া পোস্ট লিখে দাও", "social-media-writer"],
  ["कल का मौसम बताओ", "weatherapi"],
  ["इस महीने का जीएसटी देखो", "gst-accountant"],
  ["ग्राहकों का उधार वसूल करने का रिमाइंडर भेजो", "payment-reminders"],
];

const NEEDING_NOTHING = [
  "Thank you, that looks good",
  "Make the summary shorter",
  "Write it in Bangla please",
  "What did we decide yesterday?",
  "Explain this in simple words",
  "Fix the spelling in the second line",
  "Who is working on the report?",
  "Start again from the top",
  "ok",
  "Can you make the tone more polite?",
  "ধন্যবাদ, ঠিক আছে",
  "আরেকটু ছোট করো",
  "এটা সহজ ভাষায় বুঝিয়ে দাও",
  "धन्यवाद, बढ़िया है",
  "इसे थोड़ा छोटा करो",
  "पहली लाइन फिर से लिखो",
  "accha theek hai",
  "Draw a simple canvas sketch of the logo idea",
  "We are on a linear path to the target",
  "See you on Monday",
];

describe("C0b: suggest the right app, skill, tool or coworker from the chat", () => {
  it("finds the app named in at least 90% of messages that name one", async () => {
    const wrong = [];
    for (const [message, id] of NAMING_AN_APP) {
      if ((await suggestIn(message))?.id !== id) wrong.push(message);
    }
    expect(wrong.length / NAMING_AN_APP.length).toBeLessThanOrEqual(0.1);
  });

  it("finds what fits described work in at least 90% of those messages", async () => {
    const wrong = [];
    for (const [message, id] of DESCRIBING_WORK) {
      if ((await suggestIn(message))?.id !== id) wrong.push(message);
    }
    expect(wrong.length / DESCRIBING_WORK.length).toBeLessThanOrEqual(0.1);
  });

  it("suggests nothing for at least 95% of messages that need nothing", async () => {
    const shown = [];
    for (const message of NEEDING_NOTHING) if (await suggestIn(message)) shown.push(message);
    expect(shown.length / NEEDING_NOTHING.length).toBeLessThanOrEqual(0.05);
  });

  it("never suggests what is already connected or was put off", () => {
    expect(suggestFor("Send this to my Slack channel", { have: new Set(["slack"]) })).toBeNull();
    expect(suggestFor("Prepare my GST return", { muted: new Set(["gst-accountant"]) })).toBeNull();
  });

  it("stays fast: under 20 ms a message", () => {
    suggestFor("warm up");
    const started = performance.now();
    for (const [message] of [...NAMING_AN_APP, ...DESCRIBING_WORK]) suggestFor(message);
    expect((performance.now() - started) / 40).toBeLessThan(20);
  });
});
