import { describe, expect, it } from "vitest";
import { BOT_AVATAR_COLORS, BOT_AVATAR_SHAPES } from "../../shared/ipc";
import { AVATAR_COLORS, AVATAR_SHAPES, accentForAvatarColor, accentForBot } from "./data";

describe("avatar lists", () => {
  it("copy the shared shape list in order", () => {
    expect(AVATAR_SHAPES).toEqual([...BOT_AVATAR_SHAPES]);
    expect(AVATAR_SHAPES).not.toBe(BOT_AVATAR_SHAPES);
    expect(AVATAR_SHAPES[0]).toBe("blob");
  });

  it("copy the shared colour list in order", () => {
    expect(AVATAR_COLORS).toEqual([...BOT_AVATAR_COLORS]);
    expect(AVATAR_COLORS).not.toBe(BOT_AVATAR_COLORS);
    expect(AVATAR_COLORS).toHaveLength(11);
  });
});

describe("accentForAvatarColor", () => {
  it("maps every avatar colour to its fixed accent", () => {
    expect(Object.fromEntries(AVATAR_COLORS.map((c) => [c, accentForAvatarColor(c)]))).toEqual({
      black: "neutral",
      brown: "coral",
      red: "coral",
      orange: "orange",
      yellow: "orange",
      green: "teal",
      cyan: "teal",
      blue: "blue",
      violet: "violet",
      magenta: "purple",
      gray: "neutral",
    });
  });
});

describe("accentForBot", () => {
  it("is pinned for known ids so existing coworkers keep their colour", () => {
    const expected: Record<string, string> = {
      "": "teal",
      a: "orange",
      b: "purple",
      c: "blue",
      d: "violet",
      e: "coral",
      f: "teal",
      "bot-1": "coral",
      "bot-2": "teal",
      "bot-abc123": "purple",
      "bot-9f3c2d1e-aaaa": "teal",
      "bot-0123456789abcdef0123456789abcdef": "purple",
      सहकर्मी: "orange",
    };
    for (const [id, accent] of Object.entries(expected)) {
      expect(accentForBot(id), id).toBe(accent);
    }
  });

  it("hashes astral characters once per code point, by their first code unit", () => {
    expect(accentForBot("🚀")).toBe("orange");
    expect(accentForBot("bot-🚀")).toBe("coral");
  });

  it("is deterministic and never returns neutral", () => {
    const palette = new Set(["teal", "orange", "purple", "blue", "violet", "coral"]);
    for (let index = 0; index < 500; index += 1) {
      const id = `bot-${index.toString(36)}-${"x".repeat(index % 40)}`;
      const accent = accentForBot(id);
      expect(palette.has(accent)).toBe(true);
      expect(accentForBot(id)).toBe(accent);
    }
  });
});
