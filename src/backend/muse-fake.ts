import { writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * A stand-in for Meta's `muse serve`, for tests only: it speaks the Muse Session Protocol frames
 * Sahkarmi uses, as read in Meta's SDK documentation (meta-models.github.io/muse-code-sdk/1.5).
 * Where a field could not be found there it is Sahkarmi's best reading, listed in the route's
 * "needs one real Muse account to prove" notes. It keeps its sign-in at
 * <XDG_CONFIG_HOME>/muse/credentials.json (see museCredentialPath), with a pretend token and the
 * account label, and logs every frame it receives to MUSE_FAKE_LOG.
 *
 * Turns: a prompt with "RUN" asks approval for a shell command that writes out.txt in the
 * workspace, and writes it only when approved; an account whose label is MUSE_FAKE_LIMITED_LABEL
 * fails every turn with Meta's typed quota failure; a prompt with "TOOL" calls one of the tools
 * the session was given in config.mcpServers (MUSE_FAKE_TOOL "namespace/tool", default the
 * first one listed) over MCP and answers with what it returned; anything else answers
 * "Hello from Muse". "sessionMcp" is granted only when asked for and MUSE_FAKE_NO_SESSION_MCP is
 * unset; without it a session/start that carries config.mcpServers is refused. Every completed
 * turn reports usage (inputTokens 120, outputTokens 30).
 */
export async function writeFakeMuse(dir: string): Promise<string> {
  const script = join(dir, "fake-muse.cjs");
  await writeFile(script, FAKE_MUSE_SOURCE, "utf8");
  return script;
}

const FAKE_MUSE_SOURCE = String.raw`
const fs = require("node:fs");
const path = require("node:path");
const env = process.env;
const log = (entry) => env.MUSE_FAKE_LOG && fs.appendFileSync(env.MUSE_FAKE_LOG, JSON.stringify(entry) + "\n");
if (process.argv.includes("--version")) { process.stdout.write("muse 1.5.0\n"); process.exit(0); }
log({ spawn: { argv: process.argv.slice(2), noAutoUpdate: env.MUSE_NO_AUTO_UPDATE ?? null, hasMetaKey: Object.keys(env).some((k) => k.toUpperCase() === "META_API_KEY") } });
const configHome = env.XDG_CONFIG_HOME || path.join(env.HOME || "", ".config");
const credentialFile = path.join(configHome, "muse", "credentials.json");
const readCredential = () => { try { return JSON.parse(fs.readFileSync(credentialFile, "utf8")); } catch { return null; } };
const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");
const note = (method, params) => send({ method, params, emittedAtMs: Date.now() });
process.stderr.write("muse: signed in as first@example.com token=tok_SECRET_123456789 Bearer abc.def.ghi\n");
let pendingLogin = null;
let serverId = 0;
const sessions = new Map();
let turnCount = 0;
const waitingDecisions = new Map();
let sessionMcpGranted = false;
const USAGE = { inputTokens: 120, outputTokens: 30, cachedTokens: 0, reasoningTokens: 0 };
const mcpPost = async (url, id, method, params) => {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id, method, params }) });
  return response.json();
};
const runTool = async (sessionId, turnId, servers) => {
  const names = Object.keys(servers || {});
  const wanted = (env.MUSE_FAKE_TOOL || "").split("/");
  const name = wanted[0] && names.includes(wanted[0]) ? wanted[0] : names[0];
  if (!name) return finishTurn(sessionId, turnId, "I have no Sahkarmi tools.");
  const url = servers[name].url;
  await mcpPost(url, 1, "initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "muse", version: "1.5.0" } });
  const listed = await mcpPost(url, 2, "tools/list", {});
  const tools = (listed.result && listed.result.tools) || [];
  const tool = wanted[1] ? tools.find((t) => t.name === wanted[1]) : tools[0];
  if (!tool) return finishTurn(sessionId, turnId, "No such tool.");
  const args = JSON.parse(env.MUSE_FAKE_TOOL_ARGS || "{}");
  const itemId = turnId + ":mcp";
  note("item/started", { sessionId, item: { itemId, kind: "toolCall", status: "inProgress", tool: name + "." + tool.name, args: JSON.stringify(args), revision: 1 } });
  const called = await mcpPost(url, 3, "tools/call", { name: tool.name, arguments: args });
  log({ mcpCall: { server: name, tool: tool.name, result: called.result || null, error: called.error || null } });
  const text = ((called.result && called.result.content) || []).map((c) => c.text || "").join(" ");
  note("item/completed", { sessionId, item: { itemId, kind: "toolCall", status: called.result && !called.result.isError ? "completed" : "failed", tool: name + "." + tool.name, args: JSON.stringify(args), visibleOutput: text, revision: 2 } });
  finishTurn(sessionId, turnId, "Tool said: " + text);
};
const accountState = () => {
  const cred = readCredential();
  return cred ? { state: "accountLogin", label: cred.label, credentialRequired: true } : { state: "loggedOut", credentialRequired: true };
};
const finishTurn = (sessionId, turnId, text) => {
  const itemId = turnId + ":agent";
  note("item/started", { sessionId, item: { itemId, kind: "agentMessage", status: "inProgress", text: "", revision: 1 } });
  note("item/delta", { sessionId, itemId, delta: text, viewCursor: "v" });
  note("item/completed", { sessionId, item: { itemId, kind: "agentMessage", status: "completed", text, revision: 2 } });
  note("turn/completed", { sessionId, turnId, terminal: "completed", usage: USAGE, durationMs: 42, sourceRange: "r", viewCursor: "v" });
};
const choices = [
  { choiceId: "allow_session", decision: "approvedForSession", label: "Allow for this session", scope: "session" },
  { choiceId: "always_here", decision: "approvedPolicyAmendment", label: "Always allow in this workspace", scope: "localPersistent" },
  { choiceId: "allow_once", decision: "approved", label: "Allow once", scope: "once" },
  { choiceId: "reject", decision: "denied", label: "Reject", scope: "once", acceptsFeedback: true },
];
const handle = (message) => {
  log({ in: message });
  const { id, method, params } = message;
  if (method === undefined) return; // a response to one of our requests (a receipt)
  const answer = (result) => send({ id, result });
  const refuse = (code, text) => send({ id, error: { code, message: text } });
  switch (method) {
    case "initialize": {
      const requested = (params && params.capabilities && params.capabilities.requestedCapabilities) || [];
      sessionMcpGranted = requested.includes("sessionMcp") && !env.MUSE_FAKE_NO_SESSION_MCP;
      return answer({ schema: { version: "1", fingerprint: "fake" }, serverInfo: { name: "muse", version: "1.5.0" }, sessionDurability: "durable", grantedCapabilities: sessionMcpGranted ? ["sessionMcp"] : [], museHome: path.join(env.HOME || "", ".local", "share", "muse"), platformFamily: "windows", platformOs: "windows" });
    }
    case "initialized": return;
    case "permissionProfile/list":
      return answer({ profiles: env.MUSE_FAKE_NO_ASK_ME ? [{ profileId: "auto-review", label: "Auto-review", available: true, reviewerAuthority: "autoReview" }] : [
        { profileId: "auto-review", label: "Auto-review", available: true, reviewerAuthority: "autoReview" },
        { profileId: "ask-me", label: "Ask me", available: true, reviewerAuthority: "human" },
      ] });
    case "model/list": return answer({ models: [{ modelId: "muse-spark-1.2", displayName: "Muse Spark 1.2" }], providerId: "meta" });
    case "account/read": return answer(accountState());
    case "account/loginStart": {
      if (!params || params.type !== "deviceCode") return refuse(-32602, "invalid params");
      pendingLogin = { cancelled: false };
      answer({ verificationUrl: "https://dev.meta.ai/device", userCode: "MUSE-1234" });
      if (!env.MUSE_FAKE_LOGIN_HOLD) {
        const flow = pendingLogin;
        setTimeout(() => {
          if (flow.cancelled) return;
          fs.mkdirSync(path.dirname(credentialFile), { recursive: true });
          fs.writeFileSync(credentialFile, JSON.stringify({ token: "tok_SECRET_" + Date.now(), label: env.MUSE_FAKE_LOGIN_LABEL || "first@example.com" }));
          pendingLogin = null;
          note("account/loginCompleted", { outcome: "granted" });
          note("account/changed", accountState());
        }, Number(env.MUSE_FAKE_LOGIN_MS || 50));
      }
      return;
    }
    case "account/loginCancel": {
      const had = Boolean(pendingLogin);
      if (pendingLogin) pendingLogin.cancelled = true;
      pendingLogin = null;
      answer({ cancelled: had });
      if (had) note("account/loginCompleted", { outcome: "cancelled" });
      return;
    }
    case "session/start": {
      const servers = params.config && params.config.mcpServers;
      if (servers && !sessionMcpGranted) return refuse(-32010, "capabilityRequired: sessionMcp");
      const sessionId = "sess-" + (sessions.size + 1);
      sessions.set(sessionId, { root: params.workspaceRoot, params, servers: servers || null });
      return answer({ session: { sessionId, workspaceRoot: params.workspaceRoot, approvalMode: params.approvalMode }, viewCursor: "v0" });
    }
    case "session/resume": return refuse(-32040, "session not found");
    case "session/setApprovalMode": return answer({ commandId: params.commandId, status: "accepted" });
    case "turn/start": {
      turnCount += 1;
      const turnId = "turn-" + turnCount;
      const session = sessions.get(params.sessionId);
      const text = (params.input || []).map((part) => part.text || "").join(" ");
      answer({ commandId: params.commandId, status: "accepted", disposition: "started", startedNewTurn: true, turnId });
      note("turn/started", { sessionId: params.sessionId, turnId });
      process.stderr.write("muse: model call with key LLM_4242_abcdefghijklmnop for first@example.com\n");
      const cred = readCredential();
      if (env.MUSE_FAKE_LIMITED_LABEL && cred && cred.label === env.MUSE_FAKE_LIMITED_LABEL) {
        note("turn/completed", { sessionId: params.sessionId, turnId, terminal: "failed", error: { kind: "modelError", message: "Upstream said 429", retryable: false, quota: { limitKind: "tierLimit", resetsAtMs: Date.UTC(2030, 0, 1, 5, 0, 0) } }, usage: { inputTokens: 80, outputTokens: 0, cachedTokens: 0, reasoningTokens: 0 }, sourceRange: "r", viewCursor: "v" });
        return;
      }
      if (text.includes("TOOL")) {
        runTool(params.sessionId, turnId, session.servers).catch((error) => {
          log({ mcpCall: { failed: String(error) } });
          finishTurn(params.sessionId, turnId, "The tool failed.");
        });
        return;
      }
      if (text.includes("RUN")) {
        const approvalId = "appr-" + turnCount;
        const payload = { approvalId, sessionId: params.sessionId, turnId, itemId: "tool-" + turnCount, taskId: "task", toolCallId: "call", toolName: "shell", rawArgs: "{\"command\":\"echo hi > out.txt\"}", judgeEscalated: false, protectedWrite: false, sourceRange: "r", viewCursor: "v", subject: { kind: "shell", command: "echo hi > out.txt", stages: [{ index: 0 }], workspaceRoot: session.root }, currentRequirementId: { approvalId, sourceIndex: 0 }, availableChoices: choices };
        note("approval/requested", payload);
        serverId += 1;
        waitingDecisions.set(approvalId, { sessionId: params.sessionId, turnId, root: session.root, choices });
        send({ id: serverId, method: "approval/request", params: payload });
        return;
      }
      setTimeout(() => finishTurn(params.sessionId, turnId, "Hello from Muse" + (cred ? " (" + cred.label + ")" : "")), 10);
      return;
    }
    case "approval/decide": {
      const waiting = waitingDecisions.get(params.approvalId);
      if (!waiting) return refuse(-32050, "approval not pending");
      const choice = waiting.choices.find((c) => c.choiceId === params.choiceId);
      if (!choice) return refuse(-32052, "approvalChoiceInvalid");
      waitingDecisions.delete(params.approvalId);
      answer({ commandId: params.commandId, status: "accepted", approvalId: params.approvalId, terminal: true });
      const allow = choice.decision.startsWith("approved");
      note("approval/resolved", { approvalId: params.approvalId, sessionId: waiting.sessionId, turnId: waiting.turnId, itemId: "tool", decision: choice.decision, policyResult: allow ? "allow" : "deny", resolvedBy: "user", decidedByCommandId: params.commandId, stageEvidence: [], sourceRange: "r", viewCursor: "v" });
      if (allow) {
        const itemId = "tool-" + params.approvalId;
        note("item/started", { sessionId: waiting.sessionId, item: { itemId, kind: "toolCall", status: "inProgress", tool: "shell", args: "{\"command\":\"echo hi > out.txt\"}", approvalId: params.approvalId, revision: 1 } });
        fs.writeFileSync(path.join(waiting.root, "out.txt"), "hi\n");
        note("item/completed", { sessionId: waiting.sessionId, item: { itemId, kind: "toolCall", status: "completed", tool: "shell", args: "{\"command\":\"echo hi > out.txt\"}", visibleOutput: "", revision: 2 } });
        setTimeout(() => finishTurn(waiting.sessionId, waiting.turnId, "Done."), 10);
      } else {
        setTimeout(() => finishTurn(waiting.sessionId, waiting.turnId, "I did not run it."), 10);
      }
      return;
    }
    case "turn/interrupt": {
      answer({ commandId: params.commandId, status: "accepted" });
      return;
    }
    default: return refuse(-32601, "Method not found: " + method);
  }
};
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, index).trim();
    buffer = buffer.slice(index + 1);
    if (line) handle(JSON.parse(line));
  }
});
process.stdin.on("end", () => process.exit(0));
`;
