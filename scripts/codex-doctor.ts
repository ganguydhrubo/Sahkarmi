import { CodexAppServerClient } from "../src/backend/app-server-client";
import { resolveCodexCli } from "../src/backend/cli";
import { type AccountReadResult, getArray, getString, isRecord } from "../src/backend/protocol";

const COMPUTER_USE_ID = "computer-use@openai-bundled";
const COMPUTER_USE_NAME = "computer-use";

interface DoctorReport {
  ok: boolean;
  executable: string;
  cliVersion: string;
  appServer: "ready";
  auth: { type: string; planType: string | null } | null;
  computerUse: "installed" | "missing";
}

function hasComputerUse(listing: unknown): boolean {
  for (const marketplace of getArray(listing, "marketplaces")) {
    for (const plugin of getArray(marketplace, "plugins")) {
      if (!isRecord(plugin)) continue;
      const matches =
        getString(plugin, "id") === COMPUTER_USE_ID ||
        getString(plugin, "name") === COMPUTER_USE_NAME;
      if (matches && plugin.installed === true && plugin.enabled === true) return true;
    }
  }
  return false;
}

async function diagnose(): Promise<DoctorReport> {
  const cli = await resolveCodexCli();
  const client = new CodexAppServerClient(cli.executable, 10_000);
  try {
    client.start();
    await client.request("initialize", {
      clientInfo: { name: "sahkarmi_doctor", title: "Sahkarmi Doctor", version: "0.1.0" },
      capabilities: { experimentalApi: true },
    });
    client.notify("initialized");

    const accountResult = await client.request<AccountReadResult>("account/read", {
      refreshToken: false,
    });
    const pluginResult = await client.request<unknown>("plugin/list", { cwds: [] });

    const account = accountResult.account;
    const isChatGpt = account?.type === "chatgpt";
    return {
      ok: isChatGpt,
      executable: cli.executable,
      cliVersion: cli.version,
      appServer: "ready",
      auth: account
        ? { type: account.type, planType: isChatGpt ? (account.planType ?? null) : null }
        : null,
      computerUse: hasComputerUse(pluginResult) ? "installed" : "missing",
    };
  } finally {
    await client.stop();
  }
}

const strict = process.argv.slice(2).includes("--strict");

try {
  const report = await diagnose();
  console.log(JSON.stringify(report, null, 2));
  if (strict && !report.ok) process.exitCode = 1;
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(JSON.stringify({ ok: false, error: message }, null, 2));
  process.exitCode = 1;
}
