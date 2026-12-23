# Privacy

This is a plain summary of what the Sahkarmi app does with your data. The main policy is at
<https://sahkarmi.site/privacy.html>.

Sahkarmi runs on your computer. There is no Sahkarmi account and no Sahkarmi server that keeps
your chats or files.

## What is stored on your computer

- **App data**: `%APPDATA%\Sahkarmi` on Windows, `~/Library/Application Support/Sahkarmi` on
  macOS, `~/.config/Sahkarmi` on Linux. This holds your coworkers, mailbox and attachments,
  approvals, routines, settings, memory and knowledge bases, logs, and the built-in browser data.
- **Workspaces**: `Sahkarmi` in your home folder (`%USERPROFILE%\Sahkarmi` on Windows), with a
  folder per coworker, a `Shared` folder and `Downloads` for browser downloads.
- **Attachments** are copied into Sahkarmi's own storage, so they stay even if you move or delete
  the original. There is no size quota; Settings → Storage can delete old attachments.
- **Browser**: each coworker has its own browser profile (cookies and logins), unless you choose a
  shared profile. Sign-ins are kept for up to 30 days so they survive restarts.
- **Crash dumps** stay on your computer. They are not uploaded.
- **Chats** with each AI tool are saved by that tool in its own folder.

### Keys and sign-ins

- API keys (Anthropic, OpenAI, Gemini, Composio and API integrations) are encrypted with your
  operating system's secret storage (DPAPI on Windows).
- **If that encryption is not available**, keys and the Telegram bot token fall back to
  plain-text files that only your user account can read. Saved website logins and "your own AI"
  keys refuse to save instead.
- Claude: Sahkarmi has its own Claude sign-in, kept in its app-data folder and separate from Claude
  Code. The Claude program writes that sign-in; Sahkarmi does not hold the token itself.
- Codex: Sahkarmi shares the sign-in of the Codex program in your user folder.
- Gemini: the Google sign-in is kept by Google's Antigravity program in your user folder.
- If you save extra AI accounts, Sahkarmi keeps copies of their sign-in files in its app-data
  folder and swaps them in when you switch.
- Each AI tool only receives its own key, not the others'.

## What goes online

Sahkarmi only sends data out in these cases:

- **The AI you choose.** Your coworker's work goes to that provider, under its own terms: OpenAI
  through Codex, Anthropic through Claude, Google through Antigravity, OpenCode's free models, or
  your own AI endpoint. To check the free allowance, Sahkarmi sends a tiny test request to
  OpenCode. To show your Google email, Sahkarmi asks Google for it.
- **The built-in browser** loads whatever sites you or a coworker open.
- **Updates.** The app checks GitHub Releases for new versions, and npm for new versions of the
  AI tools, and downloads them by itself by default.
- **Things you set up**: AI tools downloaded when you click Connect, Telegram, Composio, MCP servers, your own API integrations, GitHub skill
  imports, voice and search models, and phone access through your own Tailscale. Each one only
  talks to its own service once you turn it on.
- **Links you click** open in your normal browser.
- **The sponsor file.** Once a day the app reads one small file from `sahkarmi.site`. It is a plain
  request with nothing about you in it. Today there is no such file and no sponsored line.

Local servers listen on this computer only (127.0.0.1).

### Anonymous usage data

From version 0.39 this is **on by default**. There is no question at first start. One switch,
**Settings → About → Send anonymous usage data**, turns all of it off. Off means nothing at all is
sent from that moment, and anything waiting to be sent is thrown away. If you said no when an
earlier version asked, it stays off after the update.

