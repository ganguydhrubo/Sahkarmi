import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { HelpMemory } from "./help-memory";

let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "help-memory-"));
});
afterEach(() => rm(folder, { recursive: true, force: true }));

const shop = "https://shop.test/terms?user=7";

it("a needless hand-over is tried by the coworker first the next time, also after a restart", async () => {
  await new HelpMemory(folder).needless(shop, "consent");
  const memory = new HelpMemory(folder);
  expect(await memory.tryFirst("https://shop.test/other", "consent")).toBe(true);
  expect(await memory.tryFirst("https://else.test/", "consent")).toBe(false);
  await memory.ended(shop, "consent", "dialog");
  expect(await memory.tryFirst(shop, "consent")).toBe(false);
});

it("a sign-in, a code, a check or a payment always goes to the owner", async () => {
  const memory = new HelpMemory(folder);
  for (const kind of ["sign_in", "code", "captcha", "payment", "kept_for_owner"]) {
    await memory.needless(shop, kind);
    expect(await memory.tryFirst(shop, kind)).toBe(false);
  }
});

it("a signal is known after it ended the same help twice", async () => {
  const memory = new HelpMemory(folder);
  await memory.ended(shop, "captcha", "captcha");
  expect(memory.knownSignal(shop, "captcha")).toBeNull();
  await memory.ended(shop, "captcha", "captcha");
  expect(memory.knownSignal(shop, "captcha")).toBe("captcha");
});
