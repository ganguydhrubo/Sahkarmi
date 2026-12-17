import { describe, expect, it } from "vitest";
import source from "./index.html?raw";

function parse(): Document {
  return new DOMParser().parseFromString(source, "text/html");
}

describe("renderer index.html", () => {
  it("is an HTML5 document in English", () => {
    expect(source.trimStart().toLowerCase().startsWith("<!doctype html>")).toBe(true);
    expect(parse().documentElement.getAttribute("lang")).toBe("en");
  });

  it("declares UTF-8, the viewport and both colour schemes", () => {
    const head = parse().head;
    expect(head.querySelector("meta[charset]")?.getAttribute("charset")?.toUpperCase()).toBe(
      "UTF-8",
    );
    expect(head.querySelector('meta[name="viewport"]')?.getAttribute("content")).toBe(
      "width=device-width, initial-scale=1.0",
    );
    expect(head.querySelector('meta[name="color-scheme"]')?.getAttribute("content")).toBe(
      "light dark",
    );
  });

  it("has no meta CSP; the policy comes from the main process header", () => {
    expect(parse().querySelector('meta[http-equiv="Content-Security-Policy" i]')).toBeNull();
  });

  it("runs the theme script in the head as a blocking classic script", () => {
    const scripts = [...parse().head.querySelectorAll("script")];
    expect(scripts).toHaveLength(1);
    expect(scripts[0].getAttribute("src")).toBe("/theme-init.js");
    expect(scripts[0].hasAttribute("type")).toBe(false);
    expect(scripts[0].hasAttribute("async")).toBe(false);
    expect(scripts[0].hasAttribute("defer")).toBe(false);
  });

  it("has no inline script bodies (the CSP forbids them)", () => {
    for (const script of parse().querySelectorAll("script")) {
      expect(script.getAttribute("src")).toBeTruthy();
      expect(script.textContent?.trim()).toBe("");
    }
  });

  it("sets the icon and title", () => {
    // The refined two-form mark as SVG, with the PNG kept for anything that cannot draw SVG.
    const icon = parse().head.querySelector('link[rel="icon"]');
    expect(icon?.getAttribute("type")).toBe("image/svg+xml");
    expect(icon?.getAttribute("href")).toBe("/src/assets/logo.svg");
    const fallback = parse().head.querySelector('link[rel="alternate icon"]');
    expect(fallback?.getAttribute("type")).toBe("image/png");
    expect(fallback?.getAttribute("href")).toBe("/src/assets/favicon.png");
    expect(parse().title).toBe("Sahkarmi (Coworkers)");
  });

  it("has the noscript notice, the root and the module entry in the body", () => {
    const body = parse().body;
    expect(body.querySelector("noscript")?.textContent?.trim()).toBe(
      "Sahkarmi requires JavaScript to run.",
    );
    const root = body.querySelector("#root");
    expect(root).not.toBeNull();
    expect(root?.tagName).toBe("DIV");
    expect(root?.childElementCount).toBe(0);
    const entry = body.querySelector('script[type="module"]');
    expect(entry?.getAttribute("src")).toBe("/src/index.tsx");
  });
});
