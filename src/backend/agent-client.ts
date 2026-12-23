import type { AgentProviderId } from "../shared/ipc";
import type { AppServerNotification, AppServerRequest, RequestId, RpcError } from "./protocol";

/** The engine a client speaks to; one of the shared provider ids. */
export type AgentProvider = AgentProviderId;

/** What every engine client offers the agent service. */
export interface AgentClient {
  readonly provider: AgentProvider;
  readonly running: boolean;
  /** Its program, when one is open (its memory is measured by it). */
  readonly pid?: number | undefined;
  start(): void;
  stop(): Promise<void>;
  request<T>(method: string, params: unknown, timeoutMs?: number): Promise<T>;
  notify(method: string, params?: unknown): void;
  respond(id: RequestId, result: unknown): void;
  respondError(id: RequestId, error: RpcError): void;
  on(event: "notification", listener: (notification: AppServerNotification) => void): this;
  on(event: "request", listener: (request: AppServerRequest) => void): this;
  on(event: "diagnostic", listener: (message: string) => void): this;
  once(event: "exit", listener: (error: Error) => void): this;
}
