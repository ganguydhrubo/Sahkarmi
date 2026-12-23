import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GO_TO_VIEWS } from "./app-commands";
import { registerCommands } from "./commands";
import { matchBots, nameKey, type SpokenBot, understandSpoken } from "./spoken-request";

const BOTS: SpokenBot[] = [
  { id: "riya", name: "Riya Sen", role: "Sales" },
  { id: "amit", name: "Amit Das", role: "Accountant" },
  { id: "asha", name: "Asha", role: "Support" },
  { id: "priya-s", name: "Priya", role: "Sales" },
  { id: "priya-a", name: "Priya Roy", role: "Accounts" },
  { id: "rahul", name: "Rahul", role: "Designer" },
];

let remove: (() => void) | null = null;
beforeEach(() => {
  // The real screen list with its spoken aliases, as the app registers it.
  remove = registerCommands("test", () =>
    GO_TO_VIEWS.map((entry) => ({
      id: `go:${entry.view}`,
      labelKey: entry.label,
      breadcrumbKey: "cmdGroupGoTo" as const,
      aliases: entry.aliases,
      run: () => undefined,
    })),
  );
});
afterEach(() => remove?.());

type Expect =
  | { app: string }
  | { work: string; text?: string }
  | { stop: string }
  | { open: string }
  | { which: string[] }
  | { unknown: string }
  | "none";

/** 50 requests in English, Bangla and Hindi (B0 "Done when"). */
const CASES: Array<[string, Expect]> = [
  // App commands (no AI, no clicking).
  ["Open approvals", { app: "go:approvals" }],
  ["go to the board", { app: "go:board" }],
  ["open schedules", { app: "go:schedules" }],
  ["approvals kholo", { app: "go:approvals" }],
  ["Show approvals", { app: "go:approvals" }],
  ["Show me the approvals.", { app: "go:approvals" }],
  ["approvals dikhao", { app: "go:approvals" }],
  ["অ্যাপ্রুভাল দেখাও", { app: "go:approvals" }],
  ["Show the March invoice", "none"],
  ["Show settings of Excel", "none"],
  ["board kholo", { app: "go:board" }],
  ["অ্যাপ্রুভাল খোলো", { app: "go:approvals" }],
  ["বোর্ড খোলো", { app: "go:board" }],
  ["শিডিউল খোলো", { app: "go:schedules" }],
  ["अप्रूवल खोलो", { app: "go:approvals" }],
  ["बोर्ड खोलो", { app: "go:board" }],
  ["open home", { app: "go:home" }],
  ["टीम खोलो", { app: "go:coworker" }],
  // A coworker by name; two that fit are asked about.
  ["open Riya", { open: "riya" }],
  ["Rahul kholo", { open: "rahul" }],
  ["আশা খোলো", { open: "asha" }],
  ["open Priya", { which: ["priya-s", "priya-a"] }],
  // Give work.
  ["Tell Riya to make the sales report", { work: "riya", text: "make the sales report" }],
  ["ask Amit to check this file", { work: "amit", text: "check this file" }],
  ["ask the accountant to check the GST file", { work: "amit", text: "check the GST file" }],
  ["Riya ko bolo sales report banao", { work: "riya", text: "sales report banao" }],
  ["Asha se kaho customer ko reply karo", { work: "asha", text: "customer ko reply karo" }],
  ["Rahul ko bolo ki naya logo banao", { work: "rahul", text: "naya logo banao" }],
  ["रिया को बोलो सेल्स रिपोर्ट बनाओ", { work: "riya", text: "सेल्स रिपोर्ट बनाओ" }],
  ["अमित को बोलो फ़ाइल चेक करो", { work: "amit", text: "फ़ाइल चेक करो" }],
  ["রিয়াকে বলো সেলস রিপোর্ট বানাতে", { work: "riya", text: "সেলস রিপোর্ট বানাতে" }],
  ["অমিতকে বলো ফাইলটা দেখতে", { work: "amit", text: "ফাইলটা দেখতে" }],
  ["আশাকে বলুন গ্রাহককে উত্তর দিতে", { work: "asha", text: "গ্রাহককে উত্তর দিতে" }],
  ["রাহুলকে বলো নতুন লোগো বানাতে", { work: "rahul", text: "নতুন লোগো বানাতে" }],
  // Stop a coworker's task.
  ["stop Amit's task", { stop: "amit" }],
  ["cancel Riya's job", { stop: "riya" }],
  ["Amit ka kaam roko", { stop: "amit" }],
  ["रिया का काम रोको", { stop: "riya" }],
  ["অমিতের কাজ বন্ধ করো", { stop: "amit" }],
  ["রাহুলের কাজ থামাও", { stop: "rahul" }],
  // Two coworkers fit: a question, never a guess.
  ["Tell Priya to send the quote", { which: ["priya-s", "priya-a"] }],
  ["Priya ko bolo quote bhejo", { which: ["priya-s", "priya-a"] }],
  ["প্রিয়াকে বলো কোটেশন পাঠাতে", { which: ["priya-s", "priya-a"] }],
  ["stop Priya's task", { which: ["priya-s", "priya-a"] }],
  // A name nobody has: say so, do nothing.
  ["Tell Karan to call the bank", { unknown: "Karan" }],
  ["Neha ko bolo email bhejo", { unknown: "Neha" }],
  // Not understood: nothing runs (the AI or a question takes over).
  ["what is the weather like", "none"],
  ["hmm", "none"],
  ["আমি একটু ভাবি", "none"],
  ["open the window and make it nice", "none"],
];

describe("Open Dive: spoken requests (B0)", () => {
  it("has 50 requests in three languages", () => {
    expect(CASES).toHaveLength(50);
  });

  it("does the right thing for every request and never a wrong action", async () => {
    const wrong: string[] = [];
    for (const [said, expected] of CASES) {
      const got = await understandSpoken(said, BOTS);
      let ok = false;
      if (expected === "none") ok = got.kind === "none";
      else if ("app" in expected) ok = got.kind === "app" && got.id === expected.app;
      else if ("work" in expected)
        ok =
          got.kind === "work" &&
          got.botId === expected.work &&
          (expected.text === undefined || got.text === expected.text);
      else if ("open" in expected) ok = got.kind === "open-bot" && got.botId === expected.open;
      else if ("stop" in expected) ok = got.kind === "stop-task" && got.botId === expected.stop;
      else if ("which" in expected)
        ok =
          got.kind === "which" && got.choices.map((bot) => bot.id).join() === expected.which.join();
      else if ("unknown" in expected)
        ok = got.kind === "no-such-coworker" && got.name === expected.unknown;
      if (!ok) wrong.push(`${said} -> ${JSON.stringify(got)}`);
    }
    expect(wrong).toEqual([]);
  });

  it("matches names across scripts by sound", () => {
    expect(nameKey("Riya")).toBe(nameKey("রিয়া"));
    expect(nameKey("Riya")).toBe(nameKey("रिया"));
    expect(nameKey("Amit")).toBe(nameKey("অমিত"));
    expect(nameKey("Asha")).toBe(nameKey("আশা"));
    expect(nameKey("Priya")).toBe(nameKey("প্রিয়া"));
    expect(nameKey("Rahul")).toBe(nameKey("राहुल"));
    expect(matchBots("Rahul", BOTS).map((bot) => bot.id)).toEqual(["rahul"]);
    expect(matchBots("Rohit", BOTS)).toEqual([]);
  });
});
