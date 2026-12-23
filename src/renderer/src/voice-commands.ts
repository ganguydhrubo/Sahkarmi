import { type AppCommandDeps, appCommandDeps, backStack, LOCKED_FEATURES } from "./app-commands";
import { type Command, openPalette, registerCommands } from "./commands";
import { features } from "./features";

/** The owner's workflows; the app's window does not keep them, so they are read before a search. */
let workflows: { id: string; name: string }[] = [];
export async function readSpokenLists(): Promise<void> {
  const state = await window.sahkarmi?.workflows?.list?.().catch(() => null);
  if (state) workflows = state.workflows.map(({ id, name }) => ({ id, name }));
}

/**
 * Commands that need words or are mostly spoken (Hands-on Live, Part C): back, workspaces,
 * routines, feature switches, a job for a coworker. Each calls the same handler its button calls.
 */
function voiceOnly(deps: AppCommandDeps): Command[] {
  const list: Command[] = [
    {
      id: "app:find",
      labelKey: "cmdFindText",
      breadcrumbKey: "cmdGroupApp",
      aliases: ["search", "find", "look for", "message", "file"],
      args: [{ name: "text", description: "What to look for in the app." }],
      run: () => openPalette(),
      runWith: (args) => openPalette({ query: args.text?.trim() }),
    },
    {
      id: "nav:back",
      labelKey: "cmdGoBack",
      breadcrumbKey: "cmdGroupGoTo",
      aliases: ["back", "previous"],
      run: () => {
        const previous = backStack.pop();
        if (previous) deps.setView(previous);
      },
    },
  ];
  if (deps.createWorkspace) {
    const create = deps.createWorkspace;
    list.push({
      id: "ws:new",
      labelKey: "cmdNewWorkspace",
      breadcrumbKey: "cmdGroupApp",
      aliases: ["workspace", "new workspace", "business"],
      args: [{ name: "name", description: "The new workspace's name." }],
      run: () => undefined,
      runWith: (args) => (args.name?.trim() ? create(args.name.trim()) : undefined),
    });
  }
  if (deps.renameWorkspace && deps.activeWorkspaceId) {
    const rename = deps.renameWorkspace;
    const active = deps.activeWorkspaceId;
    list.push({
      id: "ws:rename",
      labelKey: "cmdRenameWorkspace",
      breadcrumbKey: "cmdGroupApp",
      aliases: ["rename workspace"],
      args: [{ name: "name", description: "The workspace's new name." }],
      run: () => undefined,
      runWith: (args) => (args.name?.trim() ? rename(active(), args.name.trim()) : undefined),
    });
  }
  if (deps.workspaces && deps.selectWorkspace && deps.activeWorkspaceId) {
    const select = deps.selectWorkspace;
    const before = deps.activeWorkspaceId();
    for (const workspace of deps.workspaces()) {
      list.push({
        id: `ws:switch:${workspace.id}`,
        labelKey: "cmdSwitchWorkspace",
        labelValues: { name: workspace.name },
        breadcrumbKey: "cmdGroupApp",
        aliases: ["workspace", "switch", workspace.name],
        run: () => select(workspace.id),
        undo: () => select(before),
      });
    }
  }
  if (deps.routines && deps.runRoutine) {
    const runRoutine = deps.runRoutine;
    for (const routine of deps.routines()) {
      list.push({
        id: `routine:run:${routine.id}`,
        labelKey: "cmdRunRoutine",
        labelValues: { name: routine.name },
        breadcrumbKey: "cmdGroupApp",
        aliases: ["run now", "routine", routine.name],
        run: () => runRoutine(routine.id),
      });
    }
  }
  if (deps.schedules && deps.runSchedule) {
    const runSchedule = deps.runSchedule;
    for (const schedule of deps.schedules()) {
      list.push({
        id: `schedule:run:${schedule.id}`,
        labelKey: "cmdRunRoutine",
        labelValues: { name: schedule.name },
        breadcrumbKey: "cmdGroupApp",
        aliases: ["run now", "schedule", schedule.name],
        run: () => runSchedule(schedule.id),
      });
    }
  }
  for (const workflow of workflows) {
    list.push({
      id: `workflow:run:${workflow.id}`,
      labelKey: "cmdRunRoutine",
      labelValues: { name: workflow.name },
      breadcrumbKey: "cmdGroupApp",
      aliases: ["run now", "workflow", workflow.name],
      run: () => window.sahkarmi.workflows.run(workflow.id),
    });
  }
  for (const bot of deps.bots()) {
    list.push({
      id: `bot:${bot.id}`,
      labelKey: "cmdOpenCoworker",
      labelValues: { name: bot.name },
      breadcrumbKey: "cmdGroupCoworker",
      aliases: ["open", "chat", bot.name, bot.role ?? ""].filter(Boolean),
      run: () => deps.selectBot(bot.id),
    });
    const stop = deps.stopBot;
    if (stop && deps.isWorking?.(bot.id)) {
      list.push({
        id: `bot:stop:${bot.id}`,
        labelKey: "cmdStopCoworker",
        labelValues: { name: bot.name },
        breadcrumbKey: "cmdGroupCoworker",
        aliases: ["stop", "cancel", "task", bot.name],
        run: () => stop(bot.id),
      });
    }
  }
  if (deps.setFeature) {
    const setFeature = deps.setFeature;
    for (const feature of features()) {
      if (LOCKED_FEATURES.has(feature.id) || !feature.canDisable) continue;
      if (feature.origin !== "built-in") continue;
      const next = !feature.enabled;
      list.push({
        id: `feature:${next ? "on" : "off"}:${feature.id}`,
        labelKey: next ? "cmdFeatureOn" : "cmdFeatureOff",
        labelValues: { name: feature.name },
        breadcrumbKey: "cmdGroupApp",
        aliases: ["feature", "turn on", "turn off", feature.id, feature.name],
        run: () => setFeature(feature.id, next),
        undo: () => setFeature(feature.id, !next),
      });
    }
  }
  if (deps.deleteBot) {
    const remove = deps.deleteBot;
    for (const bot of deps.bots()) {
      // Never run directly: a command above level 1 waits for the owner's own OK.
      list.push({
        id: `bot:delete:${bot.id}`,
        labelKey: "cmdDeleteCoworker",
        labelValues: { name: bot.name },
        breadcrumbKey: "cmdGroupCoworker",
        aliases: ["delete", "remove", bot.name],
        run: () => remove(bot.id),
      });
    }
  }
  if (deps.sendToBot) {
    const send = deps.sendToBot;
    for (const bot of deps.bots()) {
      list.push({
        id: `bot:job:${bot.id}`,
        labelKey: "cmdGiveJob",
        labelValues: { name: bot.name },
        breadcrumbKey: "cmdGroupCoworker",
        aliases: ["ask", "tell", "job", "task", bot.name],
        args: [{ name: "text", description: "What to ask the coworker, in the owner's words." }],
        run: () => deps.selectBot(bot.id),
        runWith: (args) => {
          deps.selectBot(bot.id);
          return args.text?.trim() ? send(bot.id, args.text.trim()) : undefined;
        },
      });
    }
  }
  return list;
}

/** Loaded with Live or the Ctrl+K search (never at start-up): registers these commands once. */
registerCommands("voice", () => {
  const deps = appCommandDeps();
  return deps ? voiceOnly(deps) : [];
});
