import {
  APPROVAL_DETAILS_HELP,
  APPROVAL_TITLE_HELP,
  APPROVAL_TOOL_DESCRIPTION,
} from "../approval-wording";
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

/**
 * The model-facing `sahkarmi` namespace. Its schema (everything except descriptions) is hashed
 * into the Codex tool shape, so names, types, limits, enum order and required lists are frozen:
 * changing any of them restarts every stored Codex chat. Wording may change freely.
 */

const APPROVAL_KINDS = ["payment", "message", "submission", "data", "other"] as const;
const MEMORY_KINDS = ["architecture", "preference", "decision", "fact"] as const;
export const WEEK_DAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

const closedObject = <P extends Record<string, unknown>, R extends readonly string[] | undefined>(
  properties: P,
  required?: R,
) =>
  ({
    type: "object",
    properties,
    ...(required ? { required } : {}),
    additionalProperties: false,
  }) as const;

const tool = <S>(name: string, description: string, inputSchema: S) =>
  ({ type: "function", name, description, inputSchema }) as const;

export const ROUTINE_TOOL_DESCRIPTION =
  "Create or change a routine that runs on a schedule. Use it whenever the owner agrees to a recurring task: writing a file schedules nothing. The same name for the same coworker updates that routine. Times are the owner's local time.";

export const DESK_TOOL_DESCRIPTION =
  'More that Sahkarmi can do for you, each under an action name: for example the owner\'s mailbox when it is open to you. Call it with action "help" to see what is switched on for you now.';
export const DESK_INPUT_HELP = "The action's fields as JSON text.";

