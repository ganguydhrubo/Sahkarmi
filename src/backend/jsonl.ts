import { isRpcMessage, type RpcMessage } from "./protocol";

const SKIPPED_LINE_LIMIT = 500;

/**
 * Splits a newline-delimited JSON-RPC byte or text stream into messages.
 * With a skip callback, unusable lines are reported and dropped; without one they throw.
 */
export class JsonLineDecoder {
  readonly #reportSkipped: ((line: string) => void) | undefined;
  #textDecoder = new TextDecoder("utf-8");
  #pending = "";

  constructor(onSkipped?: (line: string) => void) {
    this.#reportSkipped = onSkipped;
  }

  push(chunk: Uint8Array | string): RpcMessage[] {
    this.#append(chunk, true);
    return this.#drainCompleteLines();
  }

  end(chunk?: Uint8Array | string): RpcMessage[] {
    if (chunk !== undefined) this.#append(chunk, true);
    this.#pending += this.#textDecoder.decode();
    this.#textDecoder = new TextDecoder("utf-8");
    const messages = this.#drainCompleteLines();
    const rest = this.#pending;
    this.#pending = "";
    const parsed = this.#parseLine(rest);
    if (parsed) messages.push(parsed);
    return messages;
  }

  #append(chunk: Uint8Array | string, stream: boolean): void {
    this.#pending +=
      typeof chunk === "string" ? chunk : this.#textDecoder.decode(chunk, { stream });
  }

  #drainCompleteLines(): RpcMessage[] {
    const messages: RpcMessage[] = [];
    let newline = this.#pending.indexOf("\n");
    while (newline !== -1) {
      const line = this.#pending.slice(0, newline);
      this.#pending = this.#pending.slice(newline + 1);
      const parsed = this.#parseLine(line);
      if (parsed) messages.push(parsed);
      newline = this.#pending.indexOf("\n");
    }
    return messages;
  }

  #parseLine(raw: string): RpcMessage | null {
    const line = raw.trim();
    if (!line) return null;
    let value: unknown;
    try {
      value = JSON.parse(line);
    } catch (error) {
      if (this.#reportSkipped) {
        this.#reportSkipped(line.slice(0, SKIPPED_LINE_LIMIT));
        return null;
      }
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`Invalid JSONL from Codex App Server: ${reason}`);
    }
    if (isRpcMessage(value)) return value;
    if (this.#reportSkipped) {
      this.#reportSkipped(line.slice(0, SKIPPED_LINE_LIMIT));
      return null;
    }
    throw new Error("Invalid JSON-RPC message from Codex App Server.");
  }
}
