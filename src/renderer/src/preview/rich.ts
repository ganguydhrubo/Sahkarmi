// A rich profile for the preview, like the owner's (20 Dec): a team of 26 with long names, N
// waiting requests, and Team projects with a Windows path in the goal and failed ones with their
// reasons. preview.html?rich=1&approvals=12&usage=near. The desktop app never loads this file.
import type { ApprovalRequest, BotSummary } from "../../../shared/ipc";

type Loose = Record<string, unknown>;

const LONG_NAMES = [
  "New coworker 11",
  "Sahkarmi - Outreach - LinkedIn and Reddit",
  "Pablisher Sahkarmi",
  "Scholler Google",
  "Reddit and others",
  "linkdin publisher",
  "Accounts and GST filing for the Kolkata showroom",
  "Kundenservice-Weiterleitungsassistent",
  "Team Planner",
  "Team Researcher",
  "Team Writer",
  "Team Reviewer",
  "Team Builder",
  "Team Checker",
  "MD",
  "seo",
  "Sales follow-ups and quotations",
];

const PATH = String.raw`C:\Users\Example\Desktop\Handoff Master\Sahkarmi_Website_Job_For_Builder_2026-12-19.md`;

/** Adds the team to `bots` (in place) and returns the requests and Team projects to show. */
export function richPreview(
  params: URLSearchParams,
  bots: BotSummary[],
  approvals: ApprovalRequest[],
): { approvals: ApprovalRequest[]; runs: Loose[] } {
  const template = bots[1];
  if (template && !bots.some((bot) => bot.id === "rich-0")) {
    for (const [index, name] of LONG_NAMES.entries()) {
      // "Team Planner" plans, "Team Writer" writes…: real roles, so the team cards can be judged.
      const role = name.startsWith("Team ") ? name.slice(5) : template.role;
      bots.push({ ...structuredClone(template), id: `rich-${index}`, name, role, threadId: null });
    }
  }
  const waiting = Number(params.get("approvals") ?? "0");
  const base = approvals[0];
  const asked =
    waiting > 0 && base
      ? Array.from({ length: waiting }, (_, index) => ({
          ...structuredClone(base),
          id: `rich-approval-${index}`,
          status: "pending" as ApprovalRequest["status"],
        }))
      : approvals;
  const now = Date.now();
  const at = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  const task = (id: string, title: string, status: string, extra: Loose = {}) => ({
    id,
    runId: "run-path",
    title,
    description: `Read ${PATH} and do the job in it, step by step, without skipping anything.`,
    role: "researcher",
    assignedBotId: "rich-9",
    assignedInstanceId: `inst-${id}`,
    dependencies: [],
    inputs: {},
    deliverables: [],
    acceptanceCriteria: [],
    status,
    attemptCount: 1,
    maxAttempts: 3,
    error: null,
    evidence: [],
    createdAt: at(30),
    updatedAt: at(5),
    ...extra,
  });
  const instance = (n: number, role: string, status: string) => ({
    instanceId: `inst-${n}`,
    botId: `rich-${8 + n}`,
    botName: LONG_NAMES[8 + n],
    role,
    status,
    workspacePath: "",
  });
  const run = (id: string, objective: string, status: string, extra: Loose = {}): Loose => ({
    id,
    workspaceId: bots[0]?.workspaceId ?? "workspace-1",
    objective,
    strategy: "multi-agent",
    status,
    tasks: [],
    instances: [],
    messages: [],
    deliverables: [],
    error: null,
    startedAt: at(40),
    completedAt: null,
    engine: "graph",
    plannedBy: "ceo",
    leadBotId: "rich-0",
    leadName: "New coworker",
    ...extra,
  });
  const runs = [
    run(
      "run-path",
      `Read ${PATH} carefully, then do the job in it: change anything that needs changing and write a short report of what you did and why, with every file you touched.`,
      "running",
      {
        tasks: [
          task("t1", "Read the job file", "running", {
            evidence: [
              {
                type: "files",
                passed: false,
                summary: "HANDOFF.md was not found",
                timestamp: at(9),
              },
              { type: "files", passed: true, summary: "Found", timestamp: at(6) },
              { type: "review", passed: false, summary: "Too short", timestamp: at(5) },
            ],
          }),
          task("t2", "Plan the changes", "completed", {
            evidence: [
              { type: "files", passed: false, summary: "plan.md was not found", timestamp: at(8) },
              { type: "files", passed: true, summary: "plan.md is there", timestamp: at(4) },
              { type: "review", passed: false, summary: "The plan skips step 3", timestamp: at(3) },
            ],
          }),
          task("t3", "Make the changes", "pending"),
          task("t4", "Write the report", "pending"),
        ],
        instances: [
          instance(0, "planner", "working"),
          instance(1, "researcher", "ready"),
          instance(2, "writer", "ready"),
          instance(3, "reviewer", "waiting"),
          instance(4, "builder", "ready"),
          instance(5, "checker", "ready"),
        ],
      },
    ),
    run(
      "run-plan",
      "Make a Diwali offer post, a price list and a WhatsApp message for customers",
      "planning",
    ),
    run("run-f1", "Reply to every unread customer email from last week", "failed", {
      error:
        "New coworker 11 hit its AI usage limit, so the team stopped instead of retrying. Choose another model for the team (or wait for the limit to reset) and start again.",
    }),
    run("run-f2", "Find ten new wholesale buyers in Kolkata", "failed", {
      error: 'Coworker "Team Researcher" is not available.',
    }),
    run("run-f3", "Update the stock sheet with today's deliveries", "failed"),
  ];
  return { approvals: asked, runs };
}
