// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { asMeetingNotesReading, meetingNotesScript } from "./meeting-notes";

const run = (action: "start" | "read" | "stop") =>
  asMeetingNotesReading(
    // biome-ignore lint/security/noGlobalEval: runs the page script the way the browser would
    (0, eval)(meetingNotesScript(action)),
  );
const settle = () => new Promise((resolve) => setTimeout(resolve, 450));

describe("meeting notes", () => {
  it("collects live captions as they grow and keeps them after they vanish", async () => {
    document.body.innerHTML = '<div class="captions-window"><span aria-live="polite"></span></div>';
    expect(run("read").recording).toBe(false);
    expect(run("start").recording).toBe(true);
    const line = document.querySelector("[aria-live]") as HTMLElement;
    line.textContent = "Asha: the invoices";
    await settle();
    line.textContent = "Asha: the invoices go out on Friday";
    await settle();
    line.textContent = "Vikram: I will call the bank";
    await settle();
    line.textContent = "";
    await settle();
    const read = run("read");
    expect(read.text).toBe("Asha: the invoices go out on Friday\nVikram: I will call the bank");
    const stopped = run("stop");
    expect(stopped.recording).toBe(false);
    expect(stopped.lineCount).toBe(2);
    expect(run("read").recording).toBe(false);
  });
});
