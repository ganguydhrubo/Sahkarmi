# Security

## Which versions get fixes

Only the latest release (and `main`) is supported. Fixes land on `main` and ship in the next
release. Older versions do not get backported fixes, so please update first.

## Reporting a problem

Please do **not** open a public issue for a security problem.

Email **sahkarmi.site@gmail.com** with the subject "Security". Private vulnerability reporting
is not turned on for this GitHub repository, so email is the private channel. Do not post
technical details anywhere public until a fix is out.

A good report has:

- the Sahkarmi version (or commit) and your operating system;
- what an attacker could do, and a realistic way it could happen;
- the smallest steps or proof of concept that show it;
- whether any sensitive data may already be exposed;
- a fix idea, if you have one.

Leave out anything that is not needed: other people's data, unrelated keys or tokens, chats and
private files.

We aim to reply within 7 days. We will agree on a fair time to fix the problem before anything
is made public.

## How Sahkarmi works, and what to expect

Sahkarmi runs on your own computer (Windows and macOS; Linux AppImages have shipped too). Its
coworkers act for you: they read and write files, run commands, use the network, drive the
built-in browser and, on Windows and macOS, can control the desktop. A coworker doing these
things is not, by itself, a vulnerability.

What stands between a coworker and risky actions is an approval system:

- Reading, research and normal browsing run without asking. Creating or changing files is free
  inside the coworker's own folder and the shared folder, and asked about elsewhere.
- Deleting, shell commands, desktop control, outside messages, publishing, payments, account
  changes and official forms are asked about by default. Messages, publishing, business actions,
  payments, account changes and forms can never be set to run without asking.
- Writes to AI tool and editor settings folders, git config and hooks, and reads of key or
  credential files are always asked about.
- After a coworker reads web or outside content, its next command, message or secret read in
  that turn is asked about, even in auto mode.

Limits you should know about:

- **Known gap:** when Codex sends a `item/permissions/requestApproval` request, Sahkarmi grants it
  for the session without asking you.
- Codex runs without its own operating-system sandbox; Sahkarmi's approvals are the check.
- Approvals depend on the AI tool asking first. Allow rules in a tool's own settings, or a model
  that misbehaves inside a category you already allowed, are not caught.
- Browser clicks are sorted into "payment", "form", "publish" and so on by the words on the
  button. This is a best guess, not a guarantee.
- If the operating system cannot encrypt secrets, API keys and the Telegram token fall back to
  plain-text files that only your user account can read. Saved website logins and "your own AI"
  keys refuse to save in that case.

## Boundaries we treat as security bugs

Please report any way around these:

- A web page in the built-in browser reaches Node.js, the app's bridge, managed attachments or
  the app's internal messages.
- The app's internal messages are accepted from anything other than the app's own window.
- An attachment id reaches a file outside Sahkarmi's attachment folders.
- A local server is reachable from another computer (they should listen on 127.0.0.1 only;
  phone access goes only through your own Tailscale, if you turn it on).
- One AI tool's process receives another provider's key.
- The diagnostics export contains tokens, chats or file paths.
- An approval rule above is skipped in a way not listed as a known limit.
