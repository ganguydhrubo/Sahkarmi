// @vitest-environment node
/**
 * Motion budget for the built renderer CSS (out/renderer/assets). Run after `bun run build`.
 * Animations must move only `opacity` and `transform`, which the compositor runs without
 * layout or paint; anything that loops forever must be on the allow-list below; blur behind
 * glass is expensive on every frame, so only a couple of places may use it.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ASSETS = join(import.meta.dirname, "..", "out", "renderer", "assets");
const built = existsSync(ASSETS);

/** Properties a keyframe must never animate: each one costs layout or paint per frame. */
const NON_COMPOSITED = [
  "box-shadow",
  "background",
  "background-color",
  "background-position",
  "border-color",
  "color",
  "width",
  "height",
  "padding",
  "filter",
  "stroke-dashoffset",
];

/**
 * Keyframes allowed to loop forever. Each is opacity/transform only (the first test checks that)
 * and runs only while something is really happening or a page is open, never at idle.
 */
const INFINITE_ALLOW_LIST = [
  /^status-breathe$/,
  /^status-pulse$/, // the "working" ring, while a coworker works
  /^rail-turn$/, // the team rail's working ring, only while a coworker really works
  /^voice-pulse$/, // while the mic records
  /^[\w-]*spin[\w-]*$/, // loading spinners, while loading
  /^(sidebar-thinking-dot|agent-activity-dot|plan-step-pulse|activity-shimmer)$/, // while working
  /^(board-working|teach-live-dot|work-[\w-]+)$/, // a coworker's live work badge
  /^aura-(twinkle|diya)$/, // the avatar aura, while working or waiting
  /^agentBlink$/, // hovered avatar, or one whose coworker works
  /^browser-(control-pulse|tab-control-glow(-layer)?)$/, // while the AI drives the browser
  /^home-brain-step$/, // while the person types a job on Home
  /^orch-alive$/, // Team project: the lead's dot, only while it plans a project
  /^host-flow$/, // Phone Host settings, while the host is on
  /^tour-breathe$/, // the ring round the lit part, only while the tour is open
  /^muse-bar$/, // Meta Muse: only while Meta's installer runs
  /^about-(spin|letter-float|face-breathe|world-scroll)$/, // the About page, while it is open
  /^office-/,
  /^pixel-/,
  /^crew-/,
];

const MAX_BACKDROP_FILTERS = 2;

/**
 * The workflow editor's stylesheet belongs to the Visual Workflows branch (ux/0.41-workflow,
 * WF-1..WF-14), which reworks its motion (wfc-flow, wf-blink, solid-flow's dashdraw). Remove
 * this exclusion when that branch merges.
 */
const OWNED_ELSEWHERE = [/^WorkflowsView-/];

function builtCss(): { file: string; css: string }[] {
  return readdirSync(ASSETS)
    .filter((file) => file.endsWith(".css") && !file.startsWith("katex-"))
    .filter((file) => !OWNED_ELSEWHERE.some((rule) => rule.test(file)))
    .map((file) => ({ file, css: readFileSync(join(ASSETS, file), "utf8") }));
}

