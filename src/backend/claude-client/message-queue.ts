import type { SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";

/**
 * A push-driven async stream: the prompt the Claude SDK reads user messages from. Values pushed
 * before anyone reads are kept in order; closing it ends every reader.
 */
export class AsyncMessageQueue implements AsyncIterable<SDKUserMessage> {
  readonly #buffer: SDKUserMessage[] = [];
  readonly #waiting: Array<(result: IteratorResult<SDKUserMessage>) => void> = [];
  #closed = false;

  push(value: SDKUserMessage): void {
    if (this.#closed) throw new Error("Claude input queue is closed.");
    const reader = this.#waiting.shift();
    if (reader) reader({ done: false, value });
    else this.#buffer.push(value);
  }

  close(): void {
    this.#closed = true;
    for (const reader of this.#waiting.splice(0)) reader({ done: true, value: undefined });
  }

  [Symbol.asyncIterator](): AsyncIterator<SDKUserMessage> {
    return {
      next: () => {
        if (this.#buffer.length > 0) {
          return Promise.resolve({ done: false, value: this.#buffer.shift() as SDKUserMessage });
        }
        if (this.#closed) return Promise.resolve({ done: true, value: undefined });
        return new Promise((resolve) => this.#waiting.push(resolve));
      },
    };
  }
}
