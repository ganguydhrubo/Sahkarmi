import { createSignal, onMount, Show } from "solid-js";
import { openDiveOn } from "../../../shared/open-dive";
import { FOUNDER } from "../founder";
import { t } from "../i18n";
import { language } from "../preferences";
import { Dialog } from "./ui/Dialog";
import { WHATS_NEW_042 } from "./whats-new-042";

export interface WhatsNewFeature {
  title: string;
  badge: string;
  desc: string;
  icon: string;
}

/** One entry per release that is worth a dialog; versions without one show nothing. */
export const RELEASE_FEATURES: Record<string, WhatsNewFeature[]> = {
  "0.41.0": [
    {
      icon: "🔑",
      badge: "Fixed",
      title: "Your own AI on a small plan now says so",
      desc: "A job too big for the plan's limit ends in seconds with one plain line and an Open AI settings button, instead of looping. Test key warns when a plan is too small. Groq thinking models work.",
    },
    {
      icon: "🔗",
      badge: "New",
      title: "Share Sahkarmi, and have a say in Pro",
      desc: "Home and Settings > About copy a personal link to pass on. When the maker asks, up to three short questions with choices appear, and a Sahkarmi Pro page lets you vote on extras and a fair price.",
    },
    {
      icon: "🧹",
      badge: "Fixed",
      title: "Cleaner screens, one Updates place",
      desc: "Model picker opens at full size, the Tab suggestion stays on one line, settings rows line up in every size, and updates live in one Updates place on the rail.",
    },
  ],
  "0.26.0": [
    {
      icon: "🧠",
      badge: "New",
      title: "You choose how much memory Sahkarmi uses",
      desc: "Settings > Features > Memory limit: pick 4 GB, 8 GB or any size. Live use, a forecast and a suggestion for this PC. Running work is never stopped.",
    },
    {
      icon: "🎯",
      badge: "New",
      title: "Assign tools to who should use them",
      desc: "Give APIs, apps, skills and MCP servers to a coworker, a workspace, the CEO or every coworker on an AI engine. See it all in Settings > Assignments.",
    },
    {
      icon: "🛠️",
      badge: "Fixed",
      title: 'Fewer "short of memory" waits, steadier apps and Antigravity',
      desc: "A working coworker is never held for memory. Antigravity runs even when an MCP server fails, and shows each account's email. Connected apps stay connected.",
    },
  ],
  "0.25.1": [
    {
      icon: "🔌",
      badge: "Fixed",
      title: "Claude coworkers use your connected apps",
      desc: "Notion, Gmail, GitHub and every app you connect in Marketplace now work with Claude coworkers too. Changes still ask for your approval.",
    },
    {
      icon: "⚡",
      badge: "Fixed",
      title: "Your messages start right away",
      desc: "What you type never waits for free memory. Only background work waits when the PC is busy.",
    },
  ],
  "0.25.0": [
    {
      icon: "🔄",
      badge: "Fixed",
      title: "Updates install in one restart",
      desc: "Restart to update closes Sahkarmi fully, installs, and opens the new version by itself. No admin prompt, no asking again. If antivirus blocks it, Sahkarmi tells you why.",
    },
    {
      icon: "👥",
      badge: "Faster",
      title: "Many coworkers at once, even on 8 GB",
      desc: "Up to 64 coworkers can work together. New ones wait for free memory instead of slowing the PC, and idle browser pages sleep when memory is low.",
    },
    {
      icon: "🛠️",
      badge: "Fixed",
      title: "Fewer failed chats",
      desc: "A Claude chat whose session was lost starts fresh and keeps your message, and one coworker's problem no longer stops the others.",
    },
  ],
  "0.24.0": [
    {
      icon: "🔌",
      badge: "New",
      title: "Connect any web API with just its key",
      desc: 'Marketplace → APIs: paste a key, Sahkarmi works out how the API works, tests it for real and turns it on when you say so. Then just ask, for example "tomorrow\'s weather in Kolkata".',
    },
    {
      icon: "🧠",
      badge: "Smarter",
      title: "New coworkers start on the top model",
      desc: "New coworkers use the most capable model of your AI (Codex Sol, Claude Opus). Coworkers you already set up keep theirs.",
    },
    {
      icon: "✅",
      badge: "Approvals",
      title: "Asked once, never in a loop",
      desc: "Say no once and the coworker's retries of that step are refused without asking again. Cards say plainly when a command does more than one thing.",
    },
    {
      icon: "⚡",
      badge: "Lighter",
      title: "Faster and lighter on memory",
      desc: "Only the AI tools you use start, idle sessions sleep and resume, and long chats stay smooth. See what uses space in Settings > Storage.",
    },
    {
      icon: "🧩",
      badge: "MCP",
      title: "MCP servers that just work",
      desc: "Test a server for real, get plain-word fixes, connect from GitHub, or let Sahkarmi install it after one approval. Tools like MoneyPrinterTurbo can become a Skill.",
    },
    {
      icon: "🔒",
      badge: "Safer",
      title: "Safer by default",
      desc: "Every command follows your approval rules, keys are encrypted with Windows, and each AI tool gets only its own key.",
    },
  ],
  "0.23.0": [
    {
      icon: "💬",
      badge: "Chat",
      title: "Talk to a coworker while it works",
      desc: "Type while a Codex or Claude coworker is busy and it reads your message at its next step and adjusts, without stopping the task. Other models still run it next.",
    },
    {
      icon: "📋",
      badge: "Composer",
      title: "Long pastes become a file",
      desc: "Paste more than 5,000 characters and it is attached as a text file, so the message box stays readable.",
    },
    {
      icon: "🔁",
      badge: "Backup model",
      title: "More plan limits switch to the backup model",
      desc: "When a Claude, Codex or OpenAI plan or credit runs out, the message moves to the free model so started work goes on.",
    },
    {
      icon: "🧩",
      badge: "MCP",
      title: "Missing MCP commands are flagged",
      desc: "Settings > MCP servers now warns when a server's command is not installed on this PC.",
    },
  ],
  "0.22.1": [
    {
      icon: "📤",
      badge: "Fix",
      title: "Export works again",
      desc: "The Export menu (and the model menu) in a chat now opens on top instead of hiding behind the task strip or the browser.",
    },
    {
      icon: "🌐",
      badge: "Browser",
      title: "Pages fit the browser",
      desc: "The page in the browser panel now always matches the panel's size, after resizing the window, changing text size or enlarging the browser.",
    },
  ],
  "0.22.0": [
    {
      icon: "✅",
      badge: "Approvals",
      title: "One approval per task",
      desc: "Approve a post or message once and the coworker finishes that task without asking again for every click. Deleting, payments and account changes still ask each time.",
    },
    {
      icon: "🔑",
      badge: "Claude",
      title: "Sahkarmi has its own Claude sign-in",
      desc: "Claude coworkers no longer get stuck in the queue. Sahkarmi keeps its Claude account apart from Claude Code: go to Settings > AI and models and click Connect next to Claude once.",
    },
    {
      icon: "🌐",
      badge: "Browser",
      title: "Every coworker has its own browser",
      desc: "Opening one coworker's browser never shows another's pages, and each keeps its own logins, now also after a restart. Approved posts go through even when Facebook redraws the page.",
    },
    {
      icon: "🖱️",
      badge: "Desktop",
      title: "Coworkers can use your PC",
      desc: "With your permission (Settings > Permissions > Control this PC), a coworker can open apps, click, type and read windows on your desktop. Never in password fields.",
    },
    {
      icon: "⚡",
      badge: "Speed",
      title: "Lighter and quieter",
      desc: "The window no longer repaints all the time, clicking into it no longer starts a burst of checks, and old copies of AI tools are removed by themselves.",
    },
  ],
  "0.21.2": [
    {
      icon: "🔁",
      badge: "Updates",
      title: "No more restart loop",
      desc: "If an update did not install, Sahkarmi now says so and tells you to choose Yes when Windows asks for permission. After two tries it gives you the installer to run yourself.",
    },
    {
      icon: "🚪",
      badge: "Updates",
      title: "Quiet on close",
      desc: "A failed update no longer asks for permission every time you close the app.",
    },
  ],
  "0.21.1": [
    {
      icon: "📊",
      badge: "Knowledge",
      title: "Cleaner spreadsheet passages",
      desc: "Empty Excel and CSV cells no longer leave “| | |” in search results. Your existing bases re-read their files on their own after this update.",
    },
    {
      icon: "📱",
      badge: "Telegram",
      title: "Pairing code you cannot miss",
      desc: "The /start code sits in its own highlighted box with a Copy button.",
    },
    {
      icon: "✨",
      badge: "Polish",
      title: "One look on every screen",
      desc: "Multi-Agent now matches the rest of the app in light and dark, and page text shares one width and spacing everywhere.",
    },
  ],
  "0.21.0": [
    {
      icon: "🧠",
      badge: "Knowledge",
      title: "Smarter search, if you want it",
      desc: "On the Knowledge page, download one small model (30 MB, MIT) once and searches match by meaning: “holiday rules” finds the leave policy.",
    },
    {
      icon: "💻",
      badge: "Local",
      title: "Still nothing leaves your computer",
      desc: "The model is a lookup table that runs inside the app. Nothing goes online, no native code, and it is unloaded again after ten idle minutes.",
    },
    {
      icon: "✂️",
      badge: "Search",
      title: "Word forms match",
      desc: "“registrations” finds “registration” and “running” finds “run”. Existing bases are upgraded on first open.",
    },
  ],
  "0.20.0": [
    {
      icon: "📚",
      badge: "Knowledge",
      title: "Knowledge Bases",
      desc: "Add your PDFs, Word, Excel, PowerPoint and text files on the new Knowledge page. They are indexed on this computer and never uploaded.",
    },
    {
      icon: "🔎",
      badge: "Answers",
      title: "Coworkers cite your documents",
      desc: "Every message is matched against your documents first. Replies quote the page as [S1]; click the pill to open the file.",
    },
    {
      icon: "🔐",
      badge: "Access",
      title: "You choose who may read what",
      desc: "Open a base to the whole workspace or only to chosen coworkers, or hide it while you organise it.",
    },
    {
      icon: "⚡",
      badge: "Light",
      title: "Nothing extra to download",
      desc: "Search uses SQLite full-text indexing built into the app, so the installer, start-up and memory stay as they were.",
    },
  ],
  "0.19.0": [
    {
      icon: "🏃",
      badge: "Autopilot",
      title: "Coworkers keep going",
      desc: 'A coworker that stops at a plan or asks "shall I continue?" is told to continue for you. Switch it off in Settings > Features.',
    },
    {
      icon: "📁",
      badge: "Sidebar",
      title: "Folders and branches",
      desc: "File coworkers into folders three levels deep, and branch any answer into a copy of the coworker to try another direction.",
    },
    {
      icon: "📝",
      badge: "Rules",
      title: "Instructions per coworker",
      desc: "Each coworker keeps its standing rules in AGENTS.md. Read and edit them in Settings; the coworker updates them when you ask it to remember something.",
    },
    {
      icon: "⚡",
      badge: "Speed",
      title: "Lighter browser work",
      desc: "Browser steps return a short status instead of a whole page, and you can change the model mid-turn for the next turn.",
    },
  ],
  "0.18.0": [
    {
      icon: "🧩",
      badge: "Team runs",
      title: "Team runs that really run",
      desc: "Each task goes to one of your coworkers. A run pauses for your approval and continues after a restart from the last finished step.",
    },
    {
      icon: "🪟",
      badge: "Windows",
      title: "A cleaner window",
      desc: "No menu bar pops up on Alt any more, copied chat text pastes as plain text, and quitting never hangs.",
    },
  ],
  "0.17.1": [
    {
      icon: "📝",
      badge: "Approvals",
      title: "Approvals you can understand",
      desc: "Every request now says what the coworker wants to do, why, on which site, what happens if you approve and what gets shared.",
    },
    {
      icon: "🧘",
      badge: "Fix",
      title: "A chat that stays still",
      desc: "The list of steps no longer opens and closes by itself while a coworker works. Click it whenever you want to look inside.",
    },
  ],
  "0.17.0": [
    {
      icon: "✅",
      badge: "Telegram",
      title: "Approve and reject from Telegram",
      desc: "Tap Approve or Reject in the notification. Sahkarmi updates at once, and so does the message when you decide on the computer.",
    },
    {
      icon: "👔",
      badge: "New",
      title: "A CEO for your workspace",
      desc: "Open a workspace's menu, choose Team and CEO. The CEO hands out work, collects results and reports to you. It decides approvals only if you allow it.",
    },
    {
      icon: "🌐",
      badge: "Browser",
      title: "Each coworker has its own browser",
      desc: "Sign-ins and pages stay with one coworker, and posting stops if the signed-in account is not the one you approved. Sites like WhatsApp Web may ask you to sign in once more.",
    },
    {
      icon: "🗑️",
      badge: "Fix",
      title: "Delete a workspace, and a steady approval screen",
      desc: "Workspaces can now be deleted safely, and approval cards no longer flicker or lose the note you are typing.",
    },
    {
      icon: "⚡",
      badge: "Faster",
      title: "Lighter, with fewer freezes",
      desc: "Unused pages sleep to free memory and wake when opened, still signed in. AI servers nobody is using stop too, and start again when needed.",
    },
  ],
  "0.7.3": [
    {
      icon: "✨",
      badge: "Look",
      title: "A proper opening",
      desc: "A short 3D reveal of the Sahkarmi mark when the app starts, and the chat answers the instant you press send.",
    },
    {
      icon: "🔓",
      badge: "Browser",
      title: "Google sign-in works in the coworker browser",
      desc: "One plain Chromium identity on every site and real sign-in popups: Google, Microsoft, Canva and other logins go through.",
    },
    {
      icon: "🖼️",
      badge: "Chat",
      title: "Coworker-made files show in the chat",
      desc: "Images, PDFs and documents a coworker creates appear under its reply, pictures inline.",
    },
    {
      icon: "📎",
      badge: "Chat",
      title: "Attached documents are read, not just named",
      desc: "PDF, Word, Excel, PowerPoint and text attachments are read into the conversation for every model; pictures go in as images where the model can see them.",
    },
  ],
  "0.7.2": [
    {
      icon: "🆓",
      badge: "New",
      title: "The free model rotates",
      desc: "OpenCode's free models each have a usage limit. When one stops answering, Sahkarmi skips it for an hour and sends your message again on the next free model by itself.",
    },
    {
      icon: "🩹",
      badge: "Fix",
      title: "First message no longer gets interrupted",
      desc: "Re-checking a signed-out Claude or ChatGPT used to mark another coworker's running turn as interrupted and leave it stuck. Fixed.",
    },
    {
      icon: "⏱️",
      badge: "Fix",
      title: "No more waiting for ever",
      desc: 'A coworker whose AI says nothing for 60 seconds now stops with a readable reason instead of showing "working" indefinitely.',
    },
  ],
  "0.7.1": [
    {
      icon: "🔍",
      badge: "New",
      title: "Search everything (Ctrl+K)",
      desc: "Find a coworker or any message in the workspace and jump straight to it. Ctrl+1–9 opens a coworker, Ctrl+N makes one, Ctrl+, opens Settings.",
    },
    {
      icon: "🛟",
      badge: "New",
      title: "Backup model",
      desc: "If a paid AI answers nothing or hits its quota, the coworker moves to the free model, tells you why, and sends your message again there.",
    },
    {
      icon: "↩️",
      badge: "New",
      title: "Undo delete, Send again",
      desc: "Deleting a coworker can be undone for 8 seconds, and a failed or stopped message has a Send again button.",
    },
    {
      icon: "🖥️",
      badge: "New",
      title: "Your size, your keys",
      desc: "Settings → General: Compact, Normal or Large interface; Enter or Ctrl+Enter to send. The window also opens where you left it.",
    },
    {
      icon: "⚡",
      badge: "Faster",
      title: "Ready before Google's agent",
      desc: "You can start working as soon as the quick providers are up; Antigravity finishes starting in the background.",
    },
  ],
  "0.6.3": [
    {
      icon: "🧭",
      badge: "Fix",
      title: "Honest provider status",
      desc: 'A provider that could not start says so (with the reason) instead of "Sign-in needed", and Update now is only offered for tools Sahkarmi can actually see.',
    },
  ],
  "0.6.2": [
    {
      icon: "🛠️",
      badge: "Fix",
      title: "Your AI tools are left alone",
      desc: "Sahkarmi no longer re-installs Claude Code or Codex in the background (that loop was breaking both). Only the built-in free runtime updates itself; Update now is still there for your own tools.",
    },
    {
      icon: "⏱️",
      badge: "Fix",
      title: "OpenCode no longer shows Not installed",
      desc: "A slow disk made the version check time out. It now waits long enough.",
    },
  ],
  "0.6.1": [
    {
      icon: "⏹️",
      badge: "Coworkers",
      title: "Stop really stops",
      desc: "Stopping a coworker no longer lets the old answer leak into the next one, and your next message starts straight away instead of waiting behind a paused queue.",
    },
    {
      icon: "🔄",
      badge: "Updates",
      title: "AI tool updates work on Windows",
      desc: "OpenCode and Codex updates no longer fail with a tar error when Git is installed.",
    },
    {
      icon: "🅖",
      badge: "Google Antigravity",
      title: "Clear message when Google's quota is over",
      desc: "Instead of a silent blank reply, the chat tells you the quota is used up and when it resets, so you can switch that coworker to the free model.",
    },
  ],
  "0.6.0": [
    {
      icon: "🅖",
      badge: "Google Antigravity",
      title: "One-click Google sign-in",
      desc: "Connect downloads Google's own Antigravity agent and opens the Google sign-in page in your browser, the same way Claude and Codex connect. No terminal window.",
    },
    {
      icon: "🔑",
      badge: "Google Antigravity",
      title: "API key also works",
      desc: "Paste a Google AI Studio key in Settings if you prefer not to sign in.",
    },
    {
      icon: "🧹",
      badge: "Removed",
      title: "Gemini CLI retired",
      desc: "Google moved individual use to Antigravity. Coworkers that used a Gemini model now use the free model; switch them to Google Antigravity when you are signed in.",
    },
  ],
};

