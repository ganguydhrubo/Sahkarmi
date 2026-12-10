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
    ...(box.textKey ? { text: words(box.textKey) } : {}),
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
