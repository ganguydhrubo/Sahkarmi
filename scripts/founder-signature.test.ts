// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "src", "renderer", "src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const sources = files(ROOT).map((path) => ({
  path: relative(ROOT, path).replaceAll("\\", "/"),
  text: readFileSync(path, "utf8"),
}));

describe("the founder's signature", () => {
  it("writes the name only in founder.ts", () => {
    const named = sources.filter((file) => /Dhrubo/.test(file.text)).map((file) => file.path);
    expect(named).toEqual(["founder.ts"]);
  });

  it("is used in the five places only: About, What's new, welcome, Help, heart menu", () => {
    const users = sources
      .filter((file) => /from "\.\.?\/founder"/.test(file.text))
      .map((file) => file.path)
      .sort();
    expect(users).toEqual([
      "components/AboutCard.tsx",
      "components/HelpPanel.tsx",
      "components/Sidebar.tsx",
      "components/WelcomeCard.tsx",
      "components/WhatsNewDialog.tsx",
    ]);
  });

  it("links to dhruboai.agency only, never the old shop or the DhruboZ accounts", () => {
    for (const file of sources) {
      expect(file.text, file.path).not.toMatch(/dhrubo\.shop|DhruboZ/i);
    }
    expect(readFileSync(join(ROOT, "founder.ts"), "utf8")).toContain(
      'site: "https://dhruboai.agency"',
    );
  });

  it('never shows the vibecv page (owner, 10 Dec): no "vibecv" in any file under src/', () => {
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/vibecv/i.test(readFileSync(path, "utf8"))) found.push(path);
      }
    };
    walk(join(__dirname, "..", "src"));
    expect(found).toEqual([]);
  });
});
