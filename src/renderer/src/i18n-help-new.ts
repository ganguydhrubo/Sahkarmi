/** Help: questions about the newest features (saved logins, own AI, profiles, Telegram…). */
export const helpNewEn = {
  helpQVault: "How do coworkers sign in to websites without seeing my password?",
  helpAVault:
    "Settings › Saved logins: save a website's login once, or import a CSV file from Chrome, Edge, Firefox, Bitwarden or 1Password. When a coworker reaches that site's sign-in page and asks you, the card shows Fill: one click types it into the page. The coworker never sees it, it never goes into the chat, and it is locked with Windows' own encryption.",
  helpQProfiles: "How do I keep each client's website logins apart?",
  helpAProfiles:
    "Settings › Browser profiles: make one profile for each client or business and choose which browser each coworker uses. Coworkers in one profile share its logins, so sign in once in any of their browsers. Other clients' logins never mix in. A coworker you do not put in a profile keeps its own browser, as before.",
  helpQOwnAi: "Can I use a model on my own computer, or my own API key?",
  helpAOwnAi:
    "Yes. Settings › Your own AI: press Look for AI on this computer to find Ollama or LM Studio, or add many other AI services (OpenRouter, Groq, DeepSeek and more) or your company's own server with your key. Then open a coworker's settings, choose OpenCode as the AI and pick one of those models. Keys are locked and only ever sent to this computer or over https://.",
  helpQTelegramMore: "What can I do from Telegram?",
  helpATelegramMore:
    "Write as in the app, or send photos, files and voice notes: the coworker gets them. Reply to one of its messages to ask about that message. /stop stops what the coworker is doing, /status shows who you are talking to and what waits for you, and the / button lists every command. Answers come with bold text, lists and links.",
  helpQDiagrams: "Can coworkers draw diagrams or write formulas?",
  helpADiagrams:
    "Yes. Ask for a flowchart, timeline, org chart or other diagram and it appears as a picture in the answer. Maths formulas appear written properly, not as code.",
  helpQKeepsGoing: "What if a coworker stops halfway, or will not stop?",
  helpAKeepsGoing:
    "If a coworker ends its turn while steps of its task are still open, Sahkarmi asks it to carry on. If it has not stopped 20 seconds after you press Stop, it is stopped for you. A tool (MCP server) that dropped is connected again by itself.",
  helpQWaiting: "Why is my message waiting in the queue?",
  helpAWaiting:
    "The queue shows the reason under a waiting message: the list is paused, an earlier task is still running, or the AI or a free working slot is not ready yet. It starts by itself as soon as it can.",
  helpQTrigger: "What is a trigger, and where is it?",
  helpATrigger:
    "A trigger is what starts a routine by itself: a time of day, every few minutes, a new file in a folder, or another app calling it. Open Automate, then Routines, press New routine and choose it under Trigger. After you save, the picture of the routine shows the trigger at the top and each step under it. Run now starts it by hand any time.",
  helpQPlus: "Where are the model, effort and schedule buttons in the message box?",
  helpAPlus:
    "Press the + at the left of the message box. They come up under your words. Press it again to put them away. Sahkarmi remembers what you chose. Attach, speak and send always stay in view.",
  helpQHomeJobs: "Where did the ready-made tasks on Home go?",
  helpAHomeJobs:
    "Once you have chats, Home first shows the work you can carry on. Press Show ready-made tasks under it to see them again; Home remembers your choice.",
  helpQSettingsSearch: "How do I find a setting quickly?",
  helpASettingsSearch:
    "Type a word in the search box at the top of Settings, for example telegram or storage. Press Enter to open the first match.",
  helpQHeadsUp: "What is the Early warnings card on Home?",
  helpAHeadsUp:
    "It warns you before a problem stops your work: little free space on the computer, an AI limit that is nearly used, or a device that is not working. Each one says what to do. Press Hide for today if you do not need it.",
  helpQHealth: "What is app health sharing?",
  helpAHealth:
    "A second, separate question after the daily count. If you say yes, Sahkarmi sends only numbers once a day: how many times the app opened and crashed, how long it took to open, which screens were opened, your system version, the app language and the memory size as a range. Never your chats, files, names, accounts or websites. Switch it off any time in Settings › About.",
  helpQApprovalDock: "Where do I answer a coworker's request for permission in a chat?",
  helpAApprovalDock:
    "Just above the message box. It stays in one place while the coworker keeps writing, so the buttons do not move. All waiting requests are also on the Approvals page.",
};

export type HelpNewDictionary = Record<keyof typeof helpNewEn, string>;
