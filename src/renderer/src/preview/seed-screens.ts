// Sample data for the screens behind the menu (schedules, memory, shared files, knowledge).
// Everything here is made up for the website preview.
import type {
  AgentMemory,
  KnowledgeBaseSummary,
  ScheduledTask,
  SharedFileEntry,
} from "../../../shared/ipc";

const WORKSPACE = "my-business";
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const always =
  <T>(value: T) =>
  async () =>
    structuredClone(value);

let schedules: ScheduledTask[] = [
  {
    id: "schedule-1",
    botId: "mitra-lead",
    text: "Send me the daily sales report from the billing sheet.",
    cadence: { kind: "daily", time: "09:00" },
    enabled: true,
    createdAt: daysAgo(20),
    lastRunAt: daysAgo(0.6),
    nextRunAt: hoursFromNow(10),
  },
  {
    id: "schedule-2",
    botId: "vikram-sales",
    text: "Check open quotations and draft follow-ups for my approval.",
    cadence: { kind: "weekdays", time: "11:00" },
    enabled: true,
    createdAt: daysAgo(14),
    lastRunAt: daysAgo(1),
    nextRunAt: hoursFromNow(12),
  },
  {
    id: "schedule-3",
    botId: "asha-accounts",
    text: "Match this week's purchase bills with the supplier statements.",
    cadence: { kind: "weekly", day: 1, time: "10:00" },
    enabled: true,
    createdAt: daysAgo(30),
    lastRunAt: daysAgo(5),
    nextRunAt: hoursFromNow(40),
  },
  {
    id: "schedule-4",
    botId: "arjun-research",
    text: "Look for new price lists from our top five suppliers.",
    cadence: { kind: "weekly", day: 5, time: "16:00" },
    enabled: false,
    createdAt: daysAgo(9),
    lastRunAt: null,
    nextRunAt: null,
  },
];

function memory(
  id: string,
  category: AgentMemory["category"],
  key: string,
  content: string,
  authorBotId: string,
  days: number,
): AgentMemory {
  return {
    id,
    workspaceId: WORKSPACE,
    category,
    key,
    content,
    authorBotId,
    tags: [],
    createdAt: daysAgo(days),
    updatedAt: daysAgo(days),
  };
}

let memories: AgentMemory[] = [
  memory(
    "m1",
    "preference",
    "Report style",
    "The owner likes short reports: a table first, then three lines of advice.",
    "mitra-lead",
    12,
  ),
  memory(
    "m2",
    "fact",
    "Tax filing day",
    "The sales tax return is filed by the 20th. Remind the owner on the 15th.",
    "asha-accounts",
    9,
  ),
  memory(
    "m3",
    "decision",
    "Follow-up rule",
    "Follow up on a quotation after 3 days, and once more after 7 days. Never a third time.",
    "vikram-sales",
    6,
  ),
  memory(
    "m4",
    "preference",
    "Post language",
    "Shop posts are written in simple English with one line in the customer's own language at the end.",
    "kavya-content",
    4,
  ),
  memory(
    "m5",
    "fact",
    "Main suppliers",
    "Five suppliers matter most. Their price lists are saved in Shared files > Suppliers.",
    "arjun-research",
    2,
  ),
];

function file(name: string, kind: SharedFileEntry["kind"], size: number, days: number) {
  return { name, path: name, kind, size, modifiedAt: daysAgo(days) } satisfies SharedFileEntry;
}

const FILES: Record<string, SharedFileEntry[]> = {
  "": [
    file("Purchases", "directory", 0, 1),
    file("Suppliers", "directory", 0, 2),
    file("Tax-October-working.xlsx", "file", 48_210, 0.02),
    file("Quotation-follow-ups.docx", "file", 21_904, 0.03),
    file("Holiday-offer-post.png", "file", 312_480, 0.06),
    file("Daily-sales-report.pdf", "file", 96_112, 0.6),
  ],
  Purchases: [
    file("Purchases/October", "directory", 0, 1),
    file("Purchases/Supplier-statement-October.xlsx", "file", 61_330, 3),
  ],
  Suppliers: [
    file("Suppliers/Price-comparison.pdf", "file", 88_400, 0.05),
    file("Suppliers/Price-list-1.pdf", "file", 240_118, 0.05),
    file("Suppliers/Price-list-2.pdf", "file", 198_772, 0.05),
  ],
};

