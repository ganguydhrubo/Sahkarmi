import { batch, createMemo, createSignal, onCleanup, onMount } from "solid-js";

/**
 * One observer for every line. It brings the widths itself, once the page is laid out: a line
 * that asked for its own width laid the whole window out again for each of 100 coworkers, and
 * woke the rows out of view that the browser had left alone (A7).
 */
const lines = new Map<Element, (width: number) => void>();
let observer: ResizeObserver | undefined;
function watch(element: Element, onWidth: (width: number) => void): void {
  observer ??= new ResizeObserver((entries) =>
    batch(() => {
      for (const entry of entries) lines.get(entry.target)?.(entry.contentRect.width);
    }),
  );
  lines.set(element, onWidth);
  observer.observe(element);
}
function unwatch(element: Element): void {
  lines.delete(element);
  observer?.unobserve(element);
}

/**
 * One line of text that slides slowly to show its hidden end when it is too long for its box
 * (a coworker's status in the team list), then slides back. Short text stays still. The full
 * text is also the tooltip. Reduced motion keeps the usual "…" ending.
 */
export function ScrollLine(props: {
  text: string;
  class?: string;
  classList?: Record<string, boolean>;
}) {
  let box: HTMLSpanElement | undefined;
  let inner: HTMLSpanElement | undefined;
  const [room, setRoom] = createSignal(0);
  const [needed, setNeeded] = createSignal(0);
  const distance = createMemo(() => {
    const extra = room() > 0 ? Math.ceil(needed() - room()) : 0;
    return extra > 4 ? extra : 0;
  });

  onMount(() => {
    if (box) watch(box, setRoom);
    if (inner) watch(inner, setNeeded);
    onCleanup(() => {
      if (box) unwatch(box);
      if (inner) unwatch(inner);
    });
  });

  return (
    <span
      ref={box}
      class={`scroll-line ${props.class ?? ""}`}
      classList={{ ...props.classList, "scroll-line-moving": distance() > 0 }}
      title={props.text}
      style={{
        "--scroll-distance": `-${distance()}px`,
        // About 30 px a second, never faster than 6 s for the whole back-and-forth.
        "--scroll-time": `${Math.max(6, Math.round((distance() / 30) * 2 + 4))}s`,
      }}
    >
      <span ref={inner} class="scroll-line-text">
        {props.text}
      </span>
    </span>
  );
}
