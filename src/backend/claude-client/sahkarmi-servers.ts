import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import {
  DESK_INPUT_HELP,
  DESK_TOOL_DESCRIPTION,
  ROUTINE_TOOL_DESCRIPTION,
  WEEK_DAYS,
} from "../agent-service/team-tools";
import {
  APPROVAL_DETAILS_HELP,
  APPROVAL_TITLE_HELP,
  APPROVAL_TOOL_DESCRIPTION,
} from "../approval-wording";
import {
  ACT_DESCRIPTION,
  OPEN_DESCRIPTION,
  SCREENSHOT_DESCRIPTION,
  SNAPSHOT_DESCRIPTION,
} from "../browser-act";
import { MEETING_NOTES_DESCRIPTION } from "../browser-host/meeting-notes";
import { WAIT_DESCRIPTION } from "../browser-host/page-wait";
import { LIST_DEVICES_ALL_HELP, LIST_DEVICES_DESCRIPTION } from "../devices";
import { HELP_KINDS, TAKEOVER_DESCRIPTION } from "../help-memory";
import {
  LIST_KNOWLEDGE_BASES_DESCRIPTION,
  LIST_MEMORIES_DESCRIPTION,
  LIST_SKILLS_DESCRIPTION,
  READ_DOCUMENT_SECTION_DESCRIPTION,
  READ_SKILL_DESCRIPTION,
  SAVE_MEMORY_DESCRIPTION,
  SAVE_SKILL_DESCRIPTION,
  SEARCH_KNOWLEDGE_BASE_DESCRIPTION,
  SEARCH_MEMORY_DESCRIPTION,
  SEARCH_PAST_CHATS_DESCRIPTION,
} from "../learning-tools";

/** Sends one MCP tool call to the app as a dynamic tool call. */
export type ToolBridge = (
  namespace: string,
  name: string,
  args: unknown,
) => Promise<CallToolResult>;

const BROWSER = "sahkarmi_browser";
const TEAM = "sahkarmi";

const APPROVAL_KINDS = ["payment", "message", "submission", "data", "other"] as const;
const MEMORY_KINDS = ["architecture", "preference", "decision", "fact"] as const;
const AVATAR_SHAPES = [
  "blob",
  "pebble",
  "squircle",
  "tablet",
  "wedge",
  "hex",
  "cloud",
  "teardrop",
] as const;
const AVATAR_COLORS = [
  "orange",
  "blue",
  "green",
  "cyan",
  "yellow",
  "violet",
  "magenta",
  "red",
  "brown",
  "black",
  "gray",
] as const;
const BROWSER_ACTIONS = [
  "click",
  "type",
  "key",
  "paste",
  "scroll",
  "upload",
  "back",
  "forward",
  "reload",
] as const;

/** The browser server: a private Chromium the coworker drives by tab id and snapshot refs. */
function browserServer(bridge: ToolBridge) {
  const forward = (name: string) => (args: unknown) => bridge(BROWSER, name, args);
  return createSdkMcpServer({
    name: BROWSER,
    version: "0.1.0",
    tools: [
      tool(
        "open",
        OPEN_DESCRIPTION,
        { url: z.string(), show: z.boolean().optional() },
        forward("open"),
      ),
      tool("list_tabs", "List Sahkarmi browser tabs.", {}, forward("list_tabs")),
      tool(
        "snapshot",
        SNAPSHOT_DESCRIPTION,
        { tabId: z.string(), offset: z.number().int().min(0).optional() },
        forward("snapshot"),
      ),
      tool(
        "act",
        ACT_DESCRIPTION,
        {
          tabId: z.string(),
          revision: z.number().int(),
          snapshot: z.boolean().optional(),
          action: z.object({
            type: z.enum(BROWSER_ACTIONS),
            ref: z.string().optional(),
            paths: z.array(z.string()).max(10).optional(),
            text: z.string().optional(),
            submit: z.boolean().optional(),
            key: z.string().optional(),
            deltaY: z.number().optional(),
          }),
        },
        forward("act"),
      ),
      tool(
        "screenshot",
        SCREENSHOT_DESCRIPTION,
        { tabId: z.string(), ref: z.string().optional() },
        forward("screenshot"),
      ),
      tool(
        "wait",
        WAIT_DESCRIPTION,
        {
          tabId: z.string(),
          text: z.string().optional(),
          gone: z.string().optional(),
          element: z.string().optional(),
          download: z.boolean().optional(),
          minutes: z.number().optional(),
          ownerLimit: z.boolean().optional(),
        },
        forward("wait"),
      ),
      tool(
        "close_tab",
        "Close an Sahkarmi browser tab.",
        { tabId: z.string() },
        forward("close_tab"),
      ),
      tool(
        "meeting_notes",
        MEETING_NOTES_DESCRIPTION,
        { tabId: z.string(), action: z.enum(["start", "read", "stop"]) },
        forward("meeting_notes"),
      ),
    ],
  });
}

