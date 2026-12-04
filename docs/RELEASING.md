# Releasing Sahkarmi

## Quick beta release (no signing certificates needed)

1. Make sure `package.json` `version` and a matching `## [x.y.z]` section in `CHANGELOG.md` agree.
2. Push a tag on `main`: `git tag vX.Y.Z && git push origin vX.Y.Z`
   (or GitHub → Releases → *Draft a new release* → new tag `vX.Y.Z` on `main` → *Publish*).
3. The **Release desktop** workflow (`release.yml`) builds the Windows x64 installer and publishes
   it to GitHub Releases. Its last step starts the **macOS build** workflow for the same tag.

The Windows installer is unsigned and shows a SmartScreen "More info → Run anyway" prompt.

## Mac (since 0.37.0, 28 Nov 2026)

`mac-build.yml` makes two DMGs, **Apple Silicon** (`-arm64.dmg`) and **Intel** (`-x64.dmg`), each on
a Mac machine of its own chip. Nobody on the team has a Mac, so the workflow is the tester:

1. `checks`: lint, typecheck and all tests on both chips.
2. `build`: DMG + ZIP, then `scripts/verify-macos-package.ts` (name, version, chip, bundled AI,
   fuses, launch) and `codesign --verify`.
3. `install-test` on macOS 15, macOS 26 and macOS 15 Intel (`scripts/mac/install-test.sh`): the DMG
   is marked as a browser download, opened, the app is dragged to Applications, opened, used
   (`scripts/mac/ui-tour.mjs`: language, welcome, Home, every main screen, one real job for the
   free AI), closed and opened again. Pictures and the log are kept as run artifacts.
4. `publish` (only when a release tag is given and everything above passed): attaches the DMGs,
   ZIPs, `latest-mac.yml` (both chips) and `SHA256SUMS-macos.txt` to the release and redeploys the
   website so its Mac buttons point at them.

Run it by hand: Actions → macOS build → Run workflow → `release_tag` = `v0.37.0`
(`gh workflow run mac-build.yml --ref main -f release_tag=vX.Y.Z`). A push to a `feat/mac-*` branch
builds and tests without publishing. A Mac failure never blocks the Windows release; the Mac
buttons then stay on the last release that has Mac files.

**Signing.** There is no Apple Developer ID yet, so the app is *ad-hoc signed* and not notarised
(`electron-builder.mac-unsigned.yml`). macOS holds back the first open of a downloaded copy; the
owner allows it once in System Settings → Privacy & Security → *Open Anyway*. Such a build cannot
replace itself, so the in-app update opens the new DMG in the browser instead.

**Homebrew.** The tap `ganguydhrubo/homebrew-sahkarmi` checks twice an hour for a release with Mac
files, installs the new cask on Mac machines, and only then saves it:
`brew install --cask ganguydhrubo/sahkarmi/sahkarmi`.

## Signed macOS releases (later)

With an Apple Developer ID, add these repository secrets (Settings → Secrets and variables →
Actions): `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`,
`APPLE_TEAM_ID`, and build with `electron-builder.yml` instead of the unsigned config. The rest of
this file below describes that signed flow.

---

# Releasing Sahkarmi

Sahkarmi updates are published through GitHub Releases and installed with `electron-updater`.
The real flow today is the Windows one under "Publish a version". The first part below is only for
later, when an Apple Developer ID exists.

## Signed macOS later: one-time setup

Create the `release` environment in `ganguydhrubo/sahakarmi`, then add these environment secrets:

- `CSC_LINK` and `CSC_KEY_PASSWORD`: the Developer ID certificate and its password.
- `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` and `APPLE_TEAM_ID`: used for notarisation.

None of these exist yet, so Mac builds stay ad-hoc signed (see the Mac section above). A first
signed release would then be tagged like this:

```bash
git tag -a v0.1.0 -m "Sahkarmi v0.1.0"
git push origin v0.1.0
```

## Publish a version

1. Pick the bump: `bun run release:patch`, `release:minor` or `release:major`. It moves the
   `Unreleased` notes in `CHANGELOG.md` under a new dated `## [x.y.z]` heading and updates
   `package.json`. The two must name the same version.
2. Commit the change as `release: prepare vX.Y.Z` and push `main`.
3. Run `bun run release:preflight` and fix anything it reports.
4. Make an annotated tag on `main` and push it:

```bash
git tag -a vX.Y.Z -m "Sahkarmi vX.Y.Z"
git push origin vX.Y.Z
```

Drafting a new release on GitHub with a new tag on `main` does the same thing.

## What the tag starts

Pushing the tag runs **Release desktop** (`release.yml`). It:

- stops unless the tag is on `main` and matches both `package.json` and `CHANGELOG.md`;
- runs lint, typecheck and the tests;
- builds the Windows x64 NSIS installer;
- signs it with SignPath when `SIGNPATH_API_TOKEN` and `SIGNPATH_ORGANIZATION_ID` are set,
  and otherwise ships it unsigned (SmartScreen then shows "More info → Run anyway");
- checks the package and that `latest.yml` matches the installer;
- writes SHA-256 checksums, an SPDX SBOM and a build-provenance attestation;
- publishes the GitHub Release (not a draft) and marks it latest;
- redeploys the website (`pages.yml`) and starts `mac-build.yml` for the same tag;
- sends the version to winget as `Sahkarmi.Sahkarmi` when `WINGET_TOKEN` is set.

The checksums and attestation show which workflow built a file. They do not remove the unsigned
publisher warning. Anyone can check a download with
`gh attestation verify <file> --repo ganguydhrubo/sahakarmi`.

Installed Sahkarmi builds check for updates shortly after launch and every four hours. Updates are
downloaded by themselves by default (the `app_updates` permission starts at automatic), and the
new version is installed when the user clicks Restart or quits the app. Microsoft Store, Scoop and
hand-unpacked copies do not update themselves.

> Owner check: the current code checks 12 seconds after launch and then every 15 minutes (plus on
> wake and window focus), not every four hours.

If a release is bad, ship a newer patch. Never swap the files of a version that is already out.

## Before you tag

1. `bun run release:preflight` is clean and the working tree has no stray changes.
2. In a clean clone, `bun install --frozen-lockfile` and `bun run check` both pass.
3. `bun run package:win:verify` passes, and the unpacked app opens.
4. run `bun run package:verify` and launch the generated `dist/mac-arm64/Sahkarmi.app`;
5. Windows CI is green on `main`. Tag only after that.
6. Try by hand: first-run setup, a streamed chat, queues, attachments, coworkers messaging each
   other, browser control, compaction and the update popover.
7. `CHANGELOG.md` says what changed in this version.

Step 4 is for a local Mac only; without one, `mac-build.yml` does the Mac checks.

### Desktop checks and the marketing website

The root Biome configuration covers the desktop app and release tooling. The standalone `website/` marketing page is deployed by `.github/workflows/pages.yml` and is excluded from desktop lint so its HTML rules do not block installer releases. Website accessibility checks should run in the website workflow.
