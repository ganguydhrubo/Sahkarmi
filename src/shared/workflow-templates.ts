import { coworkerForRole } from "./routine-templates";
import {
  arrangeWorkflow,
  type WorkflowBranch,
  type WorkflowEdge,
  type WorkflowNode,
  type WorkflowNodeType,
  type WorkflowStart,
} from "./workflow-graph";

/**
 * Ready-made workflows in simple words. A template is only a starting point: it opens on the
 * canvas, nothing runs until the owner presses Run or switches its schedule on. The words come
 * from the language files (the keys below), and coworkers are matched by role from the owner's
 * own team.
 */
export interface WorkflowTemplateBox {
  key: string;
  type: WorkflowNodeType;
  /** Coworker steps: the role that should do it. */
  role?: string;
  /** Message key of the instruction, question or note. */
  textKey?: string;
  /** Words that are never translated, such as {{box:draft}}. */
  text?: string;
  /** Wait boxes: how long. */
  wait?: { amount: number; unit: "minutes" | "hours" };
}

export interface WorkflowTemplate {
  id: string;
  nameKey: string;
  descriptionKey: string;
  start: WorkflowStart;
  boxes: WorkflowTemplateBox[];
  arrows: Array<[from: string, to: string, label?: WorkflowBranch]>;
}

