// Sample data and a stand-in for the desktop bridge, used ONLY by the website preview.
// Every call is answered here in the browser: no AI runs, no file is read, nothing is saved.

import type {
  AgentEvent,
  ApprovalRequest,
  BotSummary,
  ConversationMessage,
  ConversationSnapshot,
  UpdateStatus,
} from "../../../shared/ipc";
import { badMoments } from "./bad-moments";
import { createFakeBoard } from "./fake-board";
import { createFakeBrowser } from "./fake-browser";
import { previewStates } from "./fake-states";
import { loadTest } from "./load-test";
import { richPreview } from "./rich";
import { SEED } from "./seed";
import { SCREENS } from "./seed-screens";

type Loose = Record<string, unknown>;
type Listener = (event: AgentEvent) => void;

const agentListeners = new Set<Listener>();
function emit(event: AgentEvent): void {
  for (const listener of agentListeners) listener(event);
}

const clone = <T>(value: T): T => structuredClone(value);
const now = () => new Date().toISOString();
let counter = 0;
const nextId = (prefix: string) => `${prefix}-${++counter}`;

const bots: BotSummary[] = clone(SEED.bots);
if (new URLSearchParams(location.search).get("first") === "1") {
  for (const bot of bots) {
    bot.threadId = null;
    bot.preview = "";
  }
}
const chats = new Map<string, ConversationSnapshot>(
  Object.entries(clone(SEED.conversations)).map(([botId, messages]) => [
    botId,
    { botId, threadId: `thread-${botId}`, activeTurnId: null, revision: 1, messages },
  ]),
);
let approvals: ApprovalRequest[] = clone(SEED.approvals);
const vaultLogins = [
  {
    id: "login-gst",
    origin: "https://services.gst.gov.in",
    label: "Tax portal",
    usernameHint: "sh•••a",
    locked: false,
    createdAt: "2026-11-20T10:00:00.000Z",
    lastUsedAt: "2026-12-02T09:30:00.000Z",
  },
  {
    id: "login-mail",
    origin: "https://mail.rediff.com",
    label: "Office mail",
    usernameHint: "al•••@example.com",
    locked: false,
    createdAt: "2026-11-25T10:00:00.000Z",
    lastUsedAt: null,
  },
];

// Browser profiles and own AI: sample entries only, kept in memory.
const browserProfileState: {
  profiles: Array<{ id: string; name: string; colour: string; createdAt: string }>;
  members: Record<string, string>;
} = {
  profiles: [
    {
      id: "sharma01",
      name: "Sharma Traders",
      colour: "#2563EB",
      createdAt: "2026-12-01T10:00:00.000Z",
    },
    {
      id: "gupta001",
      name: "Gupta Pharma",
      colour: "#16A34A",
      createdAt: "2026-12-02T10:00:00.000Z",
    },
  ],
  members: { "asha-accounts": "sharma01" },
};
const ownAiList = [
  {
    id: "4f1c9a2b-local",
    name: "Ollama",
    kind: "ollama",
    baseUrl: "http://127.0.0.1:11434/v1",
    models: ["llama3.2", "qwen2.5:7b"],
    hasKey: false,
    providerId: "sahkarmi-4f1c9a2b",
    createdAt: "2026-12-03T09:00:00.000Z",
  },
  {
    id: "9e8d7c6b-router",
    name: "OpenRouter",
    kind: "openai-compatible",
    baseUrl: "https://openrouter.ai/api/v1",
    models: ["deepseek/deepseek-chat"],
    hasKey: true,
    providerId: "sahkarmi-9e8d7c6b",
    createdAt: "2026-12-03T09:05:00.000Z",
  },
];

function chat(botId: string): ConversationSnapshot {
  let found = chats.get(botId);
  if (!found) {
    found = { botId, threadId: null, activeTurnId: null, revision: 0, messages: [] };
    chats.set(botId, found);
  }
  return found;
}

function pushChat(botId: string, message: ConversationMessage): void {
  const current = chat(botId);
  const next = {
    ...current,
    revision: current.revision + 1,
    messages: [...current.messages, message],
  };
  chats.set(botId, next);
  const bot = bots.find((item) => item.id === botId);
  if (bot) {
    bot.preview = message.text.slice(0, 120);
    bot.updatedAt = message.createdAt;
  }
  emit({ type: "conversation", snapshot: clone(next) });
  emit({ type: "bots-changed", bots: clone(bots) });
}

