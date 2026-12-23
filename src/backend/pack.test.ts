import { describe, expect, it } from "vitest";
import type { AutomaticRule } from "../shared/automatic-rules";
import type { BotSummary, Routine } from "../shared/ipc";
import {
  draftPack,
  forSharing,
  packFileName,
  packJson,
  parsePack,
  readPack,
  ruleFromPack,
} from "./pack";

const bot = {
  id: "bot-1",
  name: "Lena",
  role: "Order desk",
  description:
    "Answer orders kindly. Login: password: tulip-7788. Files are in C:\\Users\\sample\\My Orders\\2026. Write to lena@example.com or +49 30 1234 5678. Key sk-abcdef0123456789abcd.",
  avatarShape: "circle",
  avatarColor: "blue",
  threadId: "thread-secret",
  workspacePath: "C:\\Users\\sample\\Sahkarmi\\Lena",
  preview: "private chat words",
} as unknown as BotSummary;
const routine = {
  id: "r1",
  name: "Monday orders",
  steps: [
    { id: "a", botId: "bot-1", instruction: "Read the new orders" },
    { id: "b", kind: "approval", botId: "", instruction: "Send the list?" },
  ],
  cadence: { kind: "weekly", day: 1, time: "09:00" },
  enabled: true,
} as unknown as Routine;
const rule = (over: Partial<AutomaticRule>): AutomaticRule => ({
  id: "x",
  name: "Look first",
  workspaceId: "w1",
  botId: "bot-1",
  when: { kind: "before", action: "send" },
  act: { kind: "tell", text: "Read it again" },
  enabled: true,
  ...over,
});
const draft = () =>
  draftPack({
    bots: [bot],
    allBots: [bot],
    routines: [routine],
    rules: [
      rule({}),
      rule({ name: "Totals", act: { kind: "check", command: "node a.js", approved: "node a.js" } }),
      rule({
        name: "Inbox",
        when: { kind: "file-saved", folder: "C:\\in" },
        act: { kind: "notify" },
      }),
      rule({
        name: "Mine",
        act: { kind: "check", command: "C:\\Users\\sample\\x.cmd", approved: null },
      }),
    ],
    skills: [{ name: "Tone", text: "Be brief" }],
    apps: ["Gmail"],
    waysOf: () => [{ title: "List orders", steps: ["Open file: C:\\Users\\sample\\o.csv", "Sum"] }],
  });

describe("a pack", () => {
  it("gives the same coworker after export and import", () => {
    const pack = parsePack(packJson({ ...draft(), madeBy: "  Sample \n Maker " }));
    expect(pack.madeBy).toBe("Sample Maker");
    expect(pack.coworkers[0]).toMatchObject({
      name: "Lena",
      role: "Order desk",
      ways: [{ title: "List orders", steps: ["Open file: [left out]", "Sum"] }],
    });
    expect(pack.coworkers[0].instructions).toContain("Answer orders kindly.");
    expect(pack.routines[0]).toMatchObject({
      name: "Monday orders",
      cadence: { kind: "weekly", day: 1, time: "09:00" },
      steps: [{ by: "Lena", do: "Read the new orders" }, { kind: "approval" }],
    });
    expect(pack.skills).toEqual([{ name: "Tone", text: "Be brief" }]);
    expect(pack.apps).toEqual(["Gmail"]);
  });

  it("holds no password, key, mail id, phone number, folder, chat or id of this PC", () => {
    const file = packJson(draft());
    for (const secret of [
      "tulip-7788",
      "sk-abcdef",
      "lena@example.com",
      "1234 5678",
      "sample",
      "My Orders",
      "2026",
      "thread-secret",
      "private chat",
      "bot-1",
      "w1",
    ]) {
      expect(file, secret).not.toContain(secret);
    }
  });

  it("brings a rule with a command in switched off, and leaves out rules tied to this PC", () => {
    const { rules } = draft();
    expect(rules.map((item) => item.name)).toEqual(["Look first", "Totals"]);
    const [tell, check] = rules.map((item) => ruleFromPack(item, "w2", "new"));
    expect(tell).toMatchObject({ enabled: true, workspaceId: "w2", botId: "new" });
    expect(check).toMatchObject({ enabled: false, act: { approved: null } });
  });

  it("refuses a damaged, foreign, newer or oversized file with a plain line", () => {
    expect(() => parsePack("{")).toThrow("damaged");
    expect(() => parsePack("[]")).toThrow("not a Sahkarmi file");
    expect(() => readPack({ format: "sahkarmi.pack", version: 2 })).toThrow("newer Sahkarmi");
    expect(() => parsePack(" ".repeat(1_000_001))).toThrow("too large");
    expect(() => readPack({ format: "sahkarmi.pack", version: 1 })).toThrow("nothing");
  });

  it("drops fields and parts it does not know", () => {
    const pack = readPack({
      format: "sahkarmi.pack",
      version: 1,
      run: "calc.exe",
      coworkers: [{ name: "A", model: "x", permissions: "all", avatarShape: "nope" }, 5, null],
      routines: [{ name: "R", steps: [{ by: "Nobody", do: "x" }] }],
      rules: [
        {
          name: "Z",
          when: { kind: "before", action: "send" },
          act: { kind: "ask" },
          coworker: "Q",
        },
      ],
    });
    expect(Object.keys(pack.coworkers[0]).sort()).toEqual(
      ["avatarColor", "avatarModel", "avatarShape", "instructions", "name", "role", "ways"].sort(),
    );
    expect(pack.routines).toEqual([]);
    expect(pack.rules).toEqual([]);
    expect("run" in pack).toBe(false);
  });

  it("makes a file name every system accepts, in any script", () => {
    const named = (name: string) =>
      packFileName({ ...draft(), coworkers: [{ ...draft().coworkers[0], name }] });
    expect(named("Lena")).toBe("Lena.sahkarmi");
    expect(named("রিয়া")).toBe("রিয়া.sahkarmi");
    expect(named('a/b:c?"')).toBe("a b c.sahkarmi");
    expect(named("...")).toBe("Sahkarmi.sahkarmi");
  });

  it("keeps ordinary words, dates, prices and web pages", () => {
    const line =
      "Open https://example.com/orders on 2026-03-02, sell 3/4 for 1,250.00 and/or ask at 09:30.";
    expect(forSharing(line)).toBe(line);
    expect(forSharing("See https://example.com/a?token=abc")).toBe("See https://example.com/a");
  });
});
