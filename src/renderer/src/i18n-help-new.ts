/** Help: questions about the newest features (saved logins, own AI, profiles, Telegram…). */
export const helpNewEn = {
  helpQVault: "How do coworkers sign in to websites without seeing my password?",
  helpAVault:
    "Settings › Saved logins: save a website's login once, or import a CSV file from Chrome, Edge, Firefox, Bitwarden or 1Password. When a coworker reaches that site's sign-in page and asks you, the card shows Fill: one click types it into the page. The coworker never sees it, it never goes into the chat, and it is locked with your computer's own encryption.",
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
    "A trigger is what starts a routine by itself: a time of day, every few minutes, a new file in a folder, or another app calling it. Open Automate › Routines (a tab in the top bar), press New routine and choose it under Trigger. After you save, the picture of the routine shows the trigger at the top and each step under it. Run now starts it by hand any time.",
  helpQPlus: "Where are the model, effort and schedule buttons in the message box?",
  helpAPlus:
    "Press + (More options) at the left of the message box. It holds Add a file, Schedule, Choose AI and Team project. Choose AI shows the AI and its Effort under your words; choose it again to put them away. Sahkarmi remembers what you chose. Attach, speak and send always stay in view.",
  helpQHomeJobs: "Where did the ready-made tasks on Home go?",
  helpAHomeJobs:
    "Once you have chats, Home first shows the work you can carry on. Press Show ready-made tasks under it to see them again; Home remembers your choice.",
  helpQSettingsSearch: "How do I find a setting quickly?",
  helpASettingsSearch:
    "Type a word in the Search settings box at the top of Settings, for example telegram or storage. Press Enter to open the first match. Settings first shows the sections most people need; press Show all settings to see every section. Ctrl+K also finds any setting or place by name.",
  helpQHeadsUp: "What is the Early warnings card on Home?",
  helpAHeadsUp:
    "It warns you before a problem stops your work: little free space on the computer, an AI limit that is nearly used, or a device that is not working. Each one says what to do. Press Hide for today if you do not need it.",
  helpQHealth: "What is app health sharing?",
  helpAHealth:
    "A second, separate question after the daily count. If you say yes, Sahkarmi sends only numbers once a day: how many times the app opened and crashed, how long it took to open, which screens were opened, your system version, the app language and the memory size as a range. Never your chats, files, names, accounts or websites. Switch it off any time in Settings › About.",
  helpQApprovalDock: "Where do I answer a coworker's request for permission in a chat?",
  helpAApprovalDock:
    "Just above the message box. It shows the exact command or action, then Allow once and Do not allow. It stays in one place while the coworker keeps writing, so the buttons do not move. Every waiting request is also in Approvals in the left menu.",
  helpQPlaces: "Where did things move in the new look?",
  helpAPlaces:
    "The left menu has eight places, two in a row: Home, Coworkers, Work, Approvals, Automate, Insights, Connections and Library. Work and Automate have tabs in the top bar. Work has Board, Office, Team project, Workflows and Tasks; Automate has Schedules and Routines. All features, in the ⋯ menu beside the team, lists every feature. In a very small window, the places fold into a row of icons. Help and Settings are at the foot of the menu, and Ctrl+K finds any place, setting or command by name.",
  helpQDive: "What is Open Dive, and how do I start it?",
  helpADive:
    "With Open Dive you talk to a coworker while it sees your screen. Press Open Dive in the top bar, then speak or type. Ask what is on your screen, say “Open Approvals”, or ask it to click or type in the app in front of you; it asks first when it matters. Your screen goes to the coworker only during Open Dive. Press End when you are done.",
  helpQDiveLanguage: "Which language does Open Dive listen in, and how do I change it?",
  helpADiveLanguage:
    "The first time, Open Dive asks “What will you speak?” and offers the app's language. After that the card shows “Listening in” your language, with Change next to it to pick another. Open Dive hears 17 languages: English, Bangla, Hindi, Arabic, German, Spanish, French, Hebrew (early support, so speak in short sentences), Italian, Japanese, Korean, Dutch, Polish, Portuguese, Russian, Turkish and Chinese. It answers aloud in English, Bangla, Hindi and Chinese, and in text in the other languages for now. Each voice model downloads once, then listens on this computer.",
  helpQMuse: "How do I connect Meta Muse?",
  helpAMuse:
    "There are three ways, all in Settings. 1. AI & models › Meta Muse (Beta) uses your own Muse Code sign-in. Muse Code is Meta's separate program for computers, so signing in to Muse in a browser is not enough. Install Muse Code from Meta's page, open it once and sign in there, then come back and press Check again. 2. Your own AI › Paste your API key: paste a Meta API key and press Connect. Business and Enterprise accounts connect this way. 3. Your own AI also shows Muse Glimmer, Meta's open model that runs on this computer through Ollama or LM Studio. It needs a strong computer, and the card tells you if this one can run it.",
  helpQFitComputer: "Does Sahkarmi fit itself to my computer? Where do I change it?",
  helpAFitComputer:
    "Yes. Sahkarmi sets itself for this computer's memory, so your computer stays smooth. To see or change it, open Settings, press Show all settings, then Features › Speed and memory. The Performance level row says what Sahkarmi chose and why. Automatic (recommended) suits most people. Close other apps and more coworkers can work at once.",
  helpQChooseAi: "Which AI do I pick at the start, and how do I change it later?",
  helpAChooseAi:
    "The first time, Sahkarmi asks “Which AI should your coworkers use?”. The Free AI is ready now with no sign-in, so you can press Continue with the free AI and start. Or press Sign in to use your own Claude, ChatGPT or Gemini account, or More AIs for others. Change it any time in Settings › AI & models. For one coworker's chat, press + (More options) in the message box, then Choose AI.",
  helpQApprove: "How do I approve or refuse a coworker's request?",
  helpAApprove:
    "Before it runs a command or does something that sends, posts, pays or deletes, a coworker asks you. In the chat the request shows the exact command first, then Allow once and Do not allow. Allow once approves only that one action. Every waiting request is also in Approvals in the left menu, which shows how many wait.",
  helpQFreeLimit: "What is the limit card on Home?",
  helpAFreeLimit:
    "Each AI has a usage limit, and the free AI's limit starts again by itself. When an AI has used most of its limit, the Early warnings card on Home tells you, for example “OpenCode has used 90% of its limit” (OpenCode is the free AI built into Sahkarmi). Press See model usage to see how much is left, or Hide for today to put the card away. To keep big jobs going meanwhile, connect another AI in Settings › AI & models.",
  helpATalkTeam:
    "Press Support at the foot of the left menu for our Discord and Telegram, or use the Telegram and Discord links at the bottom of this Help. We read every message.",
};

export type HelpNewDictionary = Record<keyof typeof helpNewEn, string>;
