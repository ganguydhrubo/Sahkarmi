// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, sep } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Black-box tests: the verifier is run as a child process against fixture bundles in a temp
// folder. No fixture ever gets as far as the fuse or launch checks, so nothing is started.
const VERIFIER = join(import.meta.dirname, "verify-macos-package.ts");
const onMac = process.platform === "darwin";

let sandbox = "";

beforeEach(() => {
  sandbox = mkdtempSync(join(tmpdir(), "verify-mac-spec-"));
  mkdirSync(join(sandbox, "home"));
  mkdirSync(join(sandbox, "tmp"));
  writeFileSync(join(sandbox, "package.json"), JSON.stringify({ version: "7.8.9" }));
});

afterEach(() => {
  rmSync(sandbox, { recursive: true, force: true });
});

function write(relative: string, contents: string): void {
  const target = join(sandbox, relative);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, contents);
}

const BUNDLE_FILES = [
  "Contents/MacOS/Sahkarmi",
  "Contents/Resources/app.asar",
  "Contents/Resources/icon.icns",
  "Contents/Resources/licenses/Electron-LICENSE",
  "Contents/Resources/licenses/LICENSES.chromium.html",
];

function fakeBundle(bundle: string, leaveOut?: string): void {
  for (const file of BUNDLE_FILES) {
    if (file !== leaveOut) write(join(bundle, file), "placeholder");
  }
}

type PlistValues = Record<string, string | undefined>;

function goodPlist(): PlistValues {
  return {
    CFBundleDisplayName: "Sahkarmi",
    CFBundleExecutable: "Sahkarmi",
    CFBundleIdentifier: "in.sahkarmi.desktop",
    CFBundleIconFile: "icon.icns",
    LSMinimumSystemVersion: "12.0",
    CFBundleShortVersionString: "7.8.9",
  };
}

function writePlist(bundle: string, values: PlistValues, withIntegrity = true): void {
  const entries = Object.entries(values)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `<key>${key}</key><string>${value}</string>`);
  if (withIntegrity) {
    entries.push(
      "<key>ElectronAsarIntegrity</key><dict><key>Resources/app.asar</key><dict>" +
        "<key>algorithm</key><string>SHA256</string><key>hash</key><string>00</string></dict></dict>",
    );
  }
  write(
    join(bundle, "Contents/Info.plist"),
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n' +
      `<plist version="1.0"><dict>${entries.join("")}</dict></plist>\n`,
  );
}

