// electron-builder afterPack hook (A7b). Electron's folder carries LICENSES.chromium.html beside
// the program, and the package also ships it under resources/licenses, where the package checks
// look for it. The licence must ship, once: the copy beside the program (about 20 MB) is removed
// only when the one under resources/licenses is there.
const { existsSync, readdirSync, rmSync } = require("node:fs");
const { join } = require("node:path");

function dropSecondChromiumLicence(appOutDir) {
  const kept = join(appOutDir, "resources", "licenses", "LICENSES.chromium.html");
  const second = join(appOutDir, "LICENSES.chromium.html");
  if (!existsSync(kept) || !existsSync(second)) return false;
  rmSync(second);
  return true;
}

/**
 * A7b stage 2, OFF unless SAHKARMI_CLAUDE_ON_DEMAND=1 is set for the build: Claude's own program
 * (about 280 MB) is left out and fetched when a person connects Claude (claude-download.ts).
 * Never for the Microsoft Store: its rule on fetching programs is not checked.
 */
function dropClaudeProgram(resourcesDir, targets, env = process.env) {
  if (env.SAHKARMI_CLAUDE_ON_DEMAND !== "1") return [];
  if (targets.some((name) => /^(appx|mas)/i.test(name))) {
    throw new Error("SAHKARMI_CLAUDE_ON_DEMAND is not for a Store package.");
  }
  const scope = join(resourcesDir, "app.asar.unpacked", "node_modules", "@anthropic-ai");
  if (!existsSync(scope)) return [];
  const programs = readdirSync(scope).filter((name) => name.startsWith("claude-agent-sdk-"));
  for (const name of programs) rmSync(join(scope, name), { recursive: true });
  return programs;
}

module.exports = async function afterPack(context) {
  dropSecondChromiumLicence(context.appOutDir);
  const resources =
    context.electronPlatformName === "darwin"
      ? join(
          context.appOutDir,
          `${context.packager.appInfo.productFilename}.app`,
          "Contents",
          "Resources",
        )
      : join(context.appOutDir, "resources");
  dropClaudeProgram(
    resources,
    (context.targets ?? []).map((target) => target.name),
  );
};
module.exports.dropClaudeProgram = dropClaudeProgram;
module.exports.dropSecondChromiumLicence = dropSecondChromiumLicence;
