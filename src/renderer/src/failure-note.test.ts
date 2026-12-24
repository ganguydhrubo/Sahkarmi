import { describe, expect, it } from "vitest";
import { failureNote } from "./failure-note";

const INSIDE =
  "Something went wrong inside Sahkarmi. Your work is safe. Next step: try again; if it happens again, restart Sahkarmi.";

describe("error notes in plain words (A9 point 6)", () => {
  it.each([
    "Internal error",
    "ENOENT: no such file or directory, open 'x'",
    "Error invoking remote method 'agent:send': TypeError: Cannot read properties of undefined",
    "thread_not_found",
    '{"code":-32603,"message":"boom"}',
    "Process ended with exit code 1",
  ])("keeps %s behind the details", (raw) => {
    const note = failureNote(raw);
    expect(note.body).toBe(INSIDE);
    expect(note.details).toBeTruthy();
    expect(note.details).not.toContain("invoking remote method");
  });

  it("leaves a sentence written for people as it is", () => {
    const said = "Codex is signed out. Click Connect next to it in Settings.";
    expect(failureNote(new Error(said))).toEqual({ body: said });
    expect(failureNote(`Error invoking remote method 'x': Error: ${said}`)).toEqual({ body: said });
  });

  it("does not take a plain word that begins with e for an error code", () => {
    for (const said of [
      "OpenCode sent back an empty reply. Try again.",
      "Every place is taken. Either wait or stop one task.",
    ]) {
      expect(failureNote(said)).toEqual({ body: said });
    }
    expect(failureNote("read ECONNRESET").body).toBe(INSIDE);
  });

  it("keeps a helpful sentence with a link or a folder in it", () => {
    for (const said of [
      "Get a key at https://example.com/user_settings/keys/null first.",
      "The folder C:\\Work\\Bills is not there any more.",
    ]) {
      expect(failureNote(said)).toEqual({ body: said });
    }
  });

  it("says a known reason, with the AI's own words behind the details", () => {
    const note = failureNote("socket hang up", "network");
    expect(note.body).toMatch(/^The connection to the AI dropped\./);
    expect(note.details).toBe("socket hang up");
  });
});
