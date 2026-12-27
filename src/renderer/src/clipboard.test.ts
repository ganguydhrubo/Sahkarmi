// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { copyText } from "./clipboard";

describe("copyText", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, "execCommand");
  });

  it("still copies when the clipboard refuses, and leaves nothing behind (57)", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("Document is not focused."));
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    let copied = "";
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: () => {
        copied = document.querySelector("textarea")?.value ?? "";
        return true;
      },
    });
    await expect(copyText("kite")).resolves.toBeUndefined();
    expect(writeText).toHaveBeenCalledWith("kite");
    expect(copied).toBe("kite");
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("says no when nothing was copied, so no button claims it (67)", async () => {
    vi.stubGlobal("navigator", {});
    Object.defineProperty(document, "execCommand", { configurable: true, value: () => false });
    await expect(copyText("kite")).rejects.toThrow("not copied");
    expect(document.querySelector("textarea")).toBeNull();
  });
});
