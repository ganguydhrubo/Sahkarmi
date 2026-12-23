import { describe, expect, it } from "vitest";
import { localFilePath, localFilesNamed } from "./local-file";

describe("localFilePath (A13 point 35: the ways models write a local path)", () => {
  it.each([
    ["<C:/Users/A B/page.html>", "C:/Users/A B/page.html"],
    ["file:///C:/Users/A%20B/page.html", "C:/Users/A B/page.html"],
    ["<file:///C:/Users/A B/page.html>", "C:/Users/A B/page.html"],
    ["C:\\Users\\A B\\page.html", "C:\\Users\\A B\\page.html"],
    ["/C:/Users/A/page.html", "C:/Users/A/page.html"],
    ["C:/Users/A/page.html:12", "C:/Users/A/page.html"],
    ["C:/Users/A/page.html#L12", "C:/Users/A/page.html"],
    ["/Users/a/page.html", "/Users/a/page.html"],
    ["C:/Users/A/100% done.md", "C:/Users/A/100% done.md"],
  ])("reads %s", (raw, path) => expect(localFilePath(raw)).toBe(path));

  it.each([
    "https://a.test/x.html",
    "page.html",
    "\\\\server\\share\\x.html",
    "file://server/share/x.html",
    "//server/x.html",
    "javascript:alert(1)",
    "C:/a/../b\u0000.md",
  ])("refuses %s", (raw) => expect(localFilePath(raw)).toBeNull());
});

describe("localFilesNamed", () => {
  it("finds linked, quoted and bare paths once each, in order", () => {
    const text = [
      "Made [the page](<C:/Work/My UI/page.html>) and [notes](file:///C:/Work/notes.md).",
      "Also `C:\\Work\\data.csv`, and C:/Work/My UI/plan v2.docx. Done.",
      "Again: C:/Work/notes.md",
    ].join("\n");
    expect(localFilesNamed(text)).toEqual([
      "C:/Work/My UI/page.html",
      "C:/Work/notes.md",
      "C:\\Work\\data.csv",
      "C:/Work/My UI/plan v2.docx",
    ]);
  });

  it("leaves web addresses and plain words alone", () => {
    expect(localFilesNamed("See https://a.test/C:/x.html and report.md, ratio a:/b")).toEqual([]);
  });
});