/** The version whose news the owner has already closed (dialog or Home card). */
export const WHATS_NEW_SEEN_KEY = "sahkarmi_seen_release";

/** "0.42.0-rc.1" → "0.42.0": a test build shows its release's notes. */
function releaseOf(version: string): string {
  return version.split("-")[0] ?? version;
}

/** 0.42.0 is written in all 17 languages; older notes stay as they were (English). */
function featuresFor(version: string): WhatsNewFeature[] {
  const release = releaseOf(version);
  if (release === "0.42.0") {
    const say = WHATS_NEW_042[language()] ?? WHATS_NEW_042.en;
    const items = (say?.items ?? []).filter((item) => openDiveOn() || item.title !== "Open Dive");
    return items.map((item) => ({ ...item, badge: say?.badge ?? "" }));
  }
  return RELEASE_FEATURES[release] ?? [];
}

/**
 * Whether this version's news should show: only for someone updating. A new install has seen
 * no earlier version, so it is marked as seen quietly (first run shows the app itself).
 */
function newsDue(version: string): boolean {
  const seen = seenRelease();
  const release = releaseOf(version);
  if (seen === null) {
    try {
      localStorage.setItem(WHATS_NEW_SEEN_KEY, release);
    } catch {
      // Nothing to remember it in: show nothing.
    }
    return false;
  }
  return releaseOf(seen) !== release && featuresFor(version).length > 0;
}

