/**
 * Runs the agent service's start-up at most once successfully. Concurrent callers share one
 * attempt, a failed attempt can be retried, and ready callbacks fire once after the first success.
 */
export class AgentInitializationGate {
  private attempt: Promise<void> | null = null;
  private succeeded = false;
  private pending: Array<() => void> = [];

  constructor(private readonly initialize: () => Promise<void>) {}

  start(): Promise<void> {
    if (this.attempt) return this.attempt;
    const attempt = this.initialize().then(
      () => {
        this.succeeded = true;
        const queued = this.pending;
        this.pending = [];
        for (const callback of queued) callback();
      },
      (error: unknown) => {
        if (this.attempt === attempt) this.attempt = null;
        throw error;
      },
    );
    this.attempt = attempt;
    return attempt;
  }

  onReady(callback: () => void): void {
    if (this.succeeded) {
      callback();
      return;
    }
    this.pending.push(callback);
  }
}