const KNOWLEDGE: KnowledgeBaseSummary[] = [
  {
    id: "kb-1",
    name: "Company papers",
    workspaceId: WORKSPACE,
    botIds: ["mitra-lead", "asha-accounts", "vikram-sales"],
    privacy: "coworkers",
    createdAt: daysAgo(25),
    updatedAt: daysAgo(1),
    sources: [
      {
        id: "src-1",
        path: "C:\\Sahkarmi\\Shared\\Price-list-2026.pdf",
        name: "Price-list-2026.pdf",
        kind: "pdf",
        size: 412_300,
        pages: 12,
        chunkCount: 46,
        status: "ready",
        error: null,
        enabled: true,
        folderId: null,
        indexedAt: daysAgo(1),
      },
      {
        id: "src-2",
        path: "C:\\Sahkarmi\\Shared\\Customer-terms.docx",
        name: "Customer-terms.docx",
        kind: "docx",
        size: 38_900,
        pages: null,
        chunkCount: 18,
        status: "ready",
        error: null,
        enabled: true,
        folderId: null,
        indexedAt: daysAgo(3),
      },
      {
        id: "src-3",
        path: "C:\\Sahkarmi\\Shared\\Customers.xlsx",
        name: "Customers.xlsx",
        kind: "xlsx",
        size: 96_420,
        pages: null,
        chunkCount: 64,
        status: "ready",
        error: null,
        enabled: true,
        folderId: null,
        indexedAt: daysAgo(3),
      },
    ],
    folders: [],
    chunkCount: 128,
    indexing: false,
  },
];

export const SCREENS: Record<string, unknown> = {
  business: {
    // No sample books: Home has no money lines, as in an app without them.
    records: { cards: async () => null, value: async () => null },
    listTargets: async () => [
      {
        id: "target-1",
        title: "Quarterly sales",
        metric: "Orders",
        unit: "orders",
        targetValue: 1200,
        currentValue: 998,
        period: "quarterly",
        dueDate: null,
        botId: null,
        notes: "",
        updatedAt: new Date().toISOString(),
      },
    ],
    integrations: async () => [
      {
        id: "spreadsheets",
        name: "Spreadsheets",
        support: "manual-import",
        summary:
          "Exported reports, Excel and CSV files in Shared files can be read and reconciled.",
        accessNeeded: "None: you export the file yourself.",
        workaround: "Export to Excel or CSV and drop the file in Shared files.",
      },
      {
        id: "email",
        name: "Email",
        support: "browser-assisted",
        summary: "Coworkers draft replies; sending always waits for your OK.",
        accessNeeded: "Your email account, connected in Settings.",
        workaround: "Drafts go to your Approvals before anything is sent.",
      },
    ],
  },
  schedules: {
    list: async () => structuredClone(schedules),
    setEnabled: async (id: string, enabled: boolean) => {
      schedules = schedules.map((item) => (item.id === id ? { ...item, enabled } : item));
      return structuredClone(schedules);
    },
    delete: async (id: string) => {
      schedules = schedules.filter((item) => item.id !== id);
      return structuredClone(schedules);
    },
    runNow: async () => structuredClone(schedules),
    create: async () => structuredClone(schedules),
  },
  memory: {
    list: async () => ({ memories: structuredClone(memories), total: memories.length, offset: 0 }),
    delete: async (id: string) => {
      memories = memories.filter((item) => item.id !== id);
      return true;
    },
    save: async (input: Partial<AgentMemory>) => {
      const saved = memory(
        `m${Date.now()}`,
        input.category ?? "fact",
        input.key ?? "Note",
        input.content ?? "",
        input.authorBotId ?? "mitra-lead",
        0,
      );
      memories = [saved, ...memories];
      return saved;
    },
  },
  files: {
    list: async (directory = "") => ({
      root: "C:\\Sahkarmi\\Shared",
      directory,
      entries: structuredClone(FILES[directory] ?? []),
    }),
    add: async () => null,
    open: async () => undefined,
  },
  knowledge: {
    list: always(KNOWLEDGE),
    create: always(KNOWLEDGE),
    update: always(KNOWLEDGE),
    delete: always(KNOWLEDGE),
    addFiles: always(KNOWLEDGE),
    addFolder: always(KNOWLEDGE),
    removeFolder: always(KNOWLEDGE),
    removeSource: always(KNOWLEDGE),
    setSourceEnabled: always(KNOWLEDGE),
    sync: always(KNOWLEDGE),
    pathsForFiles: () => [],
    search: always({ hits: [], kbIds: [] }),
    openSource: always(undefined),
    semanticStatus: always(null),
    installSemantic: always(null),
    removeSemantic: always(null),
  },
};