function seenRelease(): string | null {
  try {
    return localStorage.getItem(WHATS_NEW_SEEN_KEY);
  } catch {
    return null;
  }
}

/** The app's line icons in the card, not emoji (B7); Open Dive is the top bar's phone. */
const CARD_ICONS: Record<string, string> = {
  "📞": "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
  "✨": "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8ZM19 3v4M17 5h4",
  "⚡": "M4 14a8 8 0 1 1 16 0M12 14l4-4M8 18h8",
};

function CardIcon(props: { emoji: string }) {
  const path = CARD_ICONS[props.emoji];
  if (!path) return <span aria-hidden="true">{props.emoji}</span>;
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      style={{ "vertical-align": "-2px" }}
    >
      <path d={path} />
    </svg>
  );
}

/**
 * Simple mode: the release news as one card in Home's Today shelf instead of a dialog. Shows
 * once per version that has news; "Got it" puts it away.
 */
export function WhatsNewCard(props: { version: string }) {
  const [open, setOpen] = createSignal(newsDue(props.version));
  const dismiss = () => {
    try {
      localStorage.setItem(WHATS_NEW_SEEN_KEY, releaseOf(props.version));
    } catch {
      // It shows again next time; nothing is lost.
    }
    setOpen(false);
  };
  return (
    <Show when={open()}>
      <section
        class="today-card today-whats-new"
        aria-label={t("todayWhatsNew", { version: releaseOf(props.version) })}
      >
        <strong>{t("todayWhatsNew", { version: releaseOf(props.version) })}</strong>
        <p class="whats-new-note">
          {t("founderWhatsNew")} <em>— {FOUNDER.name}</em>
        </p>
        <ul>
          {featuresFor(props.version).map((item) => (
            <li>
              <CardIcon emoji={item.icon} /> {item.title}
              <br />
              <small>{item.desc}</small>
            </li>
          ))}
        </ul>
        <button type="button" class="today-card-action" onClick={dismiss}>
          {t("todayGotIt")}
        </button>
      </section>
    </Show>
  );
}

