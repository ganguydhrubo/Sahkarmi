# Contributing

Thanks for helping with Sahkarmi. Small pull requests that do one thing, with a clear note on how
you checked them, are the easiest to review and merge.

## Issues

- Search the open and closed issues first.
- Security problems go through [SECURITY.md](SECURITY.md), never a public issue.
- Remove keys, tokens, private paths, chats and personal data from anything you paste.
- For a bug, give: the Sahkarmi version, your Windows or macOS version (and Mac chip), how you
  installed it, the AI provider and its program version, and the steps to make it happen.

## Set up

```bash
git clone https://github.com/ganguydhrubo/sahakarmi.git
cd sahakarmi
bun install --frozen-lockfile
bun run fetch:opencode
bun run check
bun run dev
```

Tool versions are fixed in `package.json` (Bun 1.3.11, TypeScript 5.9, Vite 7, Biome). Please ask
in an issue before adding ESLint, Prettier, another state library or a UI kit.

## Pull requests

1. Branch from `main` and keep the change to one topic.
2. Add or update tests when behaviour changes or a bug is fixed.
3. Run `bun run check` and make sure it passes.
4. In the description, say what users will notice, what could go wrong, and what you tested by
   hand.

Never commit build output (`out`, `dist`, coverage), browser profiles, app data, AI tool state,
`.env` files, keys, real chats or user attachments.

## Security rules your change must keep

These have tests. Keep them passing, and add tests if you touch them:

- The app window stays sandboxed and isolated, with its navigation rules, and accepts internal
  messages only from itself.
- Attachments keep their real-path, file type, size and protocol checks.
- Queues stay in order, do not run twice, recover after a crash, and save files safely.
- Web pages in the built-in browser get no preload script and no `window.sahkarmi`.
- Secrets stay hidden in logs and exports, and child processes are cleaned up.

Coworkers act on the user's computer, and risky actions wait for the user's approval. If your
change adds a new permission, network connection or local server, explain the risk in the pull
request and how the approval rules still apply.

## Dependencies

Prefer what the platform and the existing packages already give you. A new runtime package must
remove more work than it adds, have a compatible open-source licence, and be explained in the
pull request. Keep versions pinned, and do upgrades in their own pull request with a full check.

## Licence

By sending a contribution you confirm it is your own work (or you have the right to send it), and
you agree it is licensed under Apache-2.0. Do not add copied UI assets, closed-source code,
private plugin binaries or anything with an unclear licence.
