// @vitest-environment node
import { describe, expect, it } from "vitest";
import { agentPath, isNonActionableCodexWarning } from "./helpers";

describe("file paths as an AI sends them (A13 point 19)", () => {
  it("reads Gemini's /C:/ form, a backslash form and a file:// address as the real Windows path", () => {
    expect(agentPath("/C:/Users/Asha/Shared/Transfers/m1/sales report.xlsx", "win32")).toBe(
      "C:/Users/Asha/Shared/Transfers/m1/sales report.xlsx",
    );
    expect(agentPath("\\C:\\Users\\Asha\\Shared\\Transfers\\m1\\report.pdf", "win32")).toBe(
      "C:\\Users\\Asha\\Shared\\Transfers\\m1\\report.pdf",
    );
    expect(
      agentPath(
        "file:///C:/Users/Asha/Shared/Transfers/m1/%E0%A6%AC%E0%A6%BF%E0%A6%B2.pdf",
        "win32",
      ),
    ).toBe("C:\\Users\\Asha\\Shared\\Transfers\\m1\\বিল.pdf");
  });

  it("leaves a normal path, and any path on a Mac, as it came", () => {
    expect(agentPath("C:\\Users\\Asha\\a.txt", "win32")).toBe("C:\\Users\\Asha\\a.txt");
    expect(agentPath("/Users/asha/a.txt", "darwin")).toBe("/Users/asha/a.txt");
  });
});

describe("Codex warnings that need nothing from the person (A13 point 22)", () => {
  it("keeps the unrecognized-setting notice out of the error log, and real warnings in", () => {
    expect(
      isNonActionableCodexWarning("Codex is ignoring 1 unrecognized configuration setting: foo"),
    ).toBe(true);
    expect(isNonActionableCodexWarning("Skill descriptions were shortened to fit")).toBe(true);
    expect(isNonActionableCodexWarning("Rate limit reached for gpt-5")).toBe(false);
  });
});
