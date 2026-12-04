// Wire types for JSON-RPC traffic with agent servers, plus small guards for unknown JSON.

export type RequestId = string | number;

export interface RpcRequest {
  method: string;
  id: RequestId;
  params?: unknown;
}

export interface RpcNotification {
  method: string;
  params?: unknown;
}

export interface RpcError {
  code: number;
  message: string;
  data?: unknown;
}

export interface RpcResponse {
  id: RequestId;
  result?: unknown;
  error?: RpcError;
}

export type RpcMessage = RpcRequest | RpcNotification | RpcResponse;

export interface DynamicToolCallParams {
  threadId: string;
  turnId: string;
  callId: string;
  namespace: string | null;
  tool: string;
  arguments: unknown;
  /** Set by the app from the thread owner; never trusted from model output. */
  botId?: string;
}

export interface DynamicToolResult {
  contentItems: Array<
    { type: "inputText"; text: string } | { type: "inputImage"; imageUrl: string }
  >;
  success: boolean;
}

export interface AppServerNotification {
  method: string;
  params: unknown;
}

export interface AppServerRequest {
  method: string;
  id: RequestId;
  params: unknown;
}

export interface AccountReadResult {
  account: { type: string; email?: string | null; planType?: string | null } | null;
  requiresOpenaiAuth: boolean;
}

export interface AccountRateLimitWindowResult {
  usedPercent?: number | null;
  windowDurationMins?: number | null;
  resetsAt?: number | null;
}

export interface AccountRateLimitResult {
  limitId?: string | null;
  primary?: AccountRateLimitWindowResult | null;
  secondary?: AccountRateLimitWindowResult | null;
}

export interface AccountRateLimitsReadResult {
  rateLimits?: AccountRateLimitResult | null;
  rateLimitsByLimitId?: Record<string, AccountRateLimitResult | undefined> | null;
}

export interface ThreadItem {
  type: string;
  id?: string;
  clientId?: string | null;
  text?: string;
  content?: Array<{ type: string; text?: string }>;
  status?: string;
  [key: string]: unknown;
}

export interface TurnRecord {
  id: string;
  status?: string;
  startedAt?: number;
  items?: ThreadItem[];
}

export interface ThreadRecord {
  id: string;
  turns?: TurnRecord[];
}

export interface ThreadResponse {
  thread: ThreadRecord;
}

export interface TurnResponse {
  turn: { id: string; status?: string };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isRpcMessage(value: unknown): value is RpcMessage {
  if (!isRecord(value)) return false;
  if ("method" in value) return typeof value.method === "string";
  const id = value.id;
  const hasId = typeof id === "string" || typeof id === "number";
  return hasId && ("result" in value || "error" in value);
}

export function getString(record: unknown, key: string): string | null {
  if (!isRecord(record)) return null;
  const found = record[key];
  return typeof found === "string" ? found : null;
}

export function getRecord(record: unknown, key: string): Record<string, unknown> | null {
  if (!isRecord(record)) return null;
  const found = record[key];
  return isRecord(found) ? found : null;
}

export function getArray(record: unknown, key: string): unknown[] {
  if (!isRecord(record)) return [];
  const found = record[key];
  return Array.isArray(found) ? found : [];
}
