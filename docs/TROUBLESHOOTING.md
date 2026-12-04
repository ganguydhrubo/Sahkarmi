# Troubleshooting Sahkarmi

## Sahkarmi says agent CLI setup is required

The free built-in AI (OpenCode) needs no setup. This message is about the paid providers, which
run through their own programs on your computer.

**Codex (ChatGPT).** Open PowerShell (Windows) or Terminal (macOS) and run `codex --version`.
If it is missing, click **Connect** for ChatGPT in Sahkarmi, which can download Codex for you, or
install it yourself:

- Windows: `npm install --global @openai/codex`
- macOS: `curl -fsSL https://chatgpt.com/codex/install.sh | sh`

Then run `codex login`, sign in with ChatGPT, fully quit Sahkarmi, and open it again.

**Claude.** Run `claude --version` to check the program. If it is missing, install it:

- Windows (PowerShell): `irm https://claude.ai/install.ps1 | iex`
- macOS: `curl -fsSL https://claude.ai/install.sh | bash`

Sahkarmi keeps its own Claude sign-in, apart from Claude Code. Sign in through
**Settings → AI and models → Connect**, then restart Sahkarmi.

If Codex is installed in a non-standard location, launch Sahkarmi with `SAHKARMI_CODEX_PATH` set to the
absolute Codex executable path.

For a non-standard Claude location, set `SAHKARMI_CLAUDE_PATH` to the absolute Claude executable path.

## A coworker cannot control the PC

PC control works on Windows and macOS only (not Linux). Each coworker asks once per app session
before it drives the desktop, and steps that send, pay, post or delete are asked again. Coworkers
never type into password fields, sign-in prompts or Sahkarmi's own window, by design.

- **Windows:** no system setting is needed. Approve the coworker's request in Sahkarmi, and check
  that the **Control this PC** permission is not set to deny.
- **macOS:** allow Sahkarmi in System Settings → Privacy & Security, under the items macOS asks
  for (usually Accessibility, and Screen Recording for screenshots).

If a step is waiting on a system prompt, answer it yourself. If a tool hands control back to you,
finish that step in the app or
plugin, then restart Sahkarmi. Sahkarmi does not bypass macOS prompts or plugin safety hand-offs.

## "Restart to update" does not update (Windows)

From 0.25.0, **Restart** closes Sahkarmi and a small helper installs the update once the app has
fully exited, then opens the new version by itself (about a minute). It runs as you, so Windows
never asks for administrator permission. If the install cannot finish, the old version opens
again and says why under the Restart button:

- **"A Sahkarmi file was still in use"**: usually antivirus checking the new files. The helper
  already retried three times. Restart the PC, open Sahkarmi and click Restart again.
- **"Windows or your antivirus blocked the installer"**: allow `Sahkarmi-<version>-x64.exe` in
  `%LOCALAPPDATA%\sahkarmi-updater\pending` in your antivirus, or download the installer from
  https://sahkarmi.site and run it.
- After two failed attempts, **Download update** hands the installer to your browser instead.

If you close Sahkarmi while an update is ready, it installs silently after the app has closed.

A copy installed with **Scoop** (or unpacked by hand) does not update itself: run
`scoop update sahkarmi`, or install with the installer from https://sahkarmi.site to get updates
inside the app. The Microsoft Store copy updates through the Store.

Versions before 0.25.0 could get stuck in a loop here: the installer started while the app was
still closing, a busy file made it stop with a hidden error box, and the next start found that
installer still running. Updating to 0.25.0 itself may still need one manual install from
https://sahkarmi.site on a PC that is already looping; later updates use the new helper.

**Settings → Export diagnostics** includes the updater log (`sahkarmi.log`, lines tagged
`updater`, including "last install result").

## Reset Sahkarmi

Quit Sahkarmi before moving data. To reset application state and the shared browser profile while
keeping workspaces, quit and move the app-data folder somewhere safe:

- Windows: `%APPDATA%\Sahkarmi`
- macOS:

```text
~/Library/Application Support/Sahkarmi
```

This also clears every coworker's browser sign-ins and Sahkarmi's own Claude sign-in. To reset
workspaces, sent files and downloads as well, also move the home folder
(`%USERPROFILE%\Sahkarmi` on Windows):

```text
~/Sahkarmi
```

Sahkarmi creates fresh folders on the next launch. Review and back up their contents first. Do not
move the `.codex` or `.claude` folders in your user folder unless you want to reset that tool's
own sign-in.

## Uninstall

On Windows, use Settings → Apps → Installed apps → Sahkarmi → Uninstall. The uninstaller asks
whether to delete app data; the default is to keep it. It never deletes `%USERPROFILE%\Sahkarmi`.
For a Scoop copy run `scoop uninstall sahkarmi`; a Store copy uninstalls from the Start menu.

On macOS (or `brew uninstall --cask sahkarmi` if you used Homebrew):

Quit Sahkarmi and remove `Sahkarmi.app` from Applications. If you also want to remove local Sahkarmi
data, follow the reset steps above. Agent CLIs and their data are independent and are not removed
with Sahkarmi.

## Report a problem

Use [GitHub Issues](https://github.com/ganguydhrubo/sahakarmi/issues) for reproducible bugs. Include
the Sahkarmi version, macOS version, Apple Silicon model, provider and CLI version, and minimal
steps to reproduce. On Windows, give the Windows version and where you installed from
(installer, Microsoft Store, Scoop or winget) in place of the Mac details. **Settings → Export
diagnostics** can help; read the file before you attach it. Never post keys or tokens, the
`.codex` or `.claude` folders, chats, private files or the Sahkarmi app-data folder.
