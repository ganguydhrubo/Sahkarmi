// @vitest-environment node

import { EventEmitter } from "node:events";
import { describe, expectTypeOf, it } from "vitest";
import type { AgentClient, AgentProvider } from "./agent-client";
import type { RequestId, RpcError } from "./protocol";

class StubEngine extends EventEmitter implements AgentClient {
  readonly provider: AgentProvider = "codex";
  running = false;
  start(): void {
    this.running = true;
  }
  async stop(): Promise<void> {
    this.running = false;
  }
  request<T>(_method: string, _params: unknown, _timeoutMs?: number): Promise<T> {
    return Promise.resolve(undefined as T);
  }
  notify(_method: string, _params?: unknown): void {}
  respond(_id: RequestId, _result: unknown): void {}
  respondError(_id: RequestId, _error: RpcError): void {}
}

describe("AgentClient contract", () => {
  it("is satisfied by an event emitter with the listed members", () => {
    const engine: AgentClient = new StubEngine();
    expectTypeOf(engine.provider).toEqualTypeOf<AgentProvider>();
    expectTypeOf(engine.running).toEqualTypeOf<boolean>();
    expectTypeOf(engine.stop).returns.toEqualTypeOf<Promise<void>>();
    expectTypeOf(engine.on("diagnostic", () => {})).toEqualTypeOf<AgentClient>();
    expectTypeOf(engine.once("exit", () => {})).toEqualTypeOf<AgentClient>();
  });

  it("names engines with the shared provider ids", () => {
    expectTypeOf<"codex">().toMatchTypeOf<AgentProvider>();
  });
});
