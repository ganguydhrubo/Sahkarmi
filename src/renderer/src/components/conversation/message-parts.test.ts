import { describe, expect, it } from "vitest";
import { findLinked, linkedFile, linkedMessageParts } from "./message-parts";

const parts = (body: string) => linkedMessageParts(body, () => null);

describe("links to a file on this PC (A13 point 35)", () => {
  it.each([
    ["angle brackets", "[Open the page](<C:/My Work/page.html>)", "Open the page"],
    ["file address", "[Open the page](file:///C:/My%20Work/page.html)", "Open the page"],
    ["file address with spaces", "[Open the page](file:///C:/My Work/page.html)", "Open the page"],
    ["path with spaces", "[Open the page](C:/My Work/page.html)", "Open the page"],
    ["bare path", "C:/My Work/page.html", "page.html"],
    ["path as its own label", "[C:/My Work/page.html](<C:/My Work/page.html>)", "page.html"],
  ])("%s", (_name, body, label) => {
    const made = parts(`Here: ${body}. Done.`);
    expect(made).toEqual([
      { text: "Here: " },
      { text: label, file: "C:/My Work/page.html" },
      { text: ". Done." },
    ]);
  });

  it("keeps brackets in a folder name and a label written as code", () => {
    expect(parts("[`page.html`](C:/Work (new)/page.html)")).toEqual([
      { text: "page.html", file: "C:/Work (new)/page.html" },
    ]);
  });

  it("links a file named without its folder", () => {
    expect(parts("[page](out/page.html)")).toEqual([{ text: "page", file: "out/page.html" }]);
  });

  it("shows a path in code marks as a link too", () => {
    expect(parts("Saved `C:\\Work\\a.md`")).toEqual([
      { text: "Saved " },
      { text: "a.md", file: "C:\\Work\\a.md" },
    ]);
  });

  it("drops the bold marks around a link", () => {
    expect(parts("**[page](<C:/a b/page.html>)** made")).toEqual([
      { text: "page", file: "C:/a b/page.html" },
      { text: " made" },
    ]);
  });

  it("finds the answer's own card, however the path is written", () => {
    const card = linkedFile("C:\\Work\\out\\page.html");
    expect(findLinked("c:/work/out/page.html", [card])).toBe(card);
    expect(findLinked("out/page.html", [card])).toBe(card);
    expect(findLinked("C:/Other/page.html", [card])).toBeUndefined();
  });

  it("does not touch web links, network paths or commands", () => {
    expect(parts("[a](https://a.test/x)")).toEqual([{ text: "a", url: "https://a.test/x" }]);
    expect(parts("[a](\\\\server\\x.html)")[0].file).toBeUndefined();
    expect(parts("`node C:/Work/a.js --fast`")).toEqual([{ text: "`node C:/Work/a.js --fast`" }]);
  });
});
