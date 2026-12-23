import type { DeskGroup } from "../desk";
import type { OwnResource, Suggestion } from "./matcher";

/**
 * C0b point 11: the coworker finds in the middle of a task that an app, a web API or a tool would
 * do the job, and asks for it. The owner gets the same one-button chip as for any suggestion;
 * nothing is added or connected by the coworker, and a key is only ever typed in the key card.
 */
export interface AskDeskPorts {
  enabled: () => boolean;
  own: (botId: string) => Promise<OwnResource[]>;
  /** What the lists on this PC know by that name. */
  known: (botId: string, text: string) => Promise<Suggestion | null>;
  offer: (botId: string, found: Suggestion) => void;
}

const bare = (name: string) =>
  name
    .toLowerCase()
    .replace(/\b(api|mcp|app|tool|server)\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");

/** Only a plain https page, without a sign-in in it. */
export function docsLink(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 500) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function askDesk(ports: AskDeskPorts): DeskGroup {
  return {
    open: () => ports.enabled(),
    help: [
      'ask_for {"kind":"app|api|tool","name":"","link":"https://…"}: when an app, a public web API or a tool server would do this job and you do not have it, asks the owner to add it with one click. link is the documentation page (api) or address (tool) you found.',
    ],
    actions: {
      ask_for: async ({ botId }, input) => {
        const name = typeof input.name === "string" ? input.name.trim().slice(0, 60) : "";
        if (!bare(name)) throw new Error("name is missing.");
        const own = (await ports.own(botId)).find((item) => bare(item.name) === bare(name));
        if (own?.allowed) return `You can already use ${own.name}. Carry on with it.`;
        const link = docsLink(input.link);
        let found: Suggestion;
        if (own) {
          found = {
            kind: "allow",
            id: own.id,
            name: own.name,
            resource: own.resource,
            why: "named",
            needsKey: false,
          };
        } else {
          const kind = input.kind === "tool" ? "new-mcp" : "new-api";
          const listed = await ports.known(
            botId,
            `Use ${name}${input.kind === "api" ? " API" : input.kind === "tool" ? " MCP" : ""}`,
          );
          const match = listed && bare(listed.name) === bare(name) ? listed : null;
          if (!match && input.kind === "app") {
            throw new Error(
              `${name} is not in the list of apps. Look for its web API and ask for that with its documentation link, or work in the browser.`,
            );
          }
          found = match ?? { kind, id: bare(name), name, why: "named", needsKey: false };
        }
        ports.offer(botId, link && found.kind.startsWith("new-") ? { ...found, link } : found);
        return `The owner now sees one button for ${found.name}. Say in one line what it is for and end your turn; you get a message when it is ready.`;
      },
    },
  };
}
