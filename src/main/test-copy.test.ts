// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import { holdOpens } from "./test-copy";

const shell = () => ({
  openExternal: vi.fn(async (_url: string) => undefined),
  openPath: vi.fn(async (_path: string) => ""),
  showItemInFolder: vi.fn((_path: string) => undefined),
});

describe("a hidden test copy opens nothing on the person's screen", () => {
  it("writes links, files and folders in the log instead", async () => {
    const real = shell();
    const used = { ...real };
    const log: string[] = [];
    const env = { SAHKARMI_TEST_NOTHING_OPENS: "1", SAHKARMI_TEST_USER_DATA: "C:\\t" };
    expect(holdOpens(used, env, (what, target) => log.push(`${what} ${target}`))).toBe(true);
    await used.openExternal("https://example.com");
    expect(await used.openPath("C:\\a.pdf")).toBe("");
    used.showItemInFolder("C:\\a.pdf");
    expect(log).toEqual(["link https://example.com", "path C:\\a.pdf", "folder C:\\a.pdf"]);
    expect(real.openExternal).not.toHaveBeenCalled();
  });

  it("changes nothing without the switch, or without a separate test profile", () => {
    for (const env of [
      {},
      { SAHKARMI_TEST_USER_DATA: "C:\\t" },
      { SAHKARMI_TEST_NOTHING_OPENS: "1" },
    ]) {
      const used = shell();
      const before = used.openExternal;
      expect(holdOpens(used, env, () => undefined)).toBe(false);
      expect(used.openExternal).toBe(before);
    }
  });
});
