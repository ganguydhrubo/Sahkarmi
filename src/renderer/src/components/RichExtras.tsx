import { createResource, type JSX, Show } from "solid-js";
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

export function MermaidDiagram(props: { code: string; fallback: JSX.Element }) {
  const [svg] = createResource(() => props.code, drawDiagram);
  return (
    <Show
      when={!svg.loading}
      fallback={<div class="md-diagram md-diagram-loading">{t("mdDrawing")}</div>}
    >
      <Show when={svg()} fallback={props.fallback}>
        {(markup) => <figure class="md-diagram" aria-label={t("mdDiagram")} innerHTML={markup()} />}
      </Show>
    </Show>
  );
}

export function MathBlock(props: { tex: string; fallback: JSX.Element }) {
  const [html] = createResource(() => props.tex, typesetMath);
  return (
    <Show when={!html.loading} fallback={<div class="md-math">{props.tex}</div>}>
      <Show when={html()} fallback={props.fallback}>
        {(markup) => <div class="md-math" innerHTML={markup()} />}
      </Show>
    </Show>
  );
}
