import { describe, expect, it } from "vitest";
import { type HelpPage, OwnerHelpWatch } from "./owner-help-watch";

const page = (over: Partial<HelpPage> = {}): HelpPage => ({
  url: "https://site.test/upload",
  secret: false,
  fileChosen: false,
  loading: false,
  shown: true,
  ...over,
});
const login = "https://site.test/login";
const home = "https://site.test/home";

describe("when the owner's help is done", () => {
  it("time alone or a click alone is never enough", () => {
    const watch = new OwnerHelpWatch("https://site.test/upload", 0);
    watch.input(false, 1_000);
    expect(watch.done(page(), 600_000)).toBe(false);
  });

  it("never in the middle of a password, however long the pause, also when they look away", () => {
    const watch = new OwnerHelpWatch(login, 0);
    watch.input(true, 1_000);
    expect(watch.done(page({ url: login, secret: true }), 300_000)).toBe(false);
    expect(watch.done(page({ url: login, secret: true, shown: false }), 300_000)).toBe(false);
  });

  it("a sign-in with a code: not between the steps, only when the sign-in is over", () => {
    const watch = new OwnerHelpWatch(login, 0);
    expect(watch.done(page({ url: login, secret: true }), 1_000)).toBe(false);
    watch.input(true, 5_000);
    // The code page, then "look at your phone": still a sign-in step.
    const code = "https://site.test/two_factor/code";
    expect(watch.done(page({ url: code, secret: true }), 60_000)).toBe(false);
    expect(watch.done(page({ url: "https://site.test/challenge/wait" }), 120_000)).toBe(false);
    watch.input(true, 130_000);
    expect(watch.done(page({ url: home, loading: true }), 131_000)).toBe(false);
    expect(watch.done(page({ url: home }), 132_000)).toBe(false);
    expect(watch.done(page({ url: home }), 139_000)).toBe(true);
  });

  it("the sign-in window closes without a new address", () => {
    const watch = new OwnerHelpWatch(home, 0);
    expect(watch.done(page({ url: home, secret: true }), 1_000)).toBe(false);
    watch.input(true, 2_000);
    expect(watch.done(page({ url: home }), 9_000)).toBe(false);
    expect(watch.done(page({ url: home }), 11_000)).toBe(true);
  });

  it("a file was chosen; typing after it is waited for", () => {
    const watch = new OwnerHelpWatch("https://site.test/upload", 0);
    watch.input(false, 1_000);
    expect(watch.done(page({ fileChosen: true }), 2_000)).toBe(false);
    watch.input(true, 5_000);
    expect(watch.done(page({ fileChosen: true }), 15_000)).toBe(false);
    expect(watch.done(page({ fileChosen: true }), 25_000)).toBe(true);
  });

  it("the owner worked in the page and left it", () => {
    const watch = new OwnerHelpWatch("https://site.test/upload", 0);
    watch.input(false, 1_000);
    expect(watch.done(page({ shown: false }), 2_000)).toBe(false);
    expect(watch.done(page({ shown: false }), 4_000)).toBe(true);
  });

  it("a changed #part or ?query is not another page", () => {
    const watch = new OwnerHelpWatch("https://site.test/upload", 0);
    expect(watch.done(page({ url: "https://site.test/upload?step=2#top" }), 90_000)).toBe(false);
  });
});
