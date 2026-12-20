// Keep the first render independent of the interactive layers.
// Ordered classic scripts share the language dictionary with the selector.
function enhanceHome() {
  // Apply the later sheets together so intermediate themes never replace the hero.
  const sheets = [...document.querySelectorAll("link.home-styles")];
  Promise.all(sheets.map(link => link.sheet || document.readyState === 'complete' ? true : new Promise(resolve => {
    link.onload = link.onerror = resolve;
    window.addEventListener('load', resolve, { once: true });
  }))).then(() => sheets.forEach(link => { link.media = "all"; }));
  const film = document.createElement("link");
  film.rel = "stylesheet";
  film.href = "/assets/cinema.css";
  document.querySelector('link[href="/assets/structure.css"]').before(film);
  for (const name of ["structure", "home-runtime", "site-lang", "horizon", "cinema", "world-map"]) {
    const script = document.createElement("script");
    script.async = false;
    script.src = "/assets/" + name + ".js";
    document.body.append(script);
  }
}
if (window.PerformanceObserver?.supportedEntryTypes?.includes("paint")) {
  const observer = new PerformanceObserver(list => {
    if (!list.getEntriesByName("first-contentful-paint").length) return;
    observer.disconnect();
    enhanceHome();
  });
  observer.observe({ type: "paint", buffered: true });
} else requestAnimationFrame(() => requestAnimationFrame(enhanceHome));
