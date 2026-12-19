import { afterEach, describe, expect, it, vi } from "vitest";
import { installVoiceModel, LARGE_DOWNLOAD_BYTES } from "./voice-download";

const install = vi.fn(async () => undefined);
Object.defineProperty(window, "sahkarmi", {
  configurable: true,
  value: { voice: { install } },
});
afterEach(() => install.mockClear());

describe("downloading a voice model", () => {
  it("starts a small model on one click", async () => {
    expect(await installVoiceModel("small", 80 * 1024 ** 2)).toBeNull();
    expect(install).toHaveBeenCalledWith("small");
  });

  it("asks for a second press before a large model, and starts it only then", async () => {
    const size = LARGE_DOWNLOAD_BYTES + 400 * 1024 ** 2;
    const first = await installVoiceModel("big", size, 1_000);
    expect(first).toMatch(/GB|MB/);
    expect(install).not.toHaveBeenCalled();
    // Too late: the first press has expired, so it asks again.
    expect(await installVoiceModel("big", size, 30_000)).not.toBeNull();
    expect(install).not.toHaveBeenCalled();
    expect(await installVoiceModel("big", size, 31_000)).toBeNull();
    expect(install).toHaveBeenCalledWith("big");
  });
});