/** The honest answer every preview coworker gives: it says what the real app would do. */
function previewReply(botId: string, text: string): void {
  const bot = bots.find((item) => item.id === botId);
  const name = bot?.name ?? "Your coworker";
  window.setTimeout(() => {
    pushChat(botId, {
      id: nextId("reply"),
      author: "assistant",
      source: "assistant",
      text:
        `This is a preview on the website, so no AI is running here.\n\n` +
        `In the real app, ${name} would now work on **"${text.slice(0, 140)}"** on your own computer: ` +
        `read your files, open the browser, write the result, and ask you before anything risky.\n\n` +
        `Download Sahkarmi (free) to give this job for real.`,
      createdAt: now(),
      status: "completed",
    });
  }, 900);
}

/** Who listens to the updater: "update-failed" of the bad moments speaks to them. */
const updateListeners = new Set<(status: UpdateStatus) => void>();
const tellUpdate = (status: UpdateStatus) => {
  for (const listener of updateListeners) listener(status);
};

const seeded: Loose = {
  ...SEED.api,
  ...SCREENS,
  browser: createFakeBrowser(emit),
  board: createFakeBoard(emit),
  update: {
    ...(SEED.api.update as Loose),
    onEvent: (listener: (status: UpdateStatus) => void) => {
      updateListeners.add(listener);
      return () => updateListeners.delete(listener);
    },
  },
  agent: {
    ...(SEED.api.agent as Loose),
    listBots: async () => clone(bots),
    // As the app: the newest messages, and how many came before them.
    readConversation: async (botId: string, options?: { limit?: number }) => {
      const all = chat(botId);
      const limit = options?.limit ?? all.messages.length;
      const earlier = Math.max(0, all.messages.length - limit);
      return clone({
        ...all,
        messages: all.messages.slice(earlier),
        ...(earlier > 0 ? { earlierCount: earlier } : {}),
      });
    },
    // Sample standing rules, so the Coworker tab shows its Instructions card as in the app.
    readInstructions: async () => ({
      file: "AGENTS.md",
      folder: "Sahkarmi/Emma",
      text: "Always say which file a number came from. Never file anything without asking me.",
      hash: "sample",
      exists: true,
    }),
    createBot: async (input: Loose) => {
      const bot: BotSummary = {
        ...clone(SEED.bots[0]),
        id: nextId("coworker"),
        name: typeof input?.name === "string" && input.name ? input.name : "New coworker",
        role: typeof input?.role === "string" ? input.role : "",
        description: typeof input?.description === "string" ? input.description : "",
        preview: "No messages yet",
        updatedAt: null,
        threadId: null,
        ...(input ?? {}),
      } as BotSummary;
      bots.push(bot);
      emit({ type: "bots-changed", bots: clone(bots) });
      return clone(bot);
    },
    updateBot: async (input: Loose) => {
      const bot = bots.find((item) => item.id === input.botId);
      if (!bot) return null;
      const { botId: _botId, ...changes } = input;
      Object.assign(bot, changes);
      emit({ type: "bots-changed", bots: clone(bots) });
      return clone(bot);
    },
    deleteBot: async (botId: string) => {
      const index = bots.findIndex((item) => item.id === botId);
      if (index >= 0) bots.splice(index, 1);
      emit({ type: "bots-changed", bots: clone(bots) });
    },
    sendMessage: async (input: { botId: string; text: string }) => {
      const messageId = nextId("message");
      pushChat(input.botId, {
        id: messageId,
        author: "user",
        source: "user",
        text: input.text,
        createdAt: now(),
        status: "completed",
      });
      previewReply(input.botId, input.text);
      return { messageId, deliveries: [] };
    },
    listQueue: async (botId: string) => ({ botId, paused: false, deliveries: [] }),
    onEvent: (listener: Listener) => {
      agentListeners.add(listener);
      return () => agentListeners.delete(listener);
    },
  },
  approvals: {
    list: async () => clone(approvals),
    decide: async (input: Loose) => {
      const id = (input?.id ?? input?.approvalId ?? input) as string;
      const approved = input?.decision !== "rejected" && input?.status !== "rejected";
      approvals = approvals.map((item) =>
        item.id === id
          ? { ...item, status: approved ? "approved" : "rejected", decidedAt: now() }
          : item,
      ) as ApprovalRequest[];
      return clone(approvals);
    },
  },
  // Saved logins: sample entries only, kept in memory; no real password is ever here.
  vault: {
    list: async () => ({ available: true, logins: clone(vaultLogins) }),
    save: async (input: Loose) => {
      const address = String(input?.address ?? "").trim();
      const origin = address.startsWith("http") ? address : `https://${address}`;
      vaultLogins.push({
        id: nextId("login"),
        origin: URL.canParse(origin) ? new URL(origin).origin : origin,
        label: String(input?.label || address),
        usernameHint: "•••",
        locked: false,
        createdAt: now(),
        lastUsedAt: null,
      });
      return { available: true, logins: clone(vaultLogins) };
    },
    remove: async (id: string) => {
      const at = vaultLogins.findIndex((login) => login.id === id);
      if (at >= 0) vaultLogins.splice(at, 1);
      return { available: true, logins: clone(vaultLogins) };
    },
    importCsv: async () => ({ added: 0, skipped: 0, logins: clone(vaultLogins) }),
  },
  browserProfiles: {
    list: async () => clone(browserProfileState),
    save: async (input: Loose) => {
      const existing = browserProfileState.profiles.find((profile) => profile.id === input?.id);
      if (existing) {
        existing.name = String(input?.name ?? existing.name);
        existing.colour = String(input?.colour ?? existing.colour);
      } else {
        browserProfileState.profiles.push({
          id: nextId("prof")
            .replace(/[^a-z0-9]/g, "")
            .slice(0, 8),
          name: String(input?.name ?? "Client"),
          colour: String(input?.colour ?? "#7C3AED"),
          createdAt: now(),
        });
      }
      return clone(browserProfileState);
    },
    remove: async (id: string) => {
      browserProfileState.profiles = browserProfileState.profiles.filter((p) => p.id !== id);
      for (const [bot, profile] of Object.entries(browserProfileState.members)) {
        if (profile === id) delete browserProfileState.members[bot];
      }
      return clone(browserProfileState);
    },
    assign: async (botId: string, profileId: string | null) => {
      if (profileId) browserProfileState.members[botId] = profileId;
      else delete browserProfileState.members[botId];
      return clone(browserProfileState);
    },
  },
  ownAi: {
    list: async () => clone(ownAiList),
    save: async () => clone(ownAiList),
    remove: async () => clone(ownAiList),
    findModels: async () => ["llama3.2", "qwen2.5:7b", "mistral"],
    detect: async () => [
      { kind: "ollama", baseUrl: "http://127.0.0.1:11434/v1", models: ["llama3.2", "qwen2.5:7b"] },
    ],
  },
  openExternal: async () => undefined,
  openUrl: async (url: string) => {
    if (typeof url === "string" && /^https:\/\//.test(url)) window.open(url, "_blank", "noopener");
  },
};

/**
 * An empty list that also answers any field with another empty list, so a screen that expects
 * "{ items: [] }" and one that expects "[]" both draw their empty state instead of failing.
 */
function emptyList(): unknown[] {
  return new Proxy([] as unknown[], {
    get(list, key, receiver) {
      if (typeof key === "symbol" || key in list) return Reflect.get(list, key, receiver);
      if (key === "then" || key === "toJSON") return undefined;
      return emptyList();
    },
  });
}

/** A call nobody seeded: listeners get an "off" function, lists are empty, the rest is null. */
function fallback(path: string): unknown {
  const name = path.slice(path.lastIndexOf(".") + 1);
  const fn = (..._args: unknown[]): unknown => {
    if (/^on[A-Z]/.test(name)) return () => undefined;
    if (/^pathsFor/.test(name)) return [];
    if (
      /^(list|installed|learned|audit|search|recent|history|performance)/i.test(name) ||
      /s$/.test(name)
    ) {
      return answered(Promise.resolve(emptyList()), path);
    }
    return answered(Promise.resolve(null), path);
  };
  return wrap(fn as unknown as Loose, path);
}

/**
 * ?long=1 (point 15a): every user-written field the app shows back (names, titles, goals,
 * messages, notes…) becomes one 120-character unbroken string, for the overflow sweep
 * (scripts/long-text-sweep.mjs). The desktop app never loads this file.
 */
const LONG = new URLSearchParams(location.search).get("long") === "1";
const LONG_TEXT = `Kundenservice${"Weiterleitungsassistent".repeat(5)}`.slice(0, 120);
const LONG_FIELDS = new Set([
  "name",
  "title",
  "objective",
  "description",
  "text",
  "preview",
  "role",
  "summary",
  "goal",
  "label",
  "note",
  "subject",
  "prompt",
  "instructions",
]);

function longer<T>(value: T, depth = 0): T {
  if (!LONG || depth > 8 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((item) => longer(item, depth + 1)) as T;
  const out: Loose = {};
  for (const [key, item] of Object.entries(value as Loose)) {
    out[key] =
      typeof item === "string" && LONG_FIELDS.has(key) && item.length > 0
        ? LONG_TEXT
        : longer(item, depth + 1);
  }
  return out as T;
}

/**
 * How every screen looks with nothing in it, while it waits, and when its data cannot be read
 * (A20 point 4): badMoments.state = "empty" | "slow" | "broken", then open a screen.
 */
let screenState: "empty" | "slow" | "broken" | null =
  new URLSearchParams(location.search).get("state") === "empty" ? "empty" : null;

function emptied<T>(value: T, depth = 0): T {
  if (Array.isArray(value)) return [] as T;
  if (depth > 3 || value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Loose).map(([key, item]) => [key, emptied(item, depth + 1)]),
  ) as T;
}

/** What the app needs to be there at all: the team, the AIs and the language. */
const ALWAYS =
  /^\.agent\.(listBots|getStatus|readConversation|listModels)|Setup|AppInfo|workspaces/i;

function answered(result: unknown, path: string): unknown {
  if (!(result instanceof Promise) || !screenState || ALWAYS.test(path)) return result;
  if (screenState === "slow") return new Promise(() => undefined);
  if (screenState === "broken")
    return Promise.reject(new Error("EACCES: permission denied, open 'C:/data/store.json'"));
  return result.then((done) => emptied(done));
}

function wrap(target: Loose, path: string): unknown {
  return new Proxy(target, {
    get(obj, key, receiver) {
      if (typeof key === "symbol") return Reflect.get(obj, key, receiver);
      if (key in obj) {
        const value = obj[key];
        if (typeof value === "function") {
          return (...args: unknown[]) => {
            const result = (value as (...a: unknown[]) => unknown).apply(obj, args);
            return answered(
              LONG && result instanceof Promise ? result.then((done) => longer(done)) : result,
              `${path}.${key}`,
            );
          };
        }
        return value && typeof value === "object" && !Array.isArray(value)
          ? wrap(value as Loose, `${path}.${key}`)
          : value;
      }
      if (key === "then" || key === "toJSON") return undefined;
      return fallback(path ? `${path}.${key}` : key);
    },
  });
}

export function installPreviewApi(): void {
  // Every fault and every wait on request (A20): badMoments.play("ai-silent", botId).
  Object.assign(window, {
    loadTest: loadTest(emit, bots, (snapshot) => chats.set(snapshot.botId, snapshot)),
    badMoments: {
      ...badMoments(
        emit,
        (botId) => clone(chat(botId)),
        (status) => tellUpdate(status),
      ),
      bots: bots.map((bot) => bot.id),
      open: (botId: string) => emit({ type: "open-requested", botId }),
      set state(next: typeof screenState) {
        screenState = next;
      },
      // Loaded when asked: it reads the language, which the address sets first.
      commands: async () =>
        (await import("../commands")).allCommands().map((command) => command.id),
      go: async (id: string) =>
        void (await import("../commands"))
          .allCommands()
          .find((command) => command.id === id)
          ?.run(),
    },
  });
  // States asked for in the address (an update, AI tool updates, AI limits) replace the seed.
  const {
    agentPatch,
    plans,
    planActive,
    orchestratorPatch,
    approvalList,
    browserPatch,
    wakingFreeAi,
    ...states
  } = previewStates(new URLSearchParams(location.search));
  // ?waking=1: the team is on the free AI, so its chats show the waking line.
  if (wakingFreeAi) for (const bot of bots) bot.model = "opencode-free";
  const agent: Loose = { ...(seeded.agent as Loose), ...((agentPatch as Loose) ?? {}) };
  if (plans) {
    const read = agent.readConversation as (botId: string) => Promise<Loose>;
    agent.readConversation = async (botId: string) => {
      const plan = ((plans as Loose)[botId] as Loose | undefined) ?? null;
      return {
        ...(await read(botId)),
        plan,
        // A crowded-chat picture: the plan belongs to a turn that is running now.
        ...(planActive && plan ? { activeTurnId: plan.turnId } : {}),
      };
    };
  }
  if (approvalList) approvals = clone(approvalList as ApprovalRequest[]);
  // ?rich=1: a team of 26 with long names, N waiting requests, Team projects with a path.
  const rich =
    new URLSearchParams(location.search).get("rich") === "1"
      ? richPreview(new URLSearchParams(location.search), bots, approvals)
      : null;
  if (rich) approvals = rich.approvals;
  if (browserPatch) Object.assign(seeded.browser as Loose, browserPatch as Loose);
  Object.defineProperty(window, "sahkarmi", {
    configurable: true,
    value: wrap(
      {
        ...seeded,
        ...states,
        agent,
        ...(orchestratorPatch || rich
          ? {
              orchestrator: {
                ...((seeded.orchestrator as Loose) ?? {}),
                ...((orchestratorPatch as Loose) ?? {}),
                ...(rich ? { getRuns: async () => clone(rich.runs) } : {}),
              },
            }
          : {}),
      },
      "",
    ),
  });
}
