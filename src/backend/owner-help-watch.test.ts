import { describe, expect, it } from "vitest";
import { HELP_LOOK_SCRIPT, type HelpPage, OwnerHelpWatch } from "./owner-help-watch";

const page = (over: Partial<HelpPage> = {}): HelpPage => ({
  url: "https://site.test/upload",
  secret: false,
  waits: false,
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
    expect(watch.done(page(), 600_000)).toBeNull();
  });

  it("never in the middle of a password, however long the pause, also when they look away", () => {
    const watch = new OwnerHelpWatch(login, 0);
    watch.input(true, 1_000);
    expect(watch.done(page({ url: login, secret: true }), 300_000)).toBeNull();
    expect(watch.done(page({ url: login, secret: true, shown: false }), 300_000)).toBeNull();
  });

  it("a sign-in with a code: not between the steps, only when the sign-in is over", () => {
    const watch = new OwnerHelpWatch(login, 0);
    expect(watch.done(page({ url: login, secret: true }), 1_000)).toBeNull();
    watch.input(true, 5_000);
    // The code page, then "look at your phone": still a sign-in step.
    const code = "https://site.test/two_factor/code";
    expect(watch.done(page({ url: code, secret: true }), 60_000)).toBeNull();
    expect(watch.done(page({ url: "https://site.test/challenge/wait" }), 120_000)).toBeNull();
    watch.input(true, 130_000);
    expect(watch.done(page({ url: home, loading: true }), 131_000)).toBeNull();
    expect(watch.done(page({ url: home }), 132_000)).toBeNull();
    expect(watch.done(page({ url: home }), 139_000)).toBe("done");
  });

  it("the sign-in window closes without a new address", () => {
    const watch = new OwnerHelpWatch(home, 0);
    expect(watch.done(page({ url: home, secret: true }), 1_000)).toBeNull();
    watch.input(true, 2_000);
    expect(watch.done(page({ url: home }), 9_000)).toBeNull();
    expect(watch.done(page({ url: home }), 11_000)).toBe("done");
  });

  it("a file was chosen; typing after it is waited for", () => {
    const watch = new OwnerHelpWatch("https://site.test/upload", 0);
    watch.input(false, 1_000);
    expect(watch.done(page({ fileChosen: true }), 2_000)).toBeNull();
    watch.input(true, 5_000);
    expect(watch.done(page({ fileChosen: true }), 15_000)).toBeNull();
    expect(watch.done(page({ fileChosen: true }), 25_000)).toBe("done");
  });

  it("the owner worked in the page and left it", () => {
    const watch = new OwnerHelpWatch("https://site.test/upload", 0);
    watch.input(false, 1_000);
    expect(watch.done(page({ shown: false }), 2_000)).toBeNull();
    expect(watch.done(page({ shown: false }), 4_000)).toBe("left");
  });

  it("a changed #part or ?query is not another page", () => {
    const watch = new OwnerHelpWatch("https://site.test/upload", 0);
    expect(watch.done(page({ url: "https://site.test/upload?step=2#top" }), 90_000)).toBeNull();
  });

  it("a code page that says nothing about itself: not while its field waits for the SMS (R2)", () => {
    const watch = new OwnerHelpWatch(login, 0);
    expect(watch.done(page({ url: login, secret: true }), 1_000)).toBeNull();
    watch.input(true, 2_000);
    const step = "https://site.test/step2";
    expect(watch.done(page({ url: step, waits: true }), 90_000)).toBeNull();
    expect(watch.done(page({ url: step, waits: true, shown: false }), 120_000)).toBeNull();
    watch.input(true, 130_000);
    expect(watch.done(page({ url: home }), 131_000)).toBeNull();
    expect(watch.done(page({ url: home }), 139_000)).toBe("done");
  });

  it("left with the step over is done, not only left", () => {
    const watch = new OwnerHelpWatch(login, 0);
    watch.input(true, 1_000);
    expect(watch.done(page({ url: home, shown: false }), 4_000)).toBe("done");
  });
});

/** The script as it runs in a page, on a small made-up page. */
describe("what the look sees in a page", () => {
  type Field = Record<string, unknown>;
  const look = (fields: Field[], active = -1) => {
    class HTMLInputElement {}
    const inputs = fields.map((field) =>
      Object.assign(new HTMLInputElement(), {
        type: "text",
        name: "",
        id: "",
        placeholder: "",
        autocomplete: "",
        inputMode: "",
        maxLength: -1,
        value: "",
        getAttribute: () => null,
        closest: () => null,
        getBoundingClientRect: () => ({ width: 200, height: 30 }),
        ...field,
      }),
    );
    const document = {
      addEventListener: () => undefined,
      querySelectorAll: () => inputs,
      activeElement: inputs[active] ?? null,
    };
    const run = new Function(
      "globalThis",
      "document",
      "HTMLInputElement",
      "getComputedStyle",
      `return ${HELP_LOOK_SCRIPT}`,
    );
    return run({}, document, HTMLInputElement, () => ({ visibility: "visible", display: "block" }));
  };

  it("a plain field with the cursor, or an empty one for digits, waits", () => {
    expect(look([{ name: "code" }], 0)).toMatchObject({ secret: false, waits: true });
    expect(look([{ name: "code", maxLength: 6 }]).waits).toBe(true);
    expect(look([{ inputMode: "numeric" }]).waits).toBe(true);
    expect(look([{ inputMode: "numeric", value: "123456" }]).waits).toBe(false);
  });

  it("a search box, a plain empty field and a hidden field do not", () => {
    expect(look([{ name: "q" }], 0).waits).toBe(false);
    expect(look([{ name: "city" }]).waits).toBe(false);
    const hidden = { maxLength: 6, getBoundingClientRect: () => ({ width: 0, height: 0 }) };
    expect(look([hidden]).waits).toBe(false);
    expect(look([{ type: "password" }]).secret).toBe(true);
  });
});
