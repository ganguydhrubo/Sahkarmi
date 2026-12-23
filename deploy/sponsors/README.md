# Sponsored line

Off until the signed file is on `sahkarmi.site`. Nothing here is published by itself.

1. Copy `sponsors.example.json` to a folder outside the repo and write the real sponsors: `id`
   (small letters, digits, dashes), `target` (https), `text` in the 17 languages (90 letters at
   most), and if wanted `button`, `places` (home, connections, help), `countries`, `languages`,
   `from`, `to`, `perDay`. Set `issued` and `expires`: after `expires` the app shows nothing.
2. `bun scripts/sign-sponsors.ts <list.json> <private key.pem> <out folder>`
3. Put `app/sponsors.json` and the `go/` folders on the site. Copies of the app show the line
   within a day.

Switch off: take `app/sponsors.json` off the site. Copies stop within a day.

One sponsor is shown a day, in turn, the same for everyone. Counted: `sponsor_shown`,
`sponsor_clicked`, `sponsor_closed`, each with `sponsor` and `place` only.