function runVerifier(...args: string[]) {
  const scratch = join(sandbox, "tmp");
  const home = join(sandbox, "home");
  const result = spawnSync("bun", [VERIFIER, ...args], {
    cwd: sandbox,
    encoding: "utf8",
    env: {
      ...process.env,
      HOME: home,
      USERPROFILE: home,
      APPDATA: home,
      LOCALAPPDATA: home,
      TEMP: scratch,
      TMP: scratch,
      TMPDIR: scratch,
    },
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function expectRefusal(result: ReturnType<typeof runVerifier>, text: string): void {
  expect(result.status).not.toBeNull();
  expect(result.status).not.toBe(0);
  expect(result.stderr).toContain(text);
  expect(result.stdout).not.toContain("Verified");
}

describe("verify-macos-package: argument handling", () => {
  it("looks for the default bundle for the current chip when no arguments are given", () => {
    const expected =
      process.arch === "x64"
        ? `dist${sep}mac${sep}Sahkarmi.app`
        : `dist${sep}mac-arm64${sep}Sahkarmi.app`;
    expectRefusal(runVerifier(), expected);
  });

  it("uses the bundle path given as the first argument", () => {
    expectRefusal(runVerifier("elsewhere/Custom.app", "arm64"), `elsewhere${sep}Custom.app`);
  });

  it("refuses a bundle folder that does not exist", () => {
    const result = runVerifier("no-such/Sahkarmi.app", "x64");
    expectRefusal(result, "no-such");
    expect(result.stderr).toMatch(/ENOENT|no such file/i);
  });
});

describe("verify-macos-package: required bundle files", () => {
  const cases: Array<[string, string]> = [
    ["the main executable", "Contents/MacOS/Sahkarmi"],
    ["the app archive", "Contents/Resources/app.asar"],
    ["the application icon", "Contents/Resources/icon.icns"],
    ["the Electron licence", "Contents/Resources/licenses/Electron-LICENSE"],
    ["the Chromium licences", "Contents/Resources/licenses/LICENSES.chromium.html"],
  ];

  for (const [label, file] of cases) {
    it(`refuses a bundle without ${label}`, () => {
      fakeBundle("Pack/Sahkarmi.app", file);
      const lastPart = file.split("/").at(-1) ?? file;
      expectRefusal(runVerifier("Pack/Sahkarmi.app", "arm64"), lastPart);
    });
  }

  it.skipIf(onMac)("cannot read the bundle's Info.plist away from a Mac", () => {
    fakeBundle("Pack/Sahkarmi.app");
    writePlist("Pack/Sahkarmi.app", goodPlist());
    expectRefusal(runVerifier("Pack/Sahkarmi.app", "arm64"), "plutil");
  });
});

describe("verify-macos-package: Info.plist checks (Mac only)", () => {
  const plistCases: Array<[string, PlistValues, string]> = [
    [
      "a wrong display name",
      { ...goodPlist(), CFBundleDisplayName: "Other" },
      "Unexpected display name: Other (expected Sahkarmi)",
    ],
    [
      "a wrong executable name",
      { ...goodPlist(), CFBundleExecutable: "Runner" },
      "Unexpected executable name: Runner (expected Sahkarmi)",
    ],
    [
      "a wrong bundle identifier",
      { ...goodPlist(), CFBundleIdentifier: "com.example.app" },
      "Unexpected bundle identifier: com.example.app (expected in.sahkarmi.desktop)",
    ],
    [
      "a wrong icon file",
      { ...goodPlist(), CFBundleIconFile: "other.icns" },
      "Unexpected application icon: other.icns (expected icon.icns)",
    ],
    [
      "a different minimum macOS",
      { ...goodPlist(), LSMinimumSystemVersion: "11.0" },
      "Unexpected minimum macOS version: 11.0 (expected 12.0)",
    ],
    [
      "a missing minimum macOS",
      { ...goodPlist(), LSMinimumSystemVersion: undefined },
      "Unexpected minimum macOS version: undefined (expected 12.0)",
    ],
    [
      "a version that differs from package.json",
      { ...goodPlist(), CFBundleShortVersionString: "1.0.0" },
      "Unexpected application version: 1.0.0 (expected 7.8.9)",
    ],
  ];

  for (const [label, values, message] of plistCases) {
    it.skipIf(!onMac)(`refuses ${label}`, () => {
      fakeBundle("Pack/Sahkarmi.app");
      writePlist("Pack/Sahkarmi.app", values);
      expectRefusal(runVerifier("Pack/Sahkarmi.app", "arm64"), message);
    });
  }

  it.skipIf(!onMac)("refuses a bundle without ASAR integrity metadata", () => {
    fakeBundle("Pack/Sahkarmi.app");
    writePlist("Pack/Sahkarmi.app", goodPlist(), false);
    expectRefusal(runVerifier("Pack/Sahkarmi.app", "arm64"), "ASAR integrity metadata is missing.");
  });

  it.skipIf(!onMac)("refuses an Apple Silicon check when the executable is not arm64", () => {
    fakeBundle("Pack/Sahkarmi.app");
    writePlist("Pack/Sahkarmi.app", goodPlist());
    expectRefusal(runVerifier("Pack/Sahkarmi.app", "arm64"), "Expected a arm64 executable:");
  });

  it.skipIf(!onMac)("refuses an Intel check when the executable is not x86_64", () => {
    fakeBundle("Pack/Sahkarmi.app");
    writePlist("Pack/Sahkarmi.app", goodPlist());
    expectRefusal(runVerifier("Pack/Sahkarmi.app", "x64"), "Expected a x86_64 executable:");
  });
});
