import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { freeBytes } from "./voice-service";

describe("free room for a voice download", () => {
  it("reads the free bytes of a real folder on this computer", async () => {
    const free = await freeBytes(tmpdir());
    expect(free).not.toBeNull();
    expect(free).toBeGreaterThan(0);
  });

  it("is unknown, not zero, for a folder that does not exist (the download is then tried)", async () => {
    expect(await freeBytes("/no/such/folder/for/sahkarmi", "linux")).toBeNull();
  });
});
