/** Match words for connected apps, kept beside `composio-catalog.ts` (C0b point 10). */

/** App names as people write them in Hindi and Bangla, and common short forms. */
export const APP_ALIASES: Record<string, string[]> = {
  gmail: ["জিমেইল", "जीमेल", "g mail", "google mail"],
  whatsapp: ["হোয়াটসঅ্যাপ", "হোয়াটসঅ্যাপে", "व्हाट्सएप", "व्हाट्सऐप", "wa", "whatsapp e"],
  youtube: ["ইউটিউব", "ইউটিউবে", "यूट्यूब", "यूट्यूब पर"],
  instagram: ["ইনস্টাগ্রাম", "ইনস্টাগ্রামে", "इंस्टाग्राम", "insta"],
  facebook: ["ফেসবুক", "ফেসবুকে", "फेसबुक", "fb"],
  googlesheets: ["google sheet", "গুগল শিট", "गूगल शीट"],
  googlecalendar: ["my calendar", "ক্যালেন্ডার", "कैलेंडर"],
  googledrive: ["my drive", "গুগল ড্রাইভ", "गूगल ड्राइव"],
  slack: ["স্ল্যাক", "स्लैक"],
  shopify: ["শপিফাই", "शॉपिफाई"],
  razorpay: ["রেজরপে", "रेज़रपे", "रेजरपे"],
  linkedin: ["লিংকডইন", "लिंक्डइन"],
  telegram: ["টেলিগ্রাম", "टेलीग्राम"],
  zoom: ["জুম", "ज़ूम"],
  notion: ["নোশন", "नोशन"],
};

/** Sites a coworker opens in the browser for work a connected app does in one step. */
export const APP_SITES: ReadonlyArray<readonly [string, string]> = [
  ["docs.google.com/spreadsheets", "googlesheets"],
  ["sheets.google.com", "googlesheets"],
  ["docs.google.com/document", "googledocs"],
  ["docs.google.com/presentation", "googleslides"],
  ["drive.google.com", "googledrive"],
  ["mail.google.com", "gmail"],
  ["calendar.google.com", "googlecalendar"],
  ["outlook.live.com", "outlook"],
  ["outlook.office.com", "outlook"],
  ["app.slack.com", "slack"],
  ["notion.so", "notion"],
  ["trello.com", "trello"],
  ["app.asana.com", "asana"],
  ["airtable.com", "airtable"],
  ["app.hubspot.com", "hubspot"],
  ["admin.shopify.com", "shopify"],
  ["github.com", "github"],
  ["dropbox.com", "dropbox"],
  ["app.clickup.com", "clickup"],
  ["linear.app", "linear"],
];

/** Work that an app does best, for people who do not name the app. */
export const APP_WORK: Record<string, string[]> = {
  googlecalendar: ["schedule a meeting", "book a meeting", "set up a call"],
  googlesheets: ["spreadsheet of", "make a spreadsheet", "excel sheet"],
  gmail: [
    "email my customers",
    "email clients",
    "send an email to",
    "send emails to",
    "e mail pathao",
  ],
};

/**
 * App names that are also everyday words ("Make", "Reply", "Line", "Tally"): never a match on
 * their own name, only through an alias or a work rule.
 */
export const PLAIN_WORDS = new Set(
  (
    "make reply line share post send check list plan start notes task tasks forms docs mail email " +
    "chat sheet table data help files file link links page pages team sales lead leads stock " +
    "write text call meet ask close open box square wave clear canvas drive zoom linear monday " +
    "excel calendar sheets apollo tally gong exa bit bolt base front loop pulse spike flow " +
    "segment signal stream sync track trello-board grow buffer focus notion people folk " +
    "abstract captions curated cursor daily exist here keyword marketing motion outline parallel persona " +
    "pivot plain radar resend sender shortcut specific tidy wise writer amplitude basin beamer bench " +
    "blackboard bonsai bouncer breeze bubble canny cats certifier chaser clay clearout clover coda conductor " +
    "confluence consensus conveyor copper crisp dart deputy engage enigma enrich fathom feathery felt " +
    "float gamma gist granola greenhouse gusto harness harvest heartbeat hive hunter instantly iterate " +
    "iterable lever magnetic metaphor missive moco mural needle neon nutshell ordinal outline placid " +
    "polygon postman postmark postpone prisma ramp railway refiner render replicate runway sanity " +
    "seam sideshow surf templated temporal threads timely twenty twist unleash vibe"
  ).split(" "),
);