export function WhatsNewDialog(props: {
  version: string;
  forceOpen?: boolean;
  onClose?: () => void;
}) {
  const [open, setOpen] = createSignal(false);
  const storageKey = WHATS_NEW_SEEN_KEY;

  onMount(() => {
    if (props.forceOpen) {
      setOpen(true);
      return;
    }
    if (newsDue(props.version)) setOpen(true);
  });

  const dismiss = () => {
    localStorage.setItem(storageKey, releaseOf(props.version));
    setOpen(false);
    props.onClose?.();
  };

  return (
    <Show when={open()}>
      <Dialog
        class="whats-new-dialog"
        backdropClass="whats-new-backdrop"
        icon={<span class="whats-new-mark">🎉</span>}
        title={t("whatsNewTitle")}
        subtitle={`v${releaseOf(props.version)}`}
        onClose={dismiss}
        foot={
          <button type="button" class="dlg-main" onClick={dismiss}>
            {t("whatsNewDismiss")}
          </button>
        }
      >
        <p class="whats-new-note">
          {t("founderWhatsNew")} <em>— {FOUNDER.name}</em>
        </p>
        {featuresFor(props.version).map((item) => (
          <div class="whats-new-item">
            <span class="whats-new-icon" aria-hidden="true">
              {item.icon}
            </span>
            <div>
              <div class="whats-new-item-head">
                <h4>{item.title}</h4>
                <span class="whats-new-badge">{item.badge}</span>
              </div>
              <p>{item.desc}</p>
            </div>
          </div>
        ))}
      </Dialog>
    </Show>
  );
}
