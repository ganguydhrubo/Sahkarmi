/**
 * Writes the two things a sponsor needs on our own site (A14 row 18):
 *   <out>/app/sponsors.json        the signed list the app reads once a day
 *   <out>/go/<sponsor id>/index.html   the short link that passes a click on
 *
 *   bun scripts/sign-sponsors.ts <list.json> <private key.pem> <out folder>
 *
 * The private key stays on the owner's laptop, outside every repo. See deploy/sponsors/README.md.
 */
import { createPrivateKey, createPublicKey, sign } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { openSignedList, SPONSOR_PUBLIC_KEY } from "../src/main/sponsor-service";

export function signedFile(payload: string, privateKeyPem: string): string {
  const bytes = Buffer.from(payload, "utf8");
  const signature = sign(null, bytes, createPrivateKey(privateKeyPem));
  return JSON.stringify({
    payload: bytes.toString("base64"),
    signature: signature.toString("base64"),
  });
}

/** A static page: it keeps only our own campaign words and the click's random number. */
export function goPage(target: string): string {
  const url = new URL(target);
  if (url.protocol !== "https:") throw new Error(`Only https links: ${target}`);
  const safe = JSON.stringify(url.href).replace(/</g, "\\u003c");
  const attribute = url.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Sahkarmi</title>
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="origin">
<script>
var to = new URL(${safe}), from = new URLSearchParams(location.search);
["utm_source", "utm_medium", "utm_campaign", "click_id"].forEach(function (name) {
  var value = from.get(name);
  if (value && /^[a-z0-9-]{1,40}$/.test(value)) to.searchParams.set(name, value);
});
location.replace(to.href);
</script>
<noscript><meta http-equiv="refresh" content="0;url=${attribute}"></noscript>
</head><body><a href="${attribute}" rel="sponsored nofollow">Continue</a></body></html>
`;
}

if (import.meta.main) {
  const [listFile, keyFile, out] = process.argv.slice(2);
  if (!listFile || !keyFile || !out) throw new Error("Use: <list.json> <private key.pem> <out>");
  const list = JSON.parse(readFileSync(listFile, "utf8")) as {
    sponsors: Array<{ id: string; target?: string }>;
  };
  const key = readFileSync(keyFile, "utf8");
  const pages = list.sponsors.map((one) => {
    if (!one.target) throw new Error(`"${one.id}" has no target.`);
    return { id: one.id, page: goPage(one.target) };
  });
  // The app never learns the target: it knows only the short link.
  const payload = JSON.stringify({
    ...list,
    sponsors: list.sponsors.map(({ target: _target, ...rest }) => rest),
  });
  const file = signedFile(payload, key);
  const made = createPublicKey(key).export({ type: "spki", format: "der" }).toString("base64");
  if (made !== SPONSOR_PUBLIC_KEY) throw new Error("This is not the key the app knows.");
  if (!openSignedList(file, SPONSOR_PUBLIC_KEY, new Date()))
    throw new Error("The app would refuse this list: check ids, texts, dates and the limits.");
  mkdirSync(join(out, "app"), { recursive: true });
  writeFileSync(join(out, "app", "sponsors.json"), file);
  for (const { id, page } of pages) {
    mkdirSync(join(out, "go", id), { recursive: true });
    writeFileSync(join(out, "go", id, "index.html"), page);
  }
  console.log(`Signed ${pages.length} sponsors into ${out}`);
}
