// States the website preview can show on request, for checking screens that appear only under a
// condition (an update, an AI tool update, AI limits). Read from the page address, e.g.
// preview.html?update=ready&tools=1&usage=near. The desktop app never loads this file.
type Loose = Record<string, unknown>;

const UPDATE_PHASES = [
  "available",
  "downloading",
  "ready",
  "installing",
  "error",
  "up-to-date",
  "unsupported",
];

export function previewStates(params: URLSearchParams): Loose {
  const states: Loose = {};
  // A first run: setup not done yet, so the language and AI choice show (first-run review).
  if (params.get("first") === "1") {
    states.getSetupState = async () => ({ completed: false, preferredProvider: null });
  }
  const version = params.get("version");
  if (version) {
    states.getAppInfo = async () => ({ name: "Sahkarmi", version, platform: "win32" });
  }
  const phase = params.get("update");
  if (phase && UPDATE_PHASES.includes(phase)) {
    const status = {
      phase,
      currentVersion: version ?? "0.41.0",
      availableVersion: phase === "up-to-date" || phase === "unsupported" ? null : "0.42.0",
      progress: phase === "downloading" ? 42 : null,
      checkedAt: new Date().toISOString(),
      message:
        phase === "error"
          ? "The update could not be installed. Your current version keeps working."
          : phase === "unsupported"
            ? "This copy of Sahkarmi is updated by the Microsoft Store."
            : null,
    };
    states.update = {
      getStatus: async () => status,
      onEvent: () => () => undefined,
      check: async () => status,
      download: async () => status,
    };
  }
  if (params.get("tools") === "1") {
    const runtime = {
      phase: "available",
      currentVersion: "1.2.0",
      availableVersion: "1.3.0",
      progress: null,
      checkedAt: new Date().toISOString(),
      message: null,
      tools: [
        {
          id: "opencode",
          label: "OpenCode",
          installed: "1.2.0",
          latest: "1.3.0",
          managed: true,
          command: null,
          note: null,
        },
        {
          id: "codex",
          label: "ChatGPT (Codex)",
          installed: "0.40.0",
          latest: "0.41.0",
          managed: true,
          command: null,
          note: null,
        },
      ],
    };
    states.aiRuntime = {
      getStatus: async () => runtime,
      onEvent: () => () => undefined,
      check: async () => runtime,
      update: async () => runtime,
    };
  }
  const usage = params.get("usage");
  if (usage) {
    const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
    const limit = (id: string, label: string, usedPercent: number, status: string) => ({
      id,
      label,
      usedPercent,
      resetsAt: inHours(3),
      status,
      source: "provider",
      observedAt: new Date().toISOString(),
      dataLabel: "verified",
    });
    const provider = (id: string, limits: unknown[]) => ({
      provider: id,
      connection: "ready",
      plan: "Plus",
      limits,
      limitsLabel: "verified",
      limitsNote: "",
      tokensToday: 120_000,
      tokens7d: 900_000,
      tokens30d: 3_100_000,
      tokensLabel: "verified",
      costUsd30d: null,
      costLabel: "unavailable",
      context: null,
      lastActivityAt: new Date().toISOString(),
    });
    const near = usage === "near";
    const overview = {
      generatedAt: new Date().toISOString(),
      providers: [
        provider("codex", [limit("codex:5h", "5 hours", near ? 91 : 35, near ? "warning" : "ok")]),
        provider("claude", [limit("claude:5h", "5 hours", 28, "ok")]),
      ],
      days: [],
      bots: [],
      alerts: [],
      ledgerSince: null,
    };
    states.usage = {
      overview: async () => overview,
      refresh: async () => overview,
      clear: async () => overview,
    };
  }
  // A team job: the lead and three coworkers it gave parts to, each with a real-shaped plan.
  if (params.get("rail") === "team") {
    const at = new Date().toISOString();
    const plan = (turnId: string, done: number, steps: string[]) => ({
      turnId,
      explanation: null,
      steps: steps.map((text, index) => ({
        text,
        status: index < done ? "completed" : index === done ? "in_progress" : "pending",
      })),
    });
    const running: Record<string, { from: string | null; plan: unknown }> = {
      "mitra-lead": {
        from: null,
        plan: plan("t-lead", 2, [
          "Split the month-end job",
          "Give each part out",
          "Check every result",
          "Send the summary",
        ]),
      },
      "asha-accounts": {
        from: "mitra-lead",
        plan: plan("t-asha", 2, [
          "Open the purchase register",
          "Match it with the supplier statement",
          "Reconciling the supplier statement",
          "List mismatches",
          "Draft supplier notes",
          "Check totals",
          "Report",
        ]),
      },
      "vikram-sales": {
        from: "mitra-lead",
        plan: plan("t-vik", 1, [
          "Read the open quotations",
          "Drafting the follow-up emails",
          "Ask before sending",
          "Log replies",
        ]),
      },
      "kavya-content": {
        from: "mitra-lead",
        plan: plan("t-kav", 0, [
          "Writing the festival post",
          "Pick a picture",
          "Ask before posting",
        ]),
      },
    };
    states.agentPatch = {
      listQueue: async (botId: string) => {
        const job = running[botId];
        return {
          botId,
          paused: false,
          deliveries: job
            ? [
                {
                  id: `d-${botId}`,
                  messageId: `m-${botId}`,
                  recipientBotId: botId,
                  sender: job.from ? { kind: "bot", botId: job.from } : { kind: "user" },
                  text: "Month-end close",
                  attachments: [],
                  replyToMessageId: null,
                  status: "running",
                  position: null,
                  turnId: null,
                  error: null,
                  createdAt: at,
                },
              ]
            : [],
        };
      },
    };
    states.plans = Object.fromEntries(Object.entries(running).map(([id, job]) => [id, job.plan]));
  }
  return states;
}
