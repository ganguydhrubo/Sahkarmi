# Getting help

Sahkarmi is free for personal use and for small businesses, and its source is available to
read (see LICENSE). A very small team looks after it in their spare time, so help
is best effort.

## Where to ask

- **Bugs and feature ideas:** [GitHub Issues](https://github.com/ganguydhrubo/sahakarmi/issues).
  Please search first, and include your Sahkarmi version, your Windows or macOS version, and the
  steps that cause the problem. Setup questions are welcome there too.
- **Security problems:** do not open an issue. Follow [SECURITY.md](SECURITY.md).
- **Website:** <https://sahkarmi.site>.

## Common fixes

- The free built-in AI works with no login. Try it first to rule out a provider problem.
- For a paid AI, check that its program works. In PowerShell (Windows) or Terminal (macOS), run
  `codex --version` or `claude --version`.
- Sign in: run `codex login` for ChatGPT. For Claude, use **Settings → AI and models → Connect**
  in Sahkarmi.
- Then quit Sahkarmi fully and open it again.

Resetting, uninstalling and update problems are covered in
[docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## Building from source

Run `bun run codex:doctor` to check the Codex connection, and `bun run check` for the full test
run.

## Sharing logs safely

Share only the lines that matter, after reading them. Never post keys or tokens, private files,
chats, the `.codex` or `.claude` folders, the Sahkarmi app-data folder, or long error output you
have not checked.