/** Each @keyframes block as {name, body}; handles the minified one-line form. */
function keyframeBlocks(css: string): { name: string; body: string }[] {
  const blocks: { name: string; body: string }[] = [];
  const start = /@(?:-webkit-)?keyframes\s+([\w-]+)\s*\{/g;
  for (let match = start.exec(css); match; match = start.exec(css)) {
    let depth = 1;
    let index = start.lastIndex;
    while (index < css.length && depth > 0) {
      if (css[index] === "{") depth++;
      else if (css[index] === "}") depth--;
      index++;
    }
    blocks.push({ name: match[1], body: css.slice(start.lastIndex, index - 1) });
  }
  return blocks;
}

/** Properties declared inside a keyframe body. */
function animatedProperties(body: string): string[] {
  const names = new Set<string>();
  for (const match of body.matchAll(/(?:^|[{;])\s*([a-z-]+)\s*:/g)) names.add(match[1]);
  return [...names];
}

/** Names of animations that run `infinite`, from `animation` and `animation-*` declarations. */
function infiniteAnimations(css: string): string[] {
  const names = new Set<string>();
  for (const match of css.matchAll(/animation\s*:\s*([^;}]+)/g)) {
    // Drop var(...)/calc(...) so their commas do not split one animation into two.
    let value = match[1];
    for (let previous = ""; previous !== value; ) {
      previous = value;
      value = value.replace(/\([^()]*\)/g, "");
    }
    if (!/\binfinite\b/.test(value)) continue;
    for (const part of value.split(",")) {
      if (!/\binfinite\b/.test(part)) continue;
      const name = part
        .trim()
        .split(/\s+/)
        .find(
          (token) =>
            /^[a-z][\w-]*$/i.test(token) &&
            !/^(infinite|linear|ease|ease-in|ease-out|ease-in-out|alternate|alternate-reverse|reverse|normal|both|forwards|backwards|none|running|paused|step-start|step-end)$/.test(
              token,
            ),
        );
      if (name) names.add(name);
    }
  }
  return [...names];
}

describe.skipIf(!built)("renderer motion budget (run `bun run build` first)", () => {
  const files = built ? builtCss() : [];

  it("no keyframe animates layout or paint properties", () => {
    const bad: string[] = [];
    for (const { file, css } of files) {
      for (const { name, body } of keyframeBlocks(css)) {
        const props = animatedProperties(body).filter((prop) => NON_COMPOSITED.includes(prop));
        if (props.length) bad.push(`${file} @keyframes ${name}: ${props.join(", ")}`);
      }
    }
    expect(bad, bad.join("\n")).toEqual([]);
  });

  it("only allow-listed animations loop forever", () => {
    const bad: string[] = [];
    for (const { file, css } of files) {
      for (const name of infiniteAnimations(css)) {
        if (!INFINITE_ALLOW_LIST.some((rule) => rule.test(name))) bad.push(`${file}: ${name}`);
      }
    }
    expect(bad, bad.join("\n")).toEqual([]);
  });

  it(`at most ${MAX_BACKDROP_FILTERS} backdrop-filter declarations`, () => {
    const found: string[] = [];
    for (const { file, css } of files) {
      for (const match of css.matchAll(/(?:-webkit-)?backdrop-filter\s*:\s*([^;}]+)/g)) {
        if (match[0].startsWith("-webkit-") || /^\s*none\b/.test(match[1])) continue;
        found.push(`${file}: ${match[0]}`);
      }
    }
    expect(found.length, found.join("\n")).toBeLessThanOrEqual(MAX_BACKDROP_FILTERS);
  });

  it("each keyframe name is defined once", () => {
    const seen = new Map<string, number>();
    for (const { css } of files) {
      for (const { name } of keyframeBlocks(css)) seen.set(name, (seen.get(name) ?? 0) + 1);
    }
    const twice = [...seen].filter(([, count]) => count > 1).map(([name]) => name);
    expect(twice, `defined more than once: ${twice.join(", ")}`).toEqual([]);
  });

  it("reduced motion stops animations with !important", () => {
    const entry = files.find(({ file }) => file.startsWith("index-"));
    expect(entry).toBeDefined();
    const reduced = entry?.css.match(/prefers-reduced-motion:\s*reduce\)\s*\{([\s\S]*?)\}\s*\}/g);
    expect(
      reduced?.some((block) => /animation-duration:\s*[^;}]*!important/.test(block)),
      "no reduced-motion reset with animation-duration ... !important",
    ).toBe(true);
  });
});

describe("the Simple rail never clips what opens beside it", () => {
  it("has no overflow on .simple-rail (source CSS)", () => {
    // More, the usage ring and Support open beside the rail. With overflow on the rail (P1-2 once
    // had it) they were drawn outside the clip and every click fell on the page behind them.
    const source = join(import.meta.dirname, "..", "src", "renderer", "src", "revamp.css");
    const css = readFileSync(source, "utf8");
    const rules = [...css.matchAll(/(^|\n)\.simple-rail\s*\{([^}]*)\}/g)].map((match) => match[2]);
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) expect(rule).not.toMatch(/overflow/);
  });
});
