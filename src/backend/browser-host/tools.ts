import type { BrowserControlAction } from "../../shared/ipc";
import {
  ACT_DESCRIPTION,
  OPEN_DESCRIPTION,
  SCREENSHOT_DESCRIPTION,
  SNAPSHOT_DESCRIPTION,
} from "../browser-act";
import { isRecord } from "../protocol";
import { MEETING_NOTES_DESCRIPTION } from "./meeting-notes";
import { WAIT_DESCRIPTION } from "./page-wait";
import type { BrowserAction } from "./types";

export const SAHKARMI_BROWSER_NAMESPACE = "sahkarmi_browser";

const ACTION_TYPES = [
  "click",
  "type",
  "key",
  "paste",
  "scroll",
  "upload",
  "back",
  "forward",
  "reload",
] as const satisfies ReadonlyArray<BrowserAction["type"]>;

interface ObjectSchema {
  type: "object";
  properties: Record<string, unknown>;
  required?: string[];
  additionalProperties: false;
}

interface FunctionToolEntry {
  type: "function";
  name: string;
  description: string;
  inputSchema: ObjectSchema;
}

function objectSchema(properties: Record<string, unknown>, required?: string[]): ObjectSchema {
  return required
    ? { type: "object", properties, required, additionalProperties: false }
    : { type: "object", properties, additionalProperties: false };
}

function tool(name: string, description: string, inputSchema: ObjectSchema): FunctionToolEntry {
  return { type: "function", name, description, inputSchema };
}

const STRING = { type: "string" } as const;

/** The browser tools as the coworker's runtime sees them: one namespace of tools. */
export const BROWSER_DYNAMIC_TOOLS: ReadonlyArray<{
  type: "namespace";
  name: string;
  description: string;
  tools: FunctionToolEntry[];
}> = [
  {
    type: "namespace",
    name: SAHKARMI_BROWSER_NAMESPACE,
    description:
      "Operate Sahkarmi's private, persistent local browser. For a call, open the person's chat " +
      "in WhatsApp Web (or a Google Meet link) and press its call button: the owner is asked once " +
      "for the microphone and camera, and talks on the call themself.",
    tools: [
      tool(
        "open",
        OPEN_DESCRIPTION,
        objectSchema({ url: STRING, show: { type: "boolean" } }, ["url"]),
      ),
      tool("list_tabs", "List the browser tabs.", objectSchema({})),
      tool(
        "snapshot",
        SNAPSHOT_DESCRIPTION,
        objectSchema({ tabId: STRING, offset: { type: "integer", minimum: 0 } }, ["tabId"]),
      ),
      tool(
        "act",
        ACT_DESCRIPTION,
        objectSchema(
          {
            tabId: STRING,
            revision: { type: "integer" },
            snapshot: { type: "boolean" },
            action: objectSchema(
              {
                type: { type: "string", enum: [...ACTION_TYPES] },
                ref: STRING,
                paths: { type: "array", items: STRING },
                text: STRING,
                submit: { type: "boolean" },
                key: STRING,
                deltaY: { type: "number" },
              },
              ["type"],
            ),
          },
          ["tabId", "revision", "action"],
        ),
      ),
      tool(
        "screenshot",
        SCREENSHOT_DESCRIPTION,
        objectSchema({ tabId: STRING, ref: STRING }, ["tabId"]),
      ),
      tool(
        "wait",
        WAIT_DESCRIPTION,
        objectSchema(
          {
            tabId: STRING,
            text: STRING,
            gone: STRING,
            element: STRING,
            download: { type: "boolean" },
            minutes: { type: "number" },
            ownerLimit: { type: "boolean" },
          },
          ["tabId"],
        ),
      ),
      tool("close_tab", "Close a browser tab.", objectSchema({ tabId: STRING }, ["tabId"])),
      tool(
        "meeting_notes",
        MEETING_NOTES_DESCRIPTION,
        objectSchema(
          { tabId: STRING, action: { type: "string", enum: ["start", "read", "stop"] } },
          ["tabId", "action"],
        ),
      ),
    ],
  },
];

/** One control session per coworker turn. */
export function controlSessionId(threadId: string, turnId: string): string {
  return `${threadId}:${turnId}`;
}

const TOOL_LABELS: Record<string, BrowserControlAction> = {
  open: "open",
  list_tabs: "list-tabs",
  snapshot: "snapshot",
  screenshot: "screenshot",
  close_tab: "close-tab",
  wait: "wait",
  meeting_notes: "meeting-notes",
};

/** What the tabs and the chat show a coworker doing with this call. */
export function browserControlAction(
  tool: string,
  args: Record<string, unknown>,
): BrowserControlAction {
  if (tool === "act") {
    const type = isRecord(args.action) ? args.action.type : undefined;
    return (ACTION_TYPES as readonly unknown[]).includes(type)
      ? (type as BrowserControlAction)
      : "snapshot";
  }
  return TOOL_LABELS[tool] ?? "snapshot";
}

/** A non-blank string argument, returned as it was given. */
export function requiredString(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (typeof value !== "string" || !value.trim()) throw new Error(`${key} is required.`);
  return value;
}

export function requiredNumber(args: Record<string, unknown>, key: string): number {
  const value = args[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${key} must be a number.`);
  }
  return value;
}

function uploadAction(args: Record<string, unknown>): BrowserAction {
  const given = Array.isArray(args.paths)
    ? args.paths
    : typeof args.path === "string"
      ? [args.path]
      : [];
  const paths = given.filter(
    (path): path is string => typeof path === "string" && path.trim().length > 0,
  );
  if (paths.length === 0) throw new Error("paths is required: full paths of the files to upload.");
  return { type: "upload", ref: requiredString(args, "ref"), paths };
}

/** The action a coworker asked for, checked field by field. */
export function parseAction(value: unknown): BrowserAction {
  if (!isRecord(value) || typeof value.type !== "string") {
    throw new Error("Invalid browser action.");
  }
  switch (value.type) {
    case "click":
      if (Array.isArray(value.paths) && value.paths.length > 0) return uploadAction(value);
      return { type: "click", ref: requiredString(value, "ref") };
    case "type": {
      const ref = typeof value.ref === "string" && value.ref.trim() ? value.ref : undefined;
      return {
        type: "type",
        ...(ref === undefined ? {} : { ref }),
        text: requiredString(value, "text"),
        submit: value.submit === true,
      };
    }
    case "key":
      return { type: "key", key: requiredString(value, "key") };
    case "paste":
      return typeof value.text === "string" && value.text.length > 0
        ? { type: "paste", text: value.text }
        : { type: "paste" };
    case "scroll":
      return { type: "scroll", deltaY: requiredNumber(value, "deltaY") };
    case "upload":
      return uploadAction(value);
    case "back":
    case "forward":
    case "reload":
      return { type: value.type };
    default:
      throw new Error(`Unknown browser action: ${value.type}`);
  }
}
