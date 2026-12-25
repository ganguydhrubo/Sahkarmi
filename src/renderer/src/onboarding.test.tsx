import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onboardingEn } from "./i18n-onboarding";
import { onboardingBn } from "./i18n-onboarding-bn";
import { onboardingHi } from "./i18n-onboarding-hi";
import {
  dismissWelcome,
  ONBOARDING_KEY,
  onboardingState,
  parseOnboarding,
  reloadOnboardingForTests,
  resetOnboarding,
  settleWelcomeForExistingUser,
  welcomeEligible,
} from "./onboarding";

describe("onboarding state", () => {
  beforeEach(() => {
    window.localStorage.clear();
    reloadOnboardingForTests();
  });
  afterEach(() => vi.restoreAllMocks());

  it("offers the welcome only to a new install, after the coworkers have loaded", () => {
    expect(welcomeEligible({ botsLoaded: false, hasHistory: false })).toBe(false);
    expect(welcomeEligible({ botsLoaded: true, hasHistory: false })).toBe(true);
    expect(welcomeEligible({ botsLoaded: true, hasHistory: true })).toBe(false);
  });

  it("marks an existing user as having seen the welcome", () => {
    settleWelcomeForExistingUser({ botsLoaded: true, hasHistory: true });
    expect(JSON.parse(window.localStorage.getItem(ONBOARDING_KEY) ?? "{}").welcome).toBe(
      "dismissed",
    );
    reloadOnboardingForTests();
    expect(welcomeEligible({ botsLoaded: true, hasHistory: false })).toBe(false);
  });

  it("remembers a dismissed welcome across a restart", () => {
    dismissWelcome();
    reloadOnboardingForTests();
    expect(onboardingState().welcome).toBe("dismissed");
    expect(welcomeEligible({ botsLoaded: true, hasHistory: false })).toBe(false);
  });

  it("shows the welcome again only after an explicit reset, even with history", () => {
    dismissWelcome();
    resetOnboarding();
    reloadOnboardingForTests();
    expect(welcomeEligible({ botsLoaded: true, hasHistory: true })).toBe(true);
    // An existing user who resets is not silently dismissed again.
    settleWelcomeForExistingUser({ botsLoaded: true, hasHistory: true });
    expect(onboardingState().welcome).toBe("show");
  });

  it("opens nothing by itself when storage cannot save", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    reloadOnboardingForTests();
    expect(welcomeEligible({ botsLoaded: true, hasHistory: false })).toBe(false);
    // A choice still applies on screen for this session.
    dismissWelcome();
    expect(onboardingState().welcome).toBe("dismissed");
  });

  it("treats a damaged saved value as seen instead of looping", () => {
    expect(parseOnboarding("{not json").welcome).toBe("dismissed");
    expect(parseOnboarding(JSON.stringify({ welcome: "weird", tour: 3 }))).toEqual({
      version: 1,
      welcome: "auto",
      tour: "never",
      checklistHidden: false,
      tipsOff: false,
      seenTips: [],
    });
    expect(parseOnboarding("{not json").tipsOff).toBe(true);
  });
});

describe("onboarding translations", () => {
  it("has every key in English, Hindi and Bengali, with real text", () => {
    const keys = Object.keys(onboardingEn);
    for (const dictionary of [onboardingHi, onboardingBn]) {
      expect(Object.keys(dictionary).sort()).toEqual([...keys].sort());
      for (const key of keys) {
        const value = dictionary[key as keyof typeof onboardingEn];
        expect(value.trim()).not.toBe("");
        // Placeholders such as {count} must survive translation.
        const placeholders = onboardingEn[key as keyof typeof onboardingEn].match(/\{\w+\}/g) ?? [];
        for (const placeholder of placeholders) expect(value).toContain(placeholder);
      }
    }
    expect(onboardingHi.welcomeTitle).not.toBe(onboardingEn.welcomeTitle);
    expect(onboardingBn.welcomeTitle).not.toBe(onboardingEn.welcomeTitle);
  });
});
