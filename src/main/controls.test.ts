// @vitest-environment node

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Every file of a folder that is not a test, with its text. */
function sources(folder: string, ending: RegExp): Array<{ path: string; text: string }> {
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((path) => ending.test(path) && !/\.test\./.test(path))
    .map((path) => ({ path, text: readFileSync(join(folder, path), "utf8") }));
}

/** The end of an opening tag: braces and quoted text inside it do not count. */
function tagEnd(text: string, from: number): number {
  let depth = 0;
  let quote = "";
  for (let at = from; at < text.length; at += 1) {
    const char = text[at] ?? "";
    if (quote) {
      if (char === "\\") at += 1;
      else if (char === quote) quote = "";
    } else if (char === '"' || char === "`" || (char === "'" && depth > 0)) quote = char;
    else if (char === "{") depth += 1;
    else if (char === "}") depth -= 1;
    else if (char === ">" && depth === 0 && text[at - 1] !== "=") return at;
  }
  return text.length;
}

describe("every control does its job (A19 point 5)", () => {
  const window = sources("src/renderer/src", /\.tsx?$/);

  it("no button, switch, menu or field without something behind it", () => {
    const dead: string[] = [];
    let seen = 0;
    for (const { path, text } of window.filter((file) => file.path.endsWith(".tsx"))) {
      for (const match of text.matchAll(/<(button|input|select|textarea|a)\b/g)) {
        seen += 1;
        const start = match.index + match[0].length;
        const tag = text.slice(start, tagEnd(text, start));
        const acts =
          /\bon(Click|Change|Input|Pointer\w+|MouseDown|KeyDown)\b|\{\.\.\.|\bref=|type="submit"/;
        const field = match[1] !== "button" && /\b((name|href)=|readOnly\b)/.test(tag);
        // A button without a type sends its form.
        const sends = match[1] === "button" && !tag.includes("type=");
        if (acts.test(tag) || field || sends) continue;
        dead.push(`${path}:${text.slice(0, match.index).split("\n").length}`);
      }
    }
    expect(seen).toBeGreaterThan(1_000);
    expect(dead).toEqual([]);
  });

  it("whatever the window asks for is answered by the app", () => {
    const channels = /IPC_CHANNELS\.(\w+)/g;
    const named = (text: string) => [...text.matchAll(channels)].map((match) => match[1] ?? "");
    const bridge = sources("src/preload", /\.ts$/);
    const app = new Set(
      [...sources("src/main", /\.ts$/), ...sources("src/backend", /\.ts$/)].flatMap((file) =>
        named(file.text),
      ),
    );
    const asked = bridge.flatMap((file) => named(file.text));
    expect(asked.length).toBeGreaterThan(400);
    expect(asked.filter((channel) => !app.has(channel))).toEqual([]);
  });
});
