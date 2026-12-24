import { DEFAULT_ENGINE_SETTINGS } from "../../../shared/ipc";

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
        provider("codex", [limit("codex:5h", "5 hours", near ? 94 : 35, near ? "warning" : "ok")]),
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
  // The light way: this computer's step in Settings > Features (and the light look).
  const step = params.get("step");
  if (step === "light" || step === "standard" || step === "strong") {
    const reading =
      step === "light"
        ? { totalGb: 3.8, cores: 4, freeGb: 1.2 }
        : step === "standard"
          ? { totalGb: 8, cores: 4, freeGb: 3.5 }
          : { totalGb: 16, cores: 8, freeGb: 7 };
    states.agentPatch = states.agentPatch ?? {};
    states.orchestratorPatch = {
      getEngineSettings: async () => ({ ...DEFAULT_ENGINE_SETTINGS }),
      resourceStatus: async () => null,
      computerStep: async () => ({
        step,
        reason: step === "light" ? "memory" : "fits",
        choice: "auto",
        reading,
      }),
    };
  }
  // Meta Muse route 2 pictures (Settings › AI & models): ?muse=signin shows the Muse row while
  // the person signs in on Meta's page; ?muse=two shows Muse connected with two saved accounts.
  const muse = params.get("muse");
  if (muse === "signin" || muse === "two") {
    const signedIn = muse === "two";
    const status = {
      phase: "ready",
      cliVersion: null,
      auth: null,
      providers: [
        { id: "opencode", state: "available", version: "1.0.0", message: null },
        {
          id: "muse",
          state: signedIn ? "available" : "sign-in-required",
          version: "1.5.0",
          message: null,
          email: signedIn ? "alex@example.com" : null,
        },
        { id: "codex", state: "not-installed", version: null, message: null },
        { id: "claude", state: "not-installed", version: null, message: null },
        // The Gemini row's accounts share the same panel (shown with ?muse=two).
        {
          id: "antigravity",
          state: signedIn ? "available" : "not-installed",
          version: signedIn ? "1.0.0" : null,
          message: null,
          email: signedIn ? "alex@example.com" : null,
        },
      ],
      capabilities: { chat: "ready", browser: "ready", computerUse: "ready" },
      message: null,
      fullAccess: false,
    };
    states.agentPatch = { getStatus: async () => status, probeProviders: async () => status };
    const google = {
      accounts: [
        { id: "default", email: "alex@example.com", tier: "Free", signedIn: true, active: true },
        { id: "g2", email: "team@example.com", tier: null, signedIn: false, active: false },
      ],
    };
    states.geminiAccounts = {
      list: async () => google,
      add: async () => google,
      signIn: async () => google,
      use: async () => google,
      remove: async () => google,
    };
    states.getAppInfo = async () => ({ name: "Sahkarmi", version: "0.41.0", platform: "win32" });
    const empty = { accounts: [], adding: false };
    const accounts = {
      providers: {
        codex: empty,
        claude: empty,
        muse: signedIn
          ? {
              adding: false,
              accounts: [
                { id: "a1", email: "alex@example.com", active: true, restingUntil: null },
                {
                  id: "a2",
                  email: "team@example.com",
                  active: false,
                  restingUntil: new Date(Date.now() + 2 * 3_600_000).toISOString(),
                },
              ],
            }
          : empty,
      },
    };
    states.aiAccounts = {
      list: async () => accounts,
      add: async () => accounts,
      use: async () => accounts,
      remove: async () => accounts,
    };
    const waiting = {
      provider: "muse",
      phase: "waiting",
      message: "Finish signing in to Muse Code on Meta's page.",
      url: "https://dev.meta.ai/device",
      userCode: "MUSE-1234",
      progress: null,
    };
    states.providerSetup = {
      list: async () => (signedIn ? [] : [waiting]),
      onEvent: () => () => undefined,
      connect: async () => waiting,
      check: async () => waiting,
    };
  }
  // Muse Code not on this computer (owner's point 3): ?muse=missing offers Install and connect,
  // muse=installing and muse=failed show the install under way and a failed one, muse=store is
  // the Store build (no install, the manual road only).
  if (muse === "missing" || muse === "installing" || muse === "failed" || muse === "store") {
    const status = {
      phase: "ready",
      cliVersion: null,
      auth: null,
      providers: [
        { id: "opencode", state: "available", version: "1.0.0", message: null },
        { id: "muse", state: "not-installed", version: null, message: null },
        { id: "codex", state: "not-installed", version: null, message: null },
        { id: "claude", state: "not-installed", version: null, message: null },
      ],
      capabilities: { chat: "ready", browser: "ready", computerUse: "ready" },
      message: null,
      fullAccess: false,
    };
    states.agentPatch = { getStatus: async () => status, probeProviders: async () => status };
    states.getAppInfo = async () => ({ name: "Sahkarmi", version: "0.42.0", platform: "win32" });
    const setup = {
      provider: "muse",
      phase: muse === "installing" ? "installing" : muse === "failed" ? "failed" : "idle",
      message:
        muse === "installing"
          ? "Running Meta's installer for Muse Code…"
          : muse === "failed"
            ? "Meta's installer did not finish in five minutes."
            : null,
      url: null,
      userCode: null,
      installable: muse !== "store" && muse !== "installing",
      progress: null,
    };
    states.providerSetup = {
      list: async () => [setup],
      // The app sends install steps as events; the picture gets the same one a moment later.
      onEvent: (listener: (state: typeof setup) => void) => {
        const timer = setTimeout(() => listener(setup), 1500);
        return () => clearTimeout(timer);
      },
      connect: async () => setup,
      check: async () => setup,
    };
  }
  // Point 19 picture: ?waking=1, the free AI starting for a chat (its row says "checking").
  if (params.get("waking") === "1") {
    const status = {
      phase: "ready",
      cliVersion: null,
      auth: null,
      providers: [{ id: "opencode", state: "checking", version: "1.0.0", message: null }],
      capabilities: { chat: "ready", browser: "ready", computerUse: "ready" },
      message: null,
      fullAccess: false,
    };
    states.agentPatch = { getStatus: async () => status };
    states.wakingFreeAi = true;
  }
  // Muse Glimmer pictures: a Mac with Apple silicon and 32 GB, or a 16 GB Windows laptop.
  const hw = params.get("hw");
  if (hw === "mac32" || hw === "win16") {
    const mac = hw === "mac32";
    states.getAppInfo = async () => ({
      name: "Sahkarmi",
      version: "0.41.0",
      platform: mac ? "darwin" : "win32",
      arch: mac ? "arm64" : "x64",
    });
    const hardware = {
      tier: "strong",
      cores: 8,
      totalGb: mac ? 32 : 16,
      freeGb: 8,
      dedicatedGpu: false,
      screenIntervalMs: 750,
    };
    states.live = new Proxy(
      {
        status: async () => ({ screen: { on: false, changedAt: null, looks: 0 }, hardware }),
      } as Loose,
      {
        get: (target, key) =>
          key in target
            ? target[key as string]
            : String(key).startsWith("on")
              ? () => () => undefined
              : async () => null,
      },
    );
  }
  // Voice lists (owner's point 14): ?voices=1 lists the catalog's models as the app does; vm= is
  // the model in use and vl= the language it is told. A 0.41 Tamil model is on this computer.
  if (params.get("voices") === "1") {
    // vi= lists the models on this computer (vi= empty: none, the first-use chooser).
    const installed = new Set(
      params.has("vi")
        ? (params.get("vi") ?? "").split(",").filter(Boolean)
        : ["english-fast", "indic-ta", params.get("vm") ?? ""],
    );
    const dictation = (id: string, languages: string[], sizeBytes: number, name = id) => ({
      id,
      type: "dictation",
      group: "world",
      name,
      summary: "",
      licence: id.startsWith("whisper") || id === "russian-fast" ? "MIT" : "CC-BY-4.0",
      languages,
      sizeBytes,
      punctuates: true,
      speakers: [],
      installed: installed.has(id),
      phase: "idle",
      receivedBytes: 0,
      message: null,
    });
    const world = ["ar", "fr", "he", "ja", "ko", "zh", "nl", "pl", "tr", "it", "pt"];
    const models = [
      dictation("indic-hi", ["hi"], 197_595_593, "Hindi · हिन्दी"),
      dictation("indic-bn", ["bn"], 197_663_183, "Bengali · বাংলা"),
      dictation("indic-ta", ["ta"], 197_663_118, "Tamil · தமிழ்"),
      dictation("english-fast", ["en"], 174_621_490),
      dictation("hinglish-swift", ["hi-en"], 160_719_803),
      dictation("whisper-turbo", ["auto"], 1_036_686_094),
      dictation("german-fast", ["de"], 131_663_631),
      dictation("spanish-fast", ["es"], 131_663_316),
      dictation("russian-fast", ["ru"], 224_721_672),
      dictation("whisper-base", world, 160_609_290),
      dictation("whisper-small", world, 375_485_327),
    ];
    const settings = {
      dictationModel: params.get("vm") ?? "english-fast",
      dictationLanguage: params.get("vl") ?? "",
      speakers: {},
      readAloud: false,
      speed: 1,
    };
    const state = { engineInstalled: true, engineSizeBytes: 26_781_039, settings, models };
    states.voice = new Proxy(
      { getState: async () => state, setSettings: async () => state },
      {
        get: (target: Loose, key: string) =>
          key in target
            ? target[key]
            : key.startsWith("on")
              ? () => () => undefined
              : async () => null,
      },
    );
  }
  // Call picture: a downloaded voice on this computer, Excel in front with a "Settings" button.
  if (params.get("call") === "1") {
    const loose = (known: Loose): Loose =>
      new Proxy(known, {
        get: (target, key) =>
          key in target
            ? target[key as string]
            : String(key).startsWith("on")
              ? () => () => undefined
              : async () => null,
      });
    // With ?voices=1 the catalog's voices stay (point 14 pictures); else one English voice.
    const callVoice = loose({
      transcribe: async () => ({ text: ask ? "Open Settings" : "" }),
      getState: async () => ({
        engineInstalled: true,
        engineSizeBytes: 1,
        settings: {
          dictationModel: "en",
          dictationLanguage: "",
          speakers: {},
          readAloud: false,
          speed: 1,
        },
        models: [
          {
            id: "en",
            type: "dictation",
            group: "world",
            name: "English",
            summary: "",
            licence: "",
            languages: ["en"],
            sizeBytes: 70_000_000,
            punctuates: true,
            speakers: [],
            installed: true,
            phase: "idle",
            receivedBytes: 0,
            message: null,
          },
        ],
      }),
    });
    if (params.get("voices") !== "1") states.voice = callVoice;
    // No microphone in the picture browser: a stream stands in for it. With call=ask, a short tone
    // after two seconds is "heard" as "Open Settings" (the ask-when-unsure picture).
    const ask = params.get("ask") === "1";
    if (navigator.mediaDevices) {
      navigator.mediaDevices.getUserMedia = async () => {
        const audio = new AudioContext();
        const out = audio.createMediaStreamDestination();
        if (ask) {
          const tone = audio.createOscillator();
          const gain = audio.createGain();
          gain.gain.setValueAtTime(0, audio.currentTime);
          gain.gain.setValueAtTime(0.4, audio.currentTime + 2);
          gain.gain.setValueAtTime(0, audio.currentTime + 3.2);
          tone.connect(gain).connect(out);
          tone.start();
        }
        return out.stream;
      };
    }
    // The top-bar Call goes to the main process and back; here it comes straight back.
    let onCommand: ((command: unknown) => void) | null = null;
    // ?call=1&mic=none#handson-panel: Open Dive's own window on a PC without a microphone.
    const noMic = params.get("mic") === "none";
    if (noMic)
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: () =>
            Promise.reject(new DOMException("Requested device not found", "NotFoundError")),
        },
      });
    const person = { id: "asha-accounts", name: "Emma" };
    const context = {
      ...{ nonce: noMic ? 1 : 0, bot: person, chosen: false, team: [person] },
      ...{ busy: false, turnId: null, steps: [], latestReply: null },
      ...{ approval: null, approvalBot: null, waiting: 0, secureWaiting: false, line: null },
    };
    states.live = loose({
      context: async () => context,
      command: async (command: unknown) => {
        onCommand?.(command);
        return true;
      },
      onCommand: (listener: (command: unknown) => void) => {
        onCommand = listener;
        return () => undefined;
      },
      start: async () => ({}),
      stop: async () => ({}),
      authorize: async () => ({ allowed: true, reason: "" }),
      attachScreen: async () => [],
      realtimeOptions: async () => [],
      frontControl: async () => ({ app: "Excel", found: true }),
      instant: async () => ({ done: true, reason: "" }),
    });
  }
  // FIX-QUEUE picture: one running, four waiting, a mixed two-day history with app notes.
  if (params.get("queue") === "1") {
    const now = Date.now();
    const item = (n: number, text: string, status: string, hoursAgo: number, extra = {}) => ({
      id: `q${n}`,
      messageId: `qm${n}`,
      recipientBotId: "",
      sender: { kind: "user" },
      text,
      attachments: [],
      replyToMessageId: null,
      status,
      position: status === "queued" ? n : null,
      turnId: null,
      error: null,
      createdAt: new Date(now - hoursAgo * 3_600_000).toISOString(),
      ...extra,
    });
    const list = [
      item(0, "Send the 12 December invoices to the five clients", "running", 0),
      item(1, "Draft the reply to Mehta Traders about the late order", "queued", 0),
      item(2, "Update the stock sheet with today's deliveries", "queued", 0),
      item(3, "Book the courier pick-up for tomorrow", "queued", 0),
      item(4, "Summarise this week's sales for the owner", "queued", 0),
      item(5, "Check the bank statement against the ledger", "completed", 1),
      item(6, "Find last month's electricity bill", "failed", 2, {
        error: "The mail box did not answer",
      }),
      item(7, "Approval answered: send the GST file", "completed", 2, { origin: "system" }),
      item(8, "Reply to the three new leads", "completed", 3),
      item(9, "Post the festival offer", "cancelled", 26),
      item(10, "Write the purchase order for packing boxes", "completed", 27),
      item(11, "The browser was handed back to you", "completed", 28, { origin: "system" }),
      item(12, "Call list for pending payments", "interrupted", 30),
    ];
    states.agentPatch = {
      ...(states.agentPatch ?? {}),
      listQueue: async (botId: string) => ({
        botId,
        paused: false,
        deliveries: list.map((delivery) => ({ ...delivery, recipientBotId: botId })),
      }),
    };
  }
  // Crowded-chat proof (owner, 19 Dec): with ?call=1, Omar's chat holds a running task and a
  // queued one, a running plan and one waiting request: crowd=shell|file|message|signin.
  const crowd = params.get("crowd");
  if (crowd) {
    const at = new Date().toISOString();
    const bot = "vikram-sales";
    states.planActive = true;
    states.plans = {
      [bot]: {
        turnId: "t-crowd",
        explanation: null,
        steps: [
          { text: "Open the mail page in the Sahkarmi browser", status: "in_progress" },
          { text: "Fill the sign-in fields", status: "pending" },
          { text: "Check the inbox opens", status: "pending" },
        ],
      },
    };
    const delivery = (n: number, text: string, status: string) => ({
      id: `c${n}`,
      messageId: `cm${n}`,
      recipientBotId: bot,
      sender: { kind: "user" },
      text,
      attachments: [],
      replyToMessageId: null,
      status,
      position: status === "queued" ? n : null,
      turnId: status === "running" ? "t-crowd" : null,
      error: null,
      createdAt: at,
    });
    states.agentPatch = {
      ...(states.agentPatch ?? {}),
      listQueue: async (botId: string) => ({
        botId,
        paused: false,
        deliveries:
          botId === bot
            ? [
                delivery(0, "Open the browser and sign in to the shop mail", "running"),
                delivery(1, "Then list today's unread orders", "queued"),
                delivery(2, "Reply to the two oldest ones", "queued"),
              ]
            : [],
      }),
    };
    // A 300-character command: the whole of it must be readable above the buttons.
    const folder = String.raw`C:\Users\Example\Documents\Orders`;
    const command =
      `powershell -NoProfile -Command "Get-ChildItem -Path ${folder} -Filter *.csv | ` +
      "Where-Object { $_.LastWriteTime -gt (Get-Date).AddDays(-7) } | ForEach-Object { Import-Csv $_.FullName } | " +
      "Group-Object Customer | Sort-Object Count -Descending | Select-Object -First 10 Name, Count | " +
      `Export-Csv ${folder}\\top-customers.csv -NoTypeInformation"`;
    const ask = (extra: Record<string, unknown>) => ({
      id: `crowd-${crowd}`,
      botId: bot,
      category: "other",
      amount: null,
      status: "pending",
      createdAt: at,
      decidedAt: null,
      note: null,
      kind: "permission",
      workspaceId: "workspace-1",
      ...extra,
    });
    const requests: Record<string, unknown> = {
      shell: ask({
        permissionCategory: "shell",
        title: "Omar wants to run a Windows command on your computer to make a list",
        details: [
          "Omar is asking your permission to run a Windows command on your computer to make a list.",
          "Why: you asked for this week's top customers.",
          "What will happen: this runs on your computer at once.",
          "What if I say no? Nothing happens. Omar will not do this.",
        ].join("\n"),
        technical: command,
      }),
      file: ask({
        permissionCategory: "file_modify",
        title: "Omar wants to change top-customers.csv in Orders",
        details: [
          `Omar is asking your permission to change top-customers.csv in ${folder}.`,
          "Why: you asked for this week's top customers.",
          "What if I say no? Nothing happens. Omar will not do this.",
        ].join("\n"),
        technical: `${folder}\\top-customers.csv (12 lines replaced)`,
      }),
      message: ask({
        category: "message",
        permissionCategory: "external_messages",
        title: "Omar wants to send an email to orders@example.com",
        details: [
          "Omar is asking your permission to send an email to orders@example.com.",
          "Why: you asked to reply to the two oldest orders.",
          "What if I say no? Nothing happens. Omar will not send it.",
        ].join("\n"),
        technical: [
          "To: orders@example.com",
          "Subject: Your order 1042",
          "",
          "Hello, your order 1042 leaves our shop tomorrow morning. Thank you for waiting.",
        ].join("\n"),
      }),
    };
    if (crowd === "signin") {
      states.approvalList = [];
      states.browserPatch = {
        listSecureInputs: async () => [
          {
            id: "secure-crowd",
            botId: bot,
            kind: "username",
            label: "Email or phone",
            origin: "https://accounts.example.com",
            tabId: "tab-1",
            createdAt: at,
          },
        ],
      };
    } else {
      states.approvalList = [requests[crowd] ?? requests.shell];
    }
  }
  return states;
}
