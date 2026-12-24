import { describe, expect, it } from "vitest";
import { TypedText } from "./typed-text";

const CHAT = "https://web.whatsapp.com/";

describe("what a coworker typed and has not sent", () => {
  it("counts every field, so another receiver is another message", () => {
    const typed = new TypedText();
    typed.note("p", "To", "a@b.example");
    typed.note("p", "Message Body", "Hello");
    expect(typed.all("p")).toBe("To: a@b.example\nMessage Body: Hello");
    // The page was drawn again and the same field filled again: the same message.
    typed.note("p", "Message Body", "Hello");
    expect(typed.all("p")).toBe("To: a@b.example\nMessage Body: Hello");
    expect(typed.round("p")).toBe(1);
  });

  it("the same words after a send are for somebody else; a second press is not", () => {
    const typed = new TypedText();
    typed.note("p", "Type a message", "Please pay");
    typed.sent("p");
    expect([typed.all("p"), typed.round("p")]).toEqual(["Type a message: Please pay", 1]);
    typed.note("p", "Type a message", "Please pay");
    expect([typed.all("p"), typed.round("p")]).toEqual(["Type a message: Please pay", 2]);
  });

  it("never repeats a password, and leaves a search out", () => {
    const typed = new TypedText();
    typed.note("p", "Password", "hunter2");
    typed.note("p", "Search or start a new chat", "Ravi");
    expect(typed.all("p")).toBe("Password: (private)");
  });

  it("knows when Enter sends", () => {
    const key = (label: string, url: string, name = "Enter") => {
      const typed = new TypedText();
      typed.note("p", label, "text");
      return typed.sentByKey("p", name, url) !== null;
    };
    expect(key("Type a message to Ravi", CHAT)).toBe(true);
    expect(key("", CHAT)).toBe(true);
    expect(key("Write a comment…", "https://www.facebook.com/")).toBe(true);
    expect(key("একটি বার্তা লিখুন", "https://example.com/")).toBe(true);
    expect(key("Message Body", "https://mail.google.com/", "Ctrl+Enter")).toBe(true);
    // A search, a sign-in, a new line in a letter, another key.
    expect(key("Search or start a new chat", CHAT)).toBe(false);
    expect(key("Email or phone", "https://accounts.google.com/")).toBe(false);
    expect(key("Message Body", "https://mail.google.com/")).toBe(false);
    expect(key("Type a message", CHAT, "Tab")).toBe(false);
  });

  it("says nothing goes out when nothing was typed, or it already went", () => {
    const typed = new TypedText();
    expect(typed.sentByKey("p", "Enter", CHAT)).toBeNull();
    typed.note("p", "Type a message", "Hi");
    typed.sent("p");
    expect(typed.sentByKey("p", "Enter", CHAT)).toBeNull();
  });
});
