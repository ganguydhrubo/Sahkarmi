import { describe, expect, it } from "vitest";
import { withoutIds } from "./message-display";

const ID = "4f4c2eaa-1111-4222-8333-444455556666";
const bots = [{ id: `bot-${ID}`, name: "Riya" }];

describe("ids stay out of what the person reads (A13 point 15)", () => {
  it("shows a coworker by name and drops approval ids", () => {
    expect(withoutIds(`I asked bot-${ID} and \`bot-${ID}\`.`, bots)).toBe("I asked Riya and Riya.");
    expect(withoutIds(`Waiting for your OK (approval id ${ID}).`, bots)).toBe(
      "Waiting for your OK.",
    );
    expect(withoutIds(`Waiting, approval_id: \`${ID}\` now`, bots)).toBe("Waiting, now");
  });

  it("leaves file paths and unknown ids alone", () => {
    const link = `[a](<C:/Sahkarmi/Coworkers/bot-${ID}/a.md>)`;
    expect(withoutIds(link, bots)).toBe(link);
    expect(withoutIds(`bot-${ID}`, [])).toBe(`bot-${ID}`);
  });
});
