/**
 * Calls `act` while the element is in view, until the answer is called. A page part made from a
 * template still belongs to the template's own document when this begins; the browser engine then
 * keeps the observer for ever, even switched off, and with it everything its function can reach:
 * the whole page that was left (28 Dec: 30 old Activity lists in memory). So `act` is let go.
 */
export function watchSeen(
  element: Element,
  act: () => void,
  options?: IntersectionObserverInit,
): () => void {
  if (typeof IntersectionObserver === "undefined") return () => undefined;
  let wanted: (() => void) | null = act;
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) wanted?.();
  }, options);
  observer.observe(element);
  return () => {
    wanted = null;
    observer.disconnect();
  };
}
