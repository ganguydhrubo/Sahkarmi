import { render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "../preferences";
import { WHATS_NEW_SEEN_KEY, WhatsNewCard } from "./WhatsNewDialog";

afterEach(() => {
  localStorage.removeItem(WHATS_NEW_SEEN_KEY);
  setLanguage("en");
});

describe("What's new in 0.42 (the updating person's first minute)", () => {
  it("shows the three lines once to someone updating from 0.41", () => {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, "0.41.0");
    render(() => <WhatsNewCard version="0.42.0" />);
    expect(screen.getByText("A new look")).toBeInTheDocument();
    expect(screen.getByText("Open Dive")).toBeInTheDocument();
    expect(screen.getByText("Fits your computer")).toBeInTheDocument();
    // A name never released (0.41 had no "Hands-on") is never told as a rename.
    expect(document.body.textContent).not.toMatch(/Hands-on|Performance level/);
    screen.getByRole("button").click();
    expect(localStorage.getItem(WHATS_NEW_SEEN_KEY)).toBe("0.42.0");
  });

  it("speaks the app's language", () => {
    setLanguage("de");
    localStorage.setItem(WHATS_NEW_SEEN_KEY, "0.41.0");
    render(() => <WhatsNewCard version="0.42.0" />);
    expect(screen.getByText("Passt zu deinem Computer")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Hands-on/);
  });

  it("shows nothing on a new install and remembers this version quietly", () => {
    render(() => <WhatsNewCard version="0.42.0" />);
    expect(screen.queryByText("A new look")).toBeNull();
    expect(localStorage.getItem(WHATS_NEW_SEEN_KEY)).toBe("0.42.0");
  });

  it("a test build (0.42.0-rc.1) shows the 0.42.0 notes, and the release then shows nothing again", () => {
    localStorage.setItem(WHATS_NEW_SEEN_KEY, "0.41.0");
    const first = render(() => <WhatsNewCard version="0.42.0-rc.1" />);
    expect(screen.getByText("A new look")).toBeInTheDocument();
    screen.getByRole("button").click();
    first.unmount();
    render(() => <WhatsNewCard version="0.42.0" />);
    expect(screen.queryByText("A new look")).toBeNull();
  });
});