export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    id: "daily-sales-summary",
    nameKey: "wfTplSalesName",
    descriptionKey: "wfTplSalesDesc",
    start: { mode: "schedule", cadence: { kind: "daily", time: "19:00" } },
    boxes: [
      { key: "start", type: "start" },
      { key: "sum", type: "coworker", role: "Accounts", textKey: "wfTplSalesStep" },
      { key: "end", type: "end", textKey: "wfTplSalesEnd" },
    ],
    arrows: [
      ["start", "sum"],
      ["sum", "end"],
    ],
  },
  {
    id: "unpaid-invoice-reminder",
    nameKey: "wfTplInvoiceName",
    descriptionKey: "wfTplInvoiceDesc",
    start: { mode: "schedule", cadence: { kind: "weekly", day: 1, time: "10:00" } },
    boxes: [
      { key: "start", type: "start" },
      { key: "list", type: "coworker", role: "Accounts", textKey: "wfTplInvoiceList" },
      { key: "any", type: "if", textKey: "wfTplInvoiceIf" },
      { key: "draft", type: "coworker", role: "Accounts", textKey: "wfTplInvoiceDraft" },
      { key: "ask", type: "ask", textKey: "wfTplInvoiceAsk" },
      { key: "send", type: "coworker", role: "Accounts", textKey: "wfTplInvoiceSend" },
      { key: "none", type: "end", textKey: "wfTplInvoiceNone" },
      { key: "held", type: "end", textKey: "wfTplInvoiceHeld" },
    ],
    arrows: [
      ["start", "list"],
      ["list", "any"],
      ["any", "draft", "yes"],
      ["any", "none", "no"],
      ["draft", "ask"],
      ["ask", "send", "yes"],
      ["ask", "held", "no"],
    ],
  },
  {
    id: "new-lead-reply",
    nameKey: "wfTplLeadName",
    descriptionKey: "wfTplLeadDesc",
    start: { mode: "manual" },
    boxes: [
      { key: "start", type: "start" },
      { key: "research", type: "coworker", role: "Research", textKey: "wfTplLeadResearch" },
      { key: "draft", type: "coworker", role: "Sales", textKey: "wfTplLeadDraft" },
      { key: "ask", type: "ask", textKey: "wfTplLeadAsk" },
      { key: "send", type: "coworker", role: "Sales", textKey: "wfTplLeadSend" },
      { key: "held", type: "end", textKey: "wfTplLeadHeld" },
    ],
    arrows: [
      ["start", "research"],
      ["research", "draft"],
      ["draft", "ask"],
      ["ask", "send", "yes"],
      ["ask", "held", "no"],
    ],
  },
  {
    id: "email-auto-reply",
    nameKey: "wfTplMailName",
    descriptionKey: "wfTplMailDesc",
    start: { mode: "email" },
    boxes: [
      { key: "start", type: "start" },
      { key: "draft", type: "coworker", role: "Support", textKey: "wfTplMailDraft" },
      { key: "ask", type: "ask", textKey: "wfTplMailAsk" },
      { key: "send", type: "email", text: "{{box:draft}}" },
      { key: "held", type: "end", textKey: "wfTplMailHeld" },
    ],
    arrows: [
      ["start", "draft"],
      ["draft", "ask"],
      ["ask", "send", "yes"],
      ["ask", "held", "no"],
    ],
  },
  {
    id: "email-sort",
    nameKey: "wfTplSortName",
    descriptionKey: "wfTplSortDesc",
    start: { mode: "email" },
    boxes: [
      { key: "start", type: "start" },
      { key: "urgent", type: "if", textKey: "wfTplSortIf" },
      { key: "phone", type: "phone", textKey: "wfTplSortPhone" },
      { key: "later", type: "end", textKey: "wfTplSortLater" },
    ],
    arrows: [
      ["start", "urgent"],
      ["urgent", "phone", "yes"],
      ["urgent", "later", "no"],
    ],
  },
  {
    id: "morning-plan",
    nameKey: "wfTplMorningName",
    descriptionKey: "wfTplMorningDesc",
    start: { mode: "schedule", cadence: { kind: "weekdays", time: "09:00" } },
    boxes: [
      { key: "start", type: "start" },
      { key: "plan", type: "coworker", role: "Ops", textKey: "wfTplMorningStep" },
      { key: "phone", type: "phone", textKey: "wfTplMorningPhone" },
    ],
    arrows: [
      ["start", "plan"],
      ["plan", "phone"],
    ],
  },
  {
    id: "weekly-report",
    nameKey: "wfTplWeeklyName",
    descriptionKey: "wfTplWeeklyDesc",
    start: { mode: "schedule", cadence: { kind: "weekly", day: 5, time: "17:00" } },
    boxes: [
      { key: "start", type: "start" },
      { key: "gather", type: "coworker", role: "Ops", textKey: "wfTplWeeklyGather" },
      { key: "write", type: "coworker", role: "Content", textKey: "wfTplWeeklyWrite" },
      { key: "end", type: "end", textKey: "wfTplWeeklyEnd" },
    ],
    arrows: [
      ["start", "gather"],
      ["gather", "write"],
      ["write", "end"],
    ],
  },
  {
    id: "blog-post",
    nameKey: "wfTplBlogName",
    descriptionKey: "wfTplBlogDesc",
    start: { mode: "manual" },
    boxes: [
      { key: "start", type: "start" },
      { key: "research", type: "coworker", role: "Research", textKey: "wfTplBlogResearch" },
      { key: "write", type: "coworker", role: "Content", textKey: "wfTplBlogWrite" },
      { key: "ask", type: "ask", textKey: "wfTplBlogAsk" },
      { key: "done", type: "end", textKey: "wfTplBlogDone" },
      { key: "held", type: "end", textKey: "wfTplBlogHeld" },
    ],
    arrows: [
      ["start", "research"],
      ["research", "write"],
      ["write", "ask"],
      ["ask", "done", "yes"],
      ["ask", "held", "no"],
    ],
  },
  {
    id: "social-posts",
    nameKey: "wfTplSocialName",
    descriptionKey: "wfTplSocialDesc",
    start: { mode: "schedule", cadence: { kind: "weekly", day: 1, time: "11:00" } },
    boxes: [
      { key: "start", type: "start" },
      { key: "ideas", type: "coworker", role: "Content", textKey: "wfTplSocialIdeas" },
      { key: "ask", type: "ask", textKey: "wfTplSocialAsk" },
      { key: "done", type: "end", textKey: "wfTplSocialDone" },
      { key: "held", type: "end", textKey: "wfTplSocialHeld" },
    ],
    arrows: [
      ["start", "ideas"],
      ["ideas", "ask"],
      ["ask", "done", "yes"],
      ["ask", "held", "no"],
    ],
  },
  {
    id: "support-ticket",
    nameKey: "wfTplTicketName",
    descriptionKey: "wfTplTicketDesc",
    start: { mode: "webhook" },
    boxes: [
      { key: "start", type: "start" },
      { key: "angry", type: "if", textKey: "wfTplTicketIf" },
      { key: "phone", type: "phone", textKey: "wfTplTicketPhone" },
      { key: "draft", type: "coworker", role: "Support", textKey: "wfTplTicketDraft" },
    ],
    arrows: [
      ["start", "angry"],
      ["angry", "phone", "yes"],
      ["angry", "draft", "no"],
    ],
  },
  {
    id: "follow-up",
    nameKey: "wfTplFollowName",
    descriptionKey: "wfTplFollowDesc",
    start: { mode: "manual" },
    boxes: [
      { key: "start", type: "start" },
      { key: "first", type: "coworker", role: "Sales", textKey: "wfTplFollowFirst" },
      { key: "wait", type: "wait", wait: { amount: 48, unit: "hours" } },
      { key: "check", type: "if", textKey: "wfTplFollowIf" },
      { key: "again", type: "coworker", role: "Sales", textKey: "wfTplFollowAgain" },
      { key: "done", type: "end", textKey: "wfTplFollowDone" },
    ],
    arrows: [
      ["start", "first"],
      ["first", "wait"],
      ["wait", "check"],
      ["check", "again", "yes"],
      ["check", "done", "no"],
    ],
  },
  {
    id: "expense-check",
    nameKey: "wfTplExpenseName",
    descriptionKey: "wfTplExpenseDesc",
    start: { mode: "telegram" },
    boxes: [
      { key: "start", type: "start" },
      { key: "read", type: "coworker", role: "Accounts", textKey: "wfTplExpenseRead" },
      { key: "big", type: "if", textKey: "wfTplExpenseIf" },
      { key: "ask", type: "ask", textKey: "wfTplExpenseAsk" },
      { key: "log", type: "coworker", role: "Accounts", textKey: "wfTplExpenseLog" },
    ],
    arrows: [
      ["start", "read"],
      ["read", "big"],
      ["big", "ask", "yes"],
      ["big", "log", "no"],
      ["ask", "log", "yes"],
    ],
  },
  {
    id: "meeting-notes",
    nameKey: "wfTplMeetName",
    descriptionKey: "wfTplMeetDesc",
    start: { mode: "telegram" },
    boxes: [
      { key: "start", type: "start" },
      { key: "notes", type: "coworker", role: "Ops", textKey: "wfTplMeetNotes" },
      { key: "tasks", type: "coworker", role: "Ops", textKey: "wfTplMeetTasks" },
      { key: "phone", type: "phone", textKey: "wfTplMeetPhone" },
    ],
    arrows: [
      ["start", "notes"],
      ["notes", "tasks"],
      ["tasks", "phone"],
    ],
  },
  {
    id: "competitor-watch",
    nameKey: "wfTplRivalName",
    descriptionKey: "wfTplRivalDesc",
    start: { mode: "schedule", cadence: { kind: "weekly", day: 3, time: "10:00" } },
    boxes: [
      { key: "start", type: "start" },
      { key: "look", type: "coworker", role: "Research", textKey: "wfTplRivalLook" },
      { key: "news", type: "if", textKey: "wfTplRivalIf" },
      { key: "phone", type: "phone", textKey: "wfTplRivalPhone" },
      { key: "quiet", type: "end", textKey: "wfTplRivalQuiet" },
    ],
    arrows: [
      ["start", "look"],
      ["look", "news"],
      ["news", "phone", "yes"],
      ["news", "quiet", "no"],
    ],
  },
  {
    id: "after-routine-report",
    nameKey: "wfTplAfterName",
    descriptionKey: "wfTplAfterDesc",
    start: { mode: "manual" },
    boxes: [
      { key: "start", type: "start" },
      { key: "check", type: "coworker", role: "Ops", textKey: "wfTplAfterCheck" },
      { key: "phone", type: "phone", textKey: "wfTplAfterPhone" },
    ],
    arrows: [
      ["start", "check"],
      ["check", "phone"],
    ],
  },
];

/** A template as a real graph: words in the owner's language, coworkers from the owner's team. */
export function workflowFromTemplate(
  template: WorkflowTemplate,
  bots: Array<{ id: string; role: string }>,
  words: (key: string) => string,
): { nodes: WorkflowNode[]; edges: WorkflowEdge[]; start: WorkflowStart } {
  const nodes: WorkflowNode[] = template.boxes.map((box) => ({
    id: box.key,
    type: box.type,
    x: 0,
    y: 0,
    ...(box.type === "coworker" ? { botId: coworkerForRole(box.role, bots) } : {}),
    ...(box.textKey ? { text: words(box.textKey) } : box.text ? { text: box.text } : {}),
    ...(box.wait ?? {}),
  }));
  const edges: WorkflowEdge[] = template.arrows.map(([from, to, label], index) => ({
    id: `e${index + 1}`,
    from,
    to,
    ...(label ? { label } : {}),
  }));
  const placed = arrangeWorkflow(nodes, edges);
  for (const node of nodes) Object.assign(node, placed[node.id]);
  return { nodes, edges, start: structuredClone(template.start) };
}