What is sent, to the same address as before (the project's Google Apps Script relay):

- **Daily count**, at most once a day: a random id for this install, the app version, how it was
  installed, whether it is a new install or its first day, the date and your time zone, plus a
  small summary: platform and OS version, memory range, app language, number of opens, start-up
  time, crash counts by kind, how often each app screen was opened, and the previous version.
- **Usage events**, in small batches while the app is open. Every batch carries the same random
  id, the app version, OS and build number, memory range, app language, time zone (used only to
  estimate the country) and how the app was installed. The events are:
  1. **app_opened**, **app_updated** (from which version to which version)
  2. **setup_step**: which setup step was shown, finished or skipped
  3. **provider_connected**: which AI provider was chosen (its fixed name) and free / plan / own key
  4. **message_sent**: a count, and the kinds of attachments (image, document, spreadsheet, other)
  5. **turn_completed**: success or failed, a failure code, total time, provider and model name,
     number of tool steps; **first_answer**, once each time the app is opened: how many seconds
     the first answer took to begin, and the provider name
  6. **token_usage**: input and output token numbers per provider and model
  7. **feature_used**: which app screen or feature was opened (a fixed name)
  8. **tool_used**: the kind of tool (command, file, browser, web, coworker, approval, tool) and
     whether it worked
  9. **limit_reached**: usage or credits, and whether you then tried again or changed the AI
  10. **unclean_exit** and **crash**: which part of the app and a reason code; for a crash also
      the process's exit code (a number) and a short name for it, such as "access-violation"
  11. **freeze**: the app or its window did not answer: which of the two, for how many seconds,
      and how many tasks were running
  12. **handson_opened** and **handson_first_action** (Open Dive): opened from the chat or the
      shortcut, on this computer or with your own key, and whether the first action was an
      instant command or a coworker step
  13. **resources**, once a day: average and peak processor % and memory MB of the app (rounded),
      and the app's start time
  14. **update_step**: an update was found, downloaded, installed or failed, with a reason from a
      fixed list, the way it was installed and, for a failed install, the installer's exit code
  15. **sponsor_shown**, **sponsor_clicked**, **sponsor_closed**: only if a sponsored line is
      shown (see below): the sponsor's id and which of three places it was in

**Sponsored lines.** Sahkarmi may one day show one line marked "Sponsored" on Home, Connections or
Help. The same line is shown to everyone on that day; it is never chosen from what you do, type or
own, and no advertising network is involved. A sponsor gets totals only. If you click, your browser
opens a page on `sahkarmi.site` that passes you on to the sponsor with a random number made for that
one click and kept nowhere. If you switch usage data off, nothing about it is counted.

What is **never** sent: chat text, prompts, replies, file names, folder paths, web addresses,
keys, passwords, account names, email addresses, coworker names, or anything else you typed,
named or opened. The app enforces this in one place (`src/backend/usage-events.ts`): each event
has a fixed list of fields, and each field can only be a number within a limit, true/false, a
version number, or a word from a fixed list. A value that does not fit is dropped. A model name
is sent only when it is on the app's own list of built-in models; any other model is sent as
"custom". Exact tool names are not sent, only the kind.

A batch that cannot be sent is dropped, not kept. Today usage data is sent only from the Windows
app.

The app has no other analytics, tracking or crash upload.

## What coworkers may do

Coworkers act on your computer. Payments, outside messages, publishing, deleting and other risky
steps wait for your OK by default. This depends on the AI tool asking first, and there is one
known gap: some Codex permission requests are granted for the session without asking you. See
[SECURITY.md](SECURITY.md) for details.

## Exports

- **Data export** makes a ZIP of coworker profiles, conversations, queues and attachments. It
  leaves out keys, browser cookies and workspace files. On Linux this export may not work.
- **Diagnostics export** holds versions, sign-in type, counts and update status. It has no chats,
  paths or tokens.
- **Workflow export** hides keys, card numbers and passwords.

## Deleting your data

- Deleting a coworker removes its messages, files, approvals, schedules, permissions and browser
  data. Its workspace folder is **not** deleted; remove it by hand.
- The Windows uninstaller asks before deleting the app-data folder (the default is to keep it). It
  never deletes the `Sahkarmi` folder in your home folder.
- There is no "delete everything" button, and no uninstall clean-up on macOS or Linux. To remove
  everything, quit Sahkarmi, uninstall it, and delete both folders listed above. See
  [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).
- The AI tools' own folders are not touched. Since there is no Sahkarmi cloud, nothing can be
  restored once you delete it, so back up first.

## Questions

Open a [GitHub issue](https://github.com/ganguydhrubo/sahakarmi/issues) or email
dhrubo@sahkarmi.site. Report security problems as described in [SECURITY.md](SECURITY.md).