/** The team server: messages, approvals, plans, memory, knowledge and skills. */
function teamServer(bridge: ToolBridge) {
  const forward = (name: string) => (args: unknown) => bridge(TEAM, name, args);
  const memoryKind = z.enum(MEMORY_KINDS);
  return createSdkMcpServer({
    name: TEAM,
    version: "0.1.0",
    tools: [
      tool(
        "list_agents",
        "List Sahkarmi agents that can receive local messages.",
        {},
        forward("list_agents"),
      ),
      tool(
        "list_devices",
        LIST_DEVICES_DESCRIPTION,
        { includeAll: z.boolean().optional().describe(LIST_DEVICES_ALL_HELP) },
        forward("list_devices"),
      ),
      tool(
        "request_approval",
        APPROVAL_TOOL_DESCRIPTION,
        {
          title: z.string().min(1).max(200).describe(APPROVAL_TITLE_HELP),
          details: z.string().max(8_000).describe(APPROVAL_DETAILS_HELP),
          category: z.enum(APPROVAL_KINDS),
          amount: z.string().max(60).nullable().optional(),
        },
        forward("request_approval"),
      ),
      tool(
        "list_approvals",
        "List the coworkers' approval requests you hold authority to decide.",
        {},
        forward("list_approvals"),
      ),
      tool(
        "decide_approval",
        "Approve or reject a coworker's request, only if the owner gave you authority for its kind. Never for your own requests.",
        {
          approvalId: z.string().min(1),
          decision: z.enum(["approved", "rejected"]),
          note: z.string().max(2_000).optional(),
        },
        forward("decide_approval"),
      ),
      tool(
        "delegate_approval_authority",
        "CEO only: pass part of the approval authority the owner gave you to one employee. An empty categories list takes it back.",
        {
          botId: z.string().min(1),
          categories: z.array(z.enum(APPROVAL_KINDS)),
          hours: z.number().positive().optional(),
        },
        forward("delegate_approval_authority"),
      ),
      tool(
        "request_browser_takeover",
        TAKEOVER_DESCRIPTION,
        {
          reason: z.string().min(1).max(4_000),
          kind: z.enum(HELP_KINDS),
          waitFor: z
            .object({
              gone: z.string().optional(),
              appears: z.string().optional(),
              address: z.string().optional(),
            })
            .optional(),
        },
        forward("request_browser_takeover"),
      ),
      tool(
        "request_secure_input",
        "Ask the owner to type a password, OTP, PIN or login ID (kind username) into one page field through a secure card in their chat. Pass tabId, revision and ref from a fresh snapshot. You never see the value; you are messaged when it is filled.",
        {
          tabId: z.string().min(1),
          revision: z.number().int(),
          ref: z.string().min(1),
          kind: z.enum(["password", "otp", "pin", "username", "other"]),
          label: z.string().max(80).optional(),
          submit: z.boolean().optional(),
        },
        forward("request_secure_input"),
      ),
      tool(
        "send_message",
        "Send an asynchronous message or local files to Sahkarmi coworkers.",
        {
          recipientBotIds: z.array(z.string()).min(1).max(32),
          text: z.string().min(1).max(100_000),
          paths: z.array(z.string()).max(10).optional(),
          replyToMessageId: z.string().nullable().optional(),
        },
        forward("send_message"),
      ),
      tool(
        "create_or_update_routine",
        ROUTINE_TOOL_DESCRIPTION,
        {
          name: z.string().min(1).max(80),
          instruction: z
            .string()
            .min(1)
            .max(20_000)
            .describe("What each run does, written as a complete task."),
          schedule: z
            .enum(["daily", "weekdays", "weekly", "hourly", "interval", "manual"])
            .describe("manual runs only when the owner clicks Run now."),
          time: z
            .string()
            .regex(/^[0-9]{2}:[0-9]{2}$/)
            .optional()
            .describe("24-hour HH:MM."),
          day: z.enum(WEEK_DAYS).optional(),
          everyMinutes: z.number().int().min(5).max(10_080).optional(),
          coworkerId: z
            .string()
            .optional()
            .describe("Who runs it; you by default. Ids come from list_agents."),
          enabled: z.boolean().optional().describe("Defaults to true."),
        },
        forward("create_or_update_routine"),
      ),
      tool(
        "create_coworker",
        "Create a new coworker on the team with a name, role, description, and optional avatar shape/color.",
        {
          name: z.string().min(1).max(80),
          role: z.string().min(1).max(80),
          description: z.string().max(2_000).optional(),
          avatarShape: z.enum(AVATAR_SHAPES).optional(),
          avatarColor: z.enum(AVATAR_COLORS).optional(),
        },
        forward("create_coworker"),
      ),
      tool(
        "update_plan",
        "Show the owner your task list for work with three or more steps. Send the whole list each time; mark one step in_progress while you work on it and completed when done.",
        {
          explanation: z.string().max(300).optional(),
          steps: z
            .array(
              z.object({
                step: z.string().min(1).max(200),
                status: z.enum(["pending", "in_progress", "completed"]),
              }),
            )
            .min(1)
            .max(30),
        },
        forward("update_plan"),
      ),
      tool(
        "save_memory",
        SAVE_MEMORY_DESCRIPTION,
        {
          key: z.string().min(1).max(120),
          content: z.string().min(1).max(8_000),
          category: memoryKind.optional(),
          tags: z.array(z.string()).optional(),
        },
        forward("save_memory"),
      ),
      tool(
        "search_memory",
        SEARCH_MEMORY_DESCRIPTION,
        {
          query: z.string(),
          category: memoryKind.optional(),
          limit: z.number().int().min(1).max(50).optional(),
        },
        forward("search_memory"),
      ),
      tool(
        "list_memories",
        LIST_MEMORIES_DESCRIPTION,
        {
          category: memoryKind.optional(),
          limit: z.number().int().min(1).max(50).optional(),
          offset: z.number().int().min(0).optional(),
        },
        forward("list_memories"),
      ),
      tool(
        "search_past_chats",
        SEARCH_PAST_CHATS_DESCRIPTION,
        {
          query: z.string().min(2).max(200),
          scope: z.enum(["mine", "team"]).optional(),
          limit: z.number().int().min(1).max(20).optional(),
        },
        forward("search_past_chats"),
      ),
      tool(
        "list_knowledge_bases",
        LIST_KNOWLEDGE_BASES_DESCRIPTION,
        {},
        forward("list_knowledge_bases"),
      ),
      tool(
        "search_knowledge_base",
        SEARCH_KNOWLEDGE_BASE_DESCRIPTION,
        {
          query: z.string().min(2).max(300),
          knowledgeBaseId: z.string().optional(),
          limit: z.number().int().min(1).max(20).optional(),
        },
        forward("search_knowledge_base"),
      ),
      tool(
        "read_document_section",
        READ_DOCUMENT_SECTION_DESCRIPTION,
        {
          knowledgeBaseId: z.string().min(1),
          documentId: z.string().min(1),
          page: z.number().int().min(1).optional(),
          chunkIndex: z.number().int().min(0).optional(),
        },
        forward("read_document_section"),
      ),
      tool(
        "desk",
        DESK_TOOL_DESCRIPTION,
        {
          action: z.string().min(1).max(60),
          input: z.string().optional().describe(DESK_INPUT_HELP),
        },
        forward("desk"),
      ),
      tool("list_skills", LIST_SKILLS_DESCRIPTION, {}, forward("list_skills")),
      tool(
        "read_skill",
        READ_SKILL_DESCRIPTION,
        {
          id: z.string().min(1).max(90),
          type: z.enum(["learned", "custom"]).optional(),
        },
        forward("read_skill"),
      ),
      tool(
        "save_skill",
        SAVE_SKILL_DESCRIPTION,
        {
          name: z.string().min(2).max(120),
          whenToUse: z.string().min(2).max(300),
          steps: z.string().min(2).max(20_000),
          changeNote: z.string().max(300).optional(),
        },
        forward("save_skill"),
      ),
    ],
  });
}

/** Sahkarmi's two built-in in-process MCP servers, keyed by server name. */
export function sahkarmiCoreServers(bridge: ToolBridge) {
  return {
    [BROWSER]: browserServer(bridge),
    [TEAM]: teamServer(bridge),
  };
}
