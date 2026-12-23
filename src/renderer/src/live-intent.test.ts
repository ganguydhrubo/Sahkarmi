import { describe, expect, it } from "vitest";
import { liveIntent } from "./live-intent";

describe("Hands-on Live spoken commands", () => {
  it("hears stop, yes and no in many languages, with any punctuation", () => {
    for (const phrase of [
      "Stop.",
      "cancel!",
      "रुको",
      "থামো",
      "Stopp",
      "стоп",
      "停止",
      "止めて",
      "Para.",
    ]) {
      expect(liveIntent(phrase).kind).toBe("stop");
    }
    for (const phrase of [
      "Yes",
      "Okay.",
      "हाँ",
      "হ্যাঁ",
      "Oui",
      "Ja",
      "да",
      "好的",
      "네",
      "go ahead",
    ]) {
      expect(liveIntent(phrase).kind).toBe("yes");
    }
    for (const phrase of ["No.", "नहीं", "না", "Nein", "нет", "不要", "nope"]) {
      expect(liveIntent(phrase).kind).toBe("no");
    }
    expect(liveIntent("Stop live").kind).toBe("end-live");
    expect(liveIntent("লাইভ বন্ধ করো।").kind).toBe("end-live");
  });

  it("hears a pause word as a pause, never as an order to cancel the task (B1)", () => {
    for (const phrase of ["Wait", "Hold on.", "one second", "एक मिनट", "দাঁড়াও", "espera", "等一下"]) {
      expect(liveIntent(phrase).kind, phrase).toBe("wait");
    }
    expect(liveIntent("wait for the file and then open it").kind).toBe("say");
  });

  it("treats longer instructions as instructions, even when they contain a command word", () => {
    expect(liveIntent("stop the music in Spotify please now")).toEqual({
      kind: "say",
      text: "stop the music in Spotify please now",
    });
    expect(liveIntent("Open Excel")).toEqual({ kind: "say", text: "Open Excel" });
    expect(liveIntent("yes open the second file")).toEqual({
      kind: "say",
      text: "yes open the second file",
    });
  });
});
