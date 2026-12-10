import { createResource, createSignal, type JSX, onCleanup, Show } from "solid-js";
import { t } from "../i18n";

/**
 * Diagrams (```mermaid) and maths ($$ … $$, ```math) in replies. The libraries are big, so they
 * load only the first time a reply has one: the app starts as light as before. Anything that
 * cannot be drawn shows as the plain code it came as.
 */

function isDark(): boolean {
  const chosen = document.documentElement.dataset.theme;
  if (chosen) return chosen === "dark";
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

let mermaidReady: Promise<typeof import("mermaid").default> | null = null;
let diagramCount = 0;

function loadMermaid() {
  mermaidReady ??= import("mermaid").then(({ default: mermaid }) => {
    mermaid.initialize({
      startOnLoad: false,
      // "strict": no HTML labels, no clicks, no scripts; the output is sanitised.
      securityLevel: "strict",
      theme: isDark() ? "dark" : "neutral",
      fontFamily: "inherit",
    });
    return mermaid;
  });
  return mermaidReady;
}

/** The SVG for a diagram, or null when it cannot be drawn. */
export async function drawDiagram(source: string): Promise<string | null> {
  try {
    const mermaid = await loadMermaid();
    if (!(await mermaid.parse(source, { suppressErrors: true }))) return null;
    diagramCount += 1;
    const { svg } = await mermaid.render(`sahkarmi-diagram-${diagramCount}`, source);
    return svg;
  } catch {
    return null;
  }
}

/** KaTeX's HTML for a formula, or null when it cannot be typeset. */
export async function typesetMath(source: string): Promise<string | null> {
  try {
    const [{ default: katex }] = await Promise.all([
      import("katex"),
      import("katex/dist/katex.min.css"),
    ]);
    return katex.renderToString(source, {
      displayMode: true,
      throwOnError: false,
      // No \href, \url or HTML extensions from a reply.
      trust: false,
      strict: "ignore",
      output: "htmlAndMathml",
    });
  } catch {
    return null;
  }
}

/** How far outside the chat's visible part a diagram or formula is already drawn. */
const NEAR_MARGIN = "800px 0px";

/**
 * True once the element comes within NEAR_MARGIN of the screen (new-5). A long chat with many
 * diagrams or formulas opens at once: each is drawn only when the owner scrolls near it, and
 * shows as its plain code until then. Without IntersectionObserver (tests) it is near at once.
 */
export function createNear(): [ref: (element: Element) => void, near: () => boolean] {
  const [near, setNear] = createSignal(typeof IntersectionObserver === "undefined");
  const ref = (element: Element) => {
    if (near()) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: NEAR_MARGIN },
    );
    observer.observe(element);
    onCleanup(() => observer.disconnect());
  };
  return [ref, near];
}

export function MermaidDiagram(props: { code: string; fallback: JSX.Element }) {
  const [ref, near] = createNear();
  const [svg] = createResource(() => (near() ? props.code : false), drawDiagram);
  return (
    <div ref={ref} class="md-near">
      <Show
        when={!svg.loading}
        fallback={<div class="md-diagram md-diagram-loading">{t("mdDrawing")}</div>}
      >
        <Show when={svg()} fallback={props.fallback}>
          {(markup) => (
            <figure class="md-diagram" aria-label={t("mdDiagram")} innerHTML={markup()} />
          )}
        </Show>
      </Show>
    </div>
  );
}

export function MathBlock(props: { tex: string; fallback: JSX.Element }) {
  const [ref, near] = createNear();
  const [html] = createResource(() => (near() ? props.tex : false), typesetMath);
  return (
    <div ref={ref} class="md-near">
      <Show when={!html.loading} fallback={<div class="md-math">{props.tex}</div>}>
        <Show when={html()} fallback={props.fallback}>
          {(markup) => <div class="md-math" innerHTML={markup()} />}
        </Show>
      </Show>
    </div>
  );
}
