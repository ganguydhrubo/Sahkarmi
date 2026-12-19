/** Process-time marks for the first usable screen and the older window-ready event. */
export class StartupMeasurement {
  firstScreenMs: number | null = null;
  readyToShowMs: number | null = null;

  firstScreen(ms: number): number | null {
    if (this.firstScreenMs !== null || !Number.isFinite(ms) || ms <= 0) return null;
    this.firstScreenMs = ms;
    return ms;
  }

  readyToShow(ms: number): number | null {
    if (this.readyToShowMs !== null || !Number.isFinite(ms) || ms <= 0) return null;
    this.readyToShowMs = ms;
    return ms;
  }
}
