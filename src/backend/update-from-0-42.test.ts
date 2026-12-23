import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { gunzipSync } from "node:zlib";
import { afterEach, expect, it } from "vitest";
import { AgentMemoryStore } from "./agent-memory-store";
import { ApprovalStore } from "./approval-store";
import { BotStore } from "./bot-store";
import old from "./fixtures/data-0.42.json";
import { MailboxStore } from "./mailbox-store";
import { OwnAiStore } from "./own-ai";
import { ProofStore } from "./proof-store";
import { RoutineStore } from "./routine-store";
import { ScheduleStore } from "./schedule-store";
import { WorkflowGraphStore } from "./workflow-graph-store";

/**
 * F13 point 4: the fixture was written by the 0.42.0 code itself, with made-up work in it. An
 * update must open every file of it and lose nothing.
 */
const home = mkdtempSync(join(tmpdir(), "sahkarmi-042-"));
afterEach(() => rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

it("opens everything 0.42 saved, and loses nothing", async () => {
  const data = join(home, "data");
  for (const [name, content] of Object.entries(old)) {
    const path = join(data, name);
    mkdirSync(dirname(path), { recursive: true });
    if (typeof content === "string") {
      writeFileSync(path, gunzipSync(Buffer.from(content.slice(3), "base64")));
    } else {
      writeFileSync(
        path,
        JSON.stringify(content).replaceAll("{{HOME}}", JSON.stringify(home).slice(1, -1)),
      );
    }
  }

  const bots = new BotStore(data, home);
  await bots.initialize();
  const saved = old["bots.json"].bots;
  expect(bots.list().map((bot) => [bot.id, bot.name, bot.description, bot.model])).toEqual(
    saved.map((bot) => [bot.id, bot.name, bot.description, bot.model]),
  );

  const mail = new MailboxStore(data, bots.sharedRoot);
  await mail.initialize();
  expect(mail.listQueue("writer").deliveries[0]).toMatchObject({
    text: "Write the spring letter",
    status: "queued",
  });
  // The job that ran while the app was closed is still known, so it can go on.
  expect(mail.unresolvedDeliveries().map(({ delivery }) => delivery.text)).toEqual([
    "Make the stock list",
  ]);

  const routines = new RoutineStore(data);
  await routines.initialize();
  expect(routines.state().routines[0]).toMatchObject({
    name: "Monday report",
    enabled: true,
    cadence: { kind: "weekly", day: 1, time: "09:00" },
    steps: [{ botId: "chief", instruction: "Add up last week" }],
  });

  const schedules = new ScheduleStore(data);
  await schedules.initialize();
  expect(schedules.list()[0]).toMatchObject({
    text: "Collect the news",
    enabled: true,
    cadence: { kind: "daily", time: "08:30" },
  });

  const graphs = new WorkflowGraphStore(data);
  await graphs.initialize();
  expect(graphs.workflows()[0]).toMatchObject({ name: "Letter check" });
  expect(graphs.workflows()[0]?.nodes).toHaveLength(2);

  const approvals = new ApprovalStore(data);
  await approvals.initialize();
  expect(approvals.list()[0]).toMatchObject({ title: "Send the letter?", status: "pending" });

  const own = new OwnAiStore(data, {
    available: true,
    seal: (value: string) => `x${value}`,
    open: (value: string) => value.slice(1),
  } as unknown as ConstructorParameters<typeof OwnAiStore>[1]);
  await own.initialize();
  const [server] = own.list();
  expect(server).toMatchObject({ name: "My server", models: ["small-1"] });
  expect(own.keyOf(server?.id ?? "")).toBe("made-up");

  const memory = new AgentMemoryStore(data);
  await memory.initialize();
  expect(await memory.kind()).toBe("sqlite");
  expect((await memory.list("my-business")).memories[0]?.content).toBe("The house colour is green");
  memory.close();

  // New in 0.43: starts empty beside the old files.
  const proofs = new ProofStore(join(data, "proofs.sqlite"));
  expect(proofs.summaries()).toEqual([]);
  proofs.close();
});
