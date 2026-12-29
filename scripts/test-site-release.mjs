// Run the real injector in a private copy with local release responses only.
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const temp = mkdtempSync(join(root, "docs/website/Sahkarmi_Website_Review/baseline-release-"));
const read = (name) => readFileSync(join(temp, name), "utf8");
for (const name of [
  "website/index.html",
  "website/install.html",
  "website/download.html",
  "website/computer-use.html",
  "website/compare/meta-muse-alternative.html",
  "website/llms.txt",
  "scripts/inject-downloads.mjs",
  "scripts/site-release.mjs",
  "scripts/site-answers.mjs",
]) {
  mkdirSync(dirname(join(temp, name)), { recursive: true });
  copyFileSync(join(root, name), join(temp, name));
}
for (const dir of ["coworkers", "guides", "videos"]) mkdirSync(join(temp, "website", dir));
writeFileSync(
  join(temp, "fixture.mjs"),
  `
const fixture = (v, flags = {}) => ({
  ...flags, tag_name: 'v'+v, published_at:'2026-12-20',
  assets:['x64.exe','arm64.dmg','x64.dmg'].map(s=>({
    name:'Sahkarmi-'+v+'-'+s, size:123000000,
    browser_download_url:'https://example.invalid/v'+v+'/Sahkarmi-'+v+'-'+s
  }))
});
globalThis.fetch=async url=>{
  if (url.includes('/winget-pkgs/')) return {ok:false};
  if (!url.includes('/releases?')) throw Error('Unexpected request');
  return Response.json([fixture("9.9.9",{draft:true}),fixture("8.0.0",{prerelease:true}),
    {tag_name:'v7.0.0',assets:[]},fixture(process.argv[2])]);
};
await import('./scripts/inject-downloads.mjs');
`,
);
for (const version of ["0.41.0", "0.42.0", "0.42.1", "0.43.0", "0.41.0"]) {
  execFileSync(process.execPath, ["fixture.mjs", version], {
    cwd: temp,
    env: { ...process.env, EXPECTED_RELEASE_TAG: "", GITHUB_TOKEN: "" },
  });
  const home = read("website/index.html"),
    download = read("website/download.html"),
    plain = read("website/llms.txt");
  for (const page of [home, download, plain]) {
    assert.ok(page.replace(/<[^>]*>/g, "").includes("Latest version: " + version));
  }
  assert.ok(download.includes("current public release is <span data-release-version>" + version));
  for (const suffix of ["x64.exe", "arm64.dmg", "x64.dmg"])
    assert.ok(
      home.includes("https://example.invalid/v" + version + "/Sahkarmi-" + version + "-" + suffix),
    );
  const enabled = version !== "0.41.0";
  // Open Dive was in 0.42 only.
  const openDive = version.startsWith("0.42.");
  for (const html of [home, download]) {
    const block = html.match(/<section class="search-facts"[\s\S]*?<\/section>/)[0];
    assert.equal(block.match(/<li>/g).length, 6);
    assert.ok(
      plain.includes(
        block
          .replace(/<[^>]*>/g, " ")
          .replace(/\s+/g, " ")
          .replace(/ ([,.])/g, "$1")
          .trim(),
      ),
    );
    assert.equal(block.includes("Open Dive"), openDive);
    for (const text of ["connect Meta Muse", "calmer look", "computer’s memory"])
      assert.equal(block.includes(text), enabled);
  }
  assert.equal(read("website/computer-use.html").includes("Open Dive"), openDive);
  const muse = read("website/compare/meta-muse-alternative.html");
  for (const text of [
    "Meta Muse sign-in is in beta",
    "connect Meta Muse with an API key or run the local model",
  ])
    assert.equal(muse.includes(text), enabled);
  console.log(version, "passed");
}
