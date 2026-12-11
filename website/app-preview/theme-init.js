(() => {
  // One look only (light). An old saved "dark" or a dark Windows must not flash dark at start.
  try {
    document.documentElement.dataset.theme = "light";
    // The main process registers its handlers a moment after this script runs: wait for ready.
    const api = window.sahkarmi;
    void (api?.ready ? api.ready() : Promise.resolve())
      .then(() => api?.setTheme?.("light"))
      .catch(() => undefined);
  } catch {
    /* The light look is also the stylesheet default. */
  }
})();
