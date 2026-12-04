import { render } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import type { BotAvatarColor, BotAvatarShape } from "../../../shared/ipc";
import { BOT_AVATAR_COLORS, BOT_AVATAR_SHAPES } from "../../../shared/ipc";
import { AgentMark } from "./AgentMark";

function mark(props: { shape?: BotAvatarShape; color?: BotAvatarColor } = {}): SVGSVGElement {
  const { container } = render(() => <AgentMark {...props} />);
  const svg = container.querySelector("svg");
  if (!svg) throw new Error("no svg");
  return svg;
}

function head(svg: SVGSVGElement): Element {
  const el = svg.querySelector(".agent-mark__head-3d");
  if (!el) throw new Error("no head");
  return el;
}

/** The head's outline only: the element without its paint and class. */
function outline(svg: SVGSVGElement): string {
  const copy = head(svg).cloneNode(true) as Element;
  for (const name of ["fill", "stroke", "stroke-width", "class", "style"]) {
    copy.removeAttribute(name);
  }
  return copy.outerHTML;
}

/** Every literal colour painted in the drawing, sorted. */
function paint(svg: SVGSVGElement): string[] {
  const values: string[] = [];
  for (const el of svg.querySelectorAll("*")) {
    for (const name of ["fill", "stroke", "stop-color"]) {
      const value = el.getAttribute(name);
      if (value && !value.startsWith("url(") && value !== "none") values.push(value.toLowerCase());
    }
  }
  return values.sort();
}

function gradientOf(svg: SVGSVGElement): Element {
  const fill = head(svg).getAttribute("fill") ?? "";
  const match = /^url\(#(.+)\)$/.exec(fill.trim());
  if (!match) throw new Error(`head fill is not a url reference: ${fill}`);
  const gradient = Array.from(svg.querySelectorAll("radialGradient")).find(
    (g) => g.id === match[1],
  );
  if (!gradient) throw new Error("gradient not found in this svg");
  return gradient;
}

describe("AgentMark", () => {
  it("is a decorative 100 by 100 svg with the mark classes", () => {
    const svg = mark();
    expect(svg).toHaveClass("agent-mark", "agent-mark-3d");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(
      svg
        .getAttribute("viewBox")
        ?.trim()
        .split(/[\s,]+/),
    ).toEqual(["0", "0", "100", "100"]);
  });

  it("groups the two eyes for the blink animation", () => {
    const eyes = mark().querySelector(".agent-mark__eyes");
    expect(eyes?.tagName.toLowerCase()).toBe("g");
    expect(eyes?.children.length).toBeGreaterThanOrEqual(2);
  });

  it("fills the head with a radial gradient defined in the same svg", () => {
    const svg = mark({ shape: "pebble", color: "blue" });
    const gradient = gradientOf(svg);
    expect(gradient.closest("defs")).not.toBeNull();
    expect(gradient.querySelectorAll("stop").length).toBeGreaterThanOrEqual(3);
  });

  it("defaults to the blob shape and the orange scheme", () => {
    const plain = mark();
    const explicit = mark({ shape: "blob", color: "orange" });
    expect(outline(plain)).toBe(outline(explicit));
    expect(paint(plain)).toEqual(paint(explicit));
    expect(gradientOf(plain).id).toBe(gradientOf(explicit).id);
  });

  it("draws a different head outline for every shape", () => {
    const outlines = BOT_AVATAR_SHAPES.map((shape) => outline(mark({ shape })));
    expect(new Set(outlines).size).toBe(BOT_AVATAR_SHAPES.length);
    const bare = head(mark()).cloneNode(false) as Element;
    for (const name of ["fill", "stroke", "stroke-width", "class", "style"]) {
      bare.removeAttribute(name);
    }
    expect(bare.attributes.length + head(mark()).children.length).toBeGreaterThan(0);
  });

  it("keeps the head outline when only the colour changes", () => {
    expect(outline(mark({ shape: "cloud", color: "red" }))).toBe(
      outline(mark({ shape: "cloud", color: "gray" })),
    );
  });

  it("paints every colour scheme differently", () => {
    const fingerprints = BOT_AVATAR_COLORS.map((color) => paint(mark({ color })).join("|"));
    expect(new Set(fingerprints).size).toBe(BOT_AVATAR_COLORS.length);
  });

  it("uses a different gradient for every colour scheme", () => {
    const stops = BOT_AVATAR_COLORS.map((color) =>
      Array.from(gradientOf(mark({ color })).querySelectorAll("stop"))
        .map((stop) => stop.getAttribute("stop-color") ?? "")
        .join("|"),
    );
    expect(new Set(stops).size).toBe(BOT_AVATAR_COLORS.length);
  });

  it("falls back to the orange scheme for an unknown colour", () => {
    const unknown = mark({ shape: "hex", color: "teal" as unknown as BotAvatarColor });
    expect(paint(unknown)).toEqual(paint(mark({ shape: "hex", color: "orange" })));
  });

  it("gives each shape and colour pair its own gradient id", () => {
    const ids = new Set<string>();
    for (const shape of BOT_AVATAR_SHAPES) {
      for (const color of ["orange", "violet"] as const) {
        ids.add(gradientOf(mark({ shape, color })).id);
      }
    }
    expect(ids.size).toBe(BOT_AVATAR_SHAPES.length * 2);
    expect(gradientOf(mark({ shape: "wedge", color: "brown" })).id).toBe(
      gradientOf(mark({ shape: "wedge", color: "brown" })).id,
    );
  });
});
