import { describe, expect, it } from "vitest";
import { usageCountingAllowed, usageInstallChannel } from "./usage-gate";

const REAL = {
  testRelay: undefined,
  strict: false,
  noCount: false,
  isPackaged: true,
  name: "Sahkarmi",
  platform: "win32",
};

describe("usage gate", () => {
  it("a released Mac copy starts the usage sender, the same as Windows (the 0.41 Mac silence)", () => {
    expect(usageCountingAllowed({ ...REAL, platform: "win32" })).toBe(true);
    expect(usageCountingAllowed({ ...REAL, platform: "darwin" })).toBe(true);
    expect(usageCountingAllowed({ ...REAL, platform: "linux" })).toBe(true);
    expect(usageCountingAllowed({ ...REAL, platform: "aix" })).toBe(false);
  });

  it("development runs, other names and the no-count switch never count", () => {
    expect(usageCountingAllowed({ ...REAL, isPackaged: false })).toBe(false);
    expect(usageCountingAllowed({ ...REAL, name: "Sahkarmi Dev" })).toBe(false);
    expect(usageCountingAllowed({ ...REAL, noCount: true })).toBe(false);
    expect(usageCountingAllowed({ ...REAL, noCount: true, testRelay: "http://127.0.0.1:9/" })).toBe(
      false,
    );
  });

  it("a test relay counts in any copy, unless strict asks for the real copy's check", () => {
    const relay = "http://127.0.0.1:9/";
    expect(usageCountingAllowed({ ...REAL, isPackaged: false, testRelay: relay })).toBe(true);
    expect(
      usageCountingAllowed({ ...REAL, isPackaged: false, testRelay: relay, strict: true }),
    ).toBe(false);
    expect(
      usageCountingAllowed({ ...REAL, platform: "darwin", testRelay: relay, strict: true }),
    ).toBe(true);
  });

  it("install channel: Mac copies say installer, Windows as before", () => {
    const base = { isPackaged: true, windowsStore: false, installedByInstaller: () => true };
    expect(usageInstallChannel({ ...base, platform: "darwin" })).toBe("installer");
    expect(
      usageInstallChannel({ ...base, platform: "darwin", installedByInstaller: () => false }),
    ).toBe("installer");
    expect(usageInstallChannel({ ...base, platform: "win32" })).toBe("installer");
    expect(
      usageInstallChannel({ ...base, platform: "win32", installedByInstaller: () => false }),
    ).toBe("scoop");
    expect(usageInstallChannel({ ...base, platform: "win32", windowsStore: true })).toBe("store");
    expect(usageInstallChannel({ ...base, platform: "win32", isPackaged: false })).toBe("other");
    expect(usageInstallChannel({ ...base, platform: "linux" })).toBe("other");
  });
});
