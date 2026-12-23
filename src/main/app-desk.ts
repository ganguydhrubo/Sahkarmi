import type { DeskGroup } from "../backend/desk";
import type { LiveAppCall } from "../shared/ipc";

/** Commands offered for one search. */
const SHOWN = 12;

interface Found {
  id: string;
  title: string;
  risk: number;
  args: { name: string; description: string }[];
}

/**
 * B0: a spoken request that matches none of the app's commands goes to the coworker as words.
 * Its AI may then pick one action from the app's own list, and only one the list gave it. Open
 * only while an Open Dive session of the person runs with this coworker.
 */
export function appDesk(ports: {
  /** The Open Dive session that works through this coworker now, or null. */
  session: (botId: string) => string | null;
  call: (call: LiveAppCall) => Promise<unknown>;
  /** The coworker read a web page or another outside text in this task. */
  readOutside: (botId: string) => boolean;
}): DeskGroup {
  const known = new Map<string, Found>();
  /** What ran in the last task of each coworker: the same words must not act twice. */
  const ran = new Map<string, { turnId: string | null; done: Set<string> }>();
  const live = (botId: string) => {
    const session = ports.session(botId);
    if (!session) throw new Error("Open Dive is closed: the app's own screens stay as they are.");
    return session;
  };
  return {
    help: [
      'app.find {"query":"approvals"}: Sahkarmi\'s own screens and actions for what the owner said about Sahkarmi itself (not about other programs). Put the meaning in English.',
      'app.run {"id":"...","args":{}}: runs one that app.find gave, once. Nothing fits: ask the owner one short question, never guess.',
    ],
    open: (call) => ports.session(call.botId) !== null,
    about: () => true,
    actions: {
      "app.find": async ({ botId }, input) => {
        const session = live(botId);
        const query = typeof input.query === "string" ? input.query.trim().slice(0, 200) : "";
        if (!query) throw new Error('Say what to look for: {"query":"..."}.');
        const answer = await ports.call({ fn: "find", query });
        const found = (Array.isArray(answer) ? (answer as Found[]) : []).slice(0, SHOWN);
        for (const command of found) known.set(`${session}|${command.id}`, command);
        if (known.size > 500) known.clear();
        return found.length
          ? JSON.stringify(found.map(({ id, title, args }) => ({ id, title, args })))
          : "Nothing in the app fits. Ask the owner what they mean.";
      },
      "app.run": async ({ botId, turnId }, input) => {
        const session = live(botId);
        const id = typeof input.id === "string" ? input.id : "";
        const command = known.get(`${session}|${id}`);
        if (!command) throw new Error("Use an id that app.find gave you in this session.");
        if (command.risk > 0 && ports.readOutside(botId)) {
          throw new Error(
            "You read outside text in this task, so only the owner can do this now. Tell them where the button is.",
          );
        }
        const args =
          input.args && typeof input.args === "object" && !Array.isArray(input.args)
            ? Object.fromEntries(
                Object.entries(input.args).map(([key, value]) => [key, String(value)]),
              )
            : {};
        const before = ran.get(botId);
        const done = before?.turnId === turnId ? before.done : new Set<string>();
        ran.set(botId, { turnId, done });
        const same = JSON.stringify([id, args]);
        if (done.has(same)) return "Done already for this request. It is not run twice.";
        done.add(same);
        const outcome = (await ports.call({ fn: "run", id, args, sessionId: session })) as {
          done?: boolean;
          line?: string;
        } | null;
        if (!outcome) throw new Error("The app's window did not answer. Say so to the owner.");
        // Words were missing: the next try has them and is not a second run.
        if (!outcome.done) done.delete(same);
        return `${outcome.done ? "Done" : "Not done"}: ${outcome.line ?? ""}`;
      },
    },
  };
}