export const SAHKARMI_DYNAMIC_TOOLS = {
  type: "namespace",
  name: "sahkarmi",
  description:
    "Work with your team inside Sahkarmi: message coworkers, ask the owner to approve an action, or ask the owner to take over the browser.",
  tools: [
    tool(
      "list_agents",
      "List the coworkers that can receive your local messages, with who is busy.",
      closedObject({}),
    ),
    tool(
      "list_devices",
      LIST_DEVICES_DESCRIPTION,
      closedObject({
        includeAll: { type: "boolean", description: LIST_DEVICES_ALL_HELP },
      }),
    ),
    tool(
      "send_message",
      "Queue an asynchronous message, optionally with local files, for one or more coworkers. When you answer a message, pass its id as replyToMessageId.",
      closedObject(
        {
          recipientBotIds: {
            type: "array",
            items: { type: "string" },
            minItems: 1,
            maxItems: 32,
          },
          text: { type: "string", minLength: 1, maxLength: 100000 },
          paths: { type: "array", items: { type: "string" }, maxItems: 10 },
          replyToMessageId: { type: ["string", "null"] },
        },
        ["recipientBotIds", "text"] as const,
      ),
    ),
    tool(
      "request_approval",
      APPROVAL_TOOL_DESCRIPTION,
      closedObject(
        {
          title: {
            type: "string",
            minLength: 1,
            maxLength: 200,
            description: APPROVAL_TITLE_HELP,
          },
          details: { type: "string", maxLength: 8000, description: APPROVAL_DETAILS_HELP },
          category: { type: "string", enum: APPROVAL_KINDS },
          amount: { type: ["string", "null"], maxLength: 60 },
        },
        ["title", "details", "category"] as const,
      ),
    ),
    tool(
      "list_approvals",
      "List the requests from coworkers that you have authority to decide.",
      closedObject({}),
    ),
    tool(
      "decide_approval",
      "Approve or reject a coworker's request. Only for kinds of request you hold authority for, and never for a request of your own.",
      closedObject(
        {
          approvalId: { type: "string", minLength: 1 },
          decision: { type: "string", enum: ["approved", "rejected"] },
          note: { type: "string", maxLength: 2000 },
        },
        ["approvalId", "decision"] as const,
      ),
    ),
    tool(
      "delegate_approval_authority",
      "CEO only: pass part of the authority the owner gave you to one employee. An empty list of categories takes it back.",
      closedObject(
        {
          botId: { type: "string", minLength: 1 },
          categories: { type: "array", items: { type: "string", enum: APPROVAL_KINDS } },
          hours: { type: "number", exclusiveMinimum: 0 },
        },
        ["botId", "categories"] as const,
      ),
    ),
    tool(
      "request_browser_takeover",
      TAKEOVER_DESCRIPTION,
      closedObject(
        {
          reason: { type: "string", minLength: 1, maxLength: 4000 },
          kind: { type: "string", enum: HELP_KINDS },
          waitFor: closedObject(
            {
              gone: { type: "string" },
              appears: { type: "string" },
              address: { type: "string" },
            },
            [] as const,
          ),
        },
        ["reason", "kind"] as const,
      ),
    ),
    tool(
      "request_secure_input",
      "Ask the owner to type a password, OTP, PIN or login ID (kind username: a user name, email or phone you do not know) into one page field through a secure card in their chat or on their phone. Take a snapshot first and pass its tabId, revision and the field's ref. You never see the value. It returns at once; you get a message when the field is filled.",
      closedObject(
        {
          tabId: { type: "string", minLength: 1 },
          revision: { type: "integer" },
          ref: { type: "string", minLength: 1 },
          kind: { type: "string", enum: ["password", "otp", "pin", "username", "other"] },
          label: { type: "string", maxLength: 80 },
          submit: { type: "boolean", description: "Press Enter after the field is filled." },
        },
        ["tabId", "revision", "ref", "kind"] as const,
      ),
    ),
    tool(
      "create_coworker",
      "Create a coworker with a name, role, description and an optional avatar shape and colour. Use it when the owner asks you to create, recruit or assemble workers.",
      closedObject(
        {
          name: {
            type: "string",
            minLength: 1,
            maxLength: 80,
            description: "Display name, for example Priya or Accounts Helper.",
          },
          role: {
            type: "string",
            minLength: 1,
            maxLength: 80,
            description: "Role, for example GST Assistant or Sales Follow-up.",
          },
          description: {
            type: "string",
            maxLength: 2000,
            description: "What this coworker is responsible for.",
          },
          avatarShape: {
            type: "string",
            enum: ["blob", "pebble", "squircle", "tablet", "wedge", "hex", "cloud", "teardrop"],
          },
          avatarColor: {
            type: "string",
            enum: [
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
            ],
          },
        },
        ["name", "role"] as const,
      ),
    ),
    tool(
      "create_or_update_routine",
      ROUTINE_TOOL_DESCRIPTION,
      closedObject(
        {
          name: { type: "string", minLength: 1, maxLength: 80 },
          instruction: {
            type: "string",
            minLength: 1,
            maxLength: 20000,
            description: "What each run does, written as a complete task.",
          },
          schedule: {
            type: "string",
            enum: ["daily", "weekdays", "weekly", "hourly", "interval", "manual"],
            description: "manual runs only when the owner clicks Run now.",
          },
          time: {
            type: "string",
            pattern: "^[0-9]{2}:[0-9]{2}$",
            description: "24-hour HH:MM.",
          },
          day: { type: "string", enum: WEEK_DAYS },
          everyMinutes: { type: "integer", minimum: 5, maximum: 10080 },
          coworkerId: {
            type: "string",
            description: "Who runs it; you by default. Ids come from list_agents.",
          },
          enabled: { type: "boolean", description: "Defaults to true." },
        },
        ["name", "instruction", "schedule"] as const,
      ),
    ),
    tool(
      "update_plan",
      "Show the owner your task list for work of three or more steps. Send the whole list every time, with exactly one step in_progress.",
      closedObject(
        {
          explanation: { type: "string", maxLength: 300 },
          steps: {
            type: "array",
            minItems: 1,
            maxItems: 30,
            items: closedObject(
              {
                step: { type: "string", minLength: 1, maxLength: 200 },
                status: { type: "string", enum: ["pending", "in_progress", "completed"] },
              },
              ["step", "status"] as const,
            ),
          },
        },
        ["steps"] as const,
      ),
    ),
    tool(
      "save_memory",
      SAVE_MEMORY_DESCRIPTION,
      closedObject(
        {
          key: { type: "string", minLength: 1, maxLength: 120 },
          content: { type: "string", minLength: 1, maxLength: 8000 },
          category: { type: "string", enum: MEMORY_KINDS },
          tags: { type: "array", items: { type: "string" } },
        },
        ["key", "content"] as const,
      ),
    ),
    tool(
      "search_memory",
      SEARCH_MEMORY_DESCRIPTION,
      closedObject(
        {
          query: { type: "string" },
          category: { type: "string", enum: MEMORY_KINDS },
          limit: { type: "integer", minimum: 1, maximum: 50 },
        },
        ["query"] as const,
      ),
    ),
    tool(
      "list_memories",
      LIST_MEMORIES_DESCRIPTION,
      closedObject({
        category: { type: "string", enum: MEMORY_KINDS },
        limit: { type: "integer", minimum: 1, maximum: 50 },
        offset: { type: "integer", minimum: 0 },
      }),
    ),
    tool(
      "search_past_chats",
      SEARCH_PAST_CHATS_DESCRIPTION,
      closedObject(
        {
          query: { type: "string", minLength: 2, maxLength: 200 },
          scope: {
            type: "string",
            enum: ["mine", "team"],
            description: "mine (the default) or the whole team's chats.",
          },
          limit: { type: "integer", minimum: 1, maximum: 20 },
        },
        ["query"] as const,
      ),
    ),
    tool("list_skills", LIST_SKILLS_DESCRIPTION, closedObject({})),
    tool(
      "read_skill",
      READ_SKILL_DESCRIPTION,
      closedObject(
        {
          id: { type: "string", minLength: 1, maxLength: 90 },
          type: { type: "string", enum: ["learned", "custom"] },
        },
        ["id"] as const,
      ),
    ),
    tool(
      "save_skill",
      SAVE_SKILL_DESCRIPTION,
      closedObject(
        {
          name: { type: "string", minLength: 2, maxLength: 120 },
          whenToUse: { type: "string", minLength: 2, maxLength: 300 },
          steps: { type: "string", minLength: 2, maxLength: 20000 },
          changeNote: { type: "string", maxLength: 300 },
        },
        ["name", "whenToUse", "steps"] as const,
      ),
    ),
    tool("list_knowledge_bases", LIST_KNOWLEDGE_BASES_DESCRIPTION, closedObject({})),
    tool(
      "search_knowledge_base",
      SEARCH_KNOWLEDGE_BASE_DESCRIPTION,
      closedObject(
        {
          query: { type: "string", minLength: 2, maxLength: 300 },
          knowledgeBaseId: {
            type: "string",
            description: "Search only this base; by default every base you may read.",
          },
          limit: { type: "integer", minimum: 1, maximum: 20 },
        },
        ["query"] as const,
      ),
    ),
    tool(
      "read_document_section",
      READ_DOCUMENT_SECTION_DESCRIPTION,
      closedObject(
        {
          knowledgeBaseId: { type: "string", minLength: 1 },
          documentId: { type: "string", minLength: 1 },
          page: {
            type: "integer",
            minimum: 1,
            description: "Read this whole PDF page.",
          },
          chunkIndex: {
            type: "integer",
            minimum: 0,
            description: "Read the passages around this excerpt.",
          },
        },
        ["knowledgeBaseId", "documentId"] as const,
      ),
    ),
    tool(
      "desk",
      DESK_TOOL_DESCRIPTION,
      closedObject(
        {
          action: { type: "string", minLength: 1, maxLength: 60 },
          input: { type: "string", description: DESK_INPUT_HELP },
        },
        ["action"] as const,
      ),
    ),
  ],
} as const;
