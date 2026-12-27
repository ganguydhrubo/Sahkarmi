import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { checkAsarContents } from "./package-contents";
import { storeManifestFaults } from "./store-manifest";

/** Opens the Store package itself, as Microsoft gets it: whose it is, its version, what is in it. */
const folder = resolve(process.argv[2] ?? "dist");
const packages = (await readdir(folder)).filter((name) => name.endsWith(".appx"));
if (packages.length !== 1) throw new Error(`Wanted one Store package, found ${packages.length}.`);

const { version } = JSON.parse(await readFile("package.json", "utf8")) as { version: string };
const settings = await readFile("electron-builder.appx.yml", "utf8");
const setting = (name: string) =>
  new RegExp(`^ {2}${name}: (.+)$`, "m").exec(settings)?.[1]?.trim() ?? "";

const open = await mkdtemp(join(tmpdir(), "sahkarmi-store-"));
try {
  // Windows' own tar reads the package's large ZIP form.
  const tar = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe");
  await promisify(execFile)(tar, ["-xf", join(folder, packages[0]), "-C", open]);
  const manifest = await readFile(join(open, "AppxManifest.xml"), "utf8");
  const faults = storeManifestFaults(manifest, {
    version,
    name: setting("identityName"),
    publisher: setting("publisher"),
  });
  if (faults.length > 0) throw new Error(`The Store package is wrong: ${faults.join("; ")}`);
  const resources = join(open, "app", "resources");
  checkAsarContents(join(resources, "app.asar"));
  for (const file of ["../Sahkarmi.exe", "bin/opencode.exe", "icons/icon.ico"]) {
    const { length } = await readFile(join(resources, file));
    if (length === 0) throw new Error(`Empty in the Store package: ${file}`);
  }
  console.log(`${packages[0]}: identity, version ${version} and contents are right.`);
} finally {
  await rm(open, { recursive: true, force: true });
}
