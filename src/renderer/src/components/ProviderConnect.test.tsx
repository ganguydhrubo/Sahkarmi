import { render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentStatus, ProviderSetupState } from "../../../shared/ipc";
import { MUSE_NOT_INSTALLED } from "../../../shared/muse-install";
import { ProviderConnect } from "./ProviderConnect";

const STATUS = {
  phase: "ready",
  cliVersion: null,
  auth: null,
  providers: [{ id: "muse", state: "not-installed", version: null, message: null }],
  capabilities: { chat: "ready", browser: "ready", computerUse: "ready" },
  message: null,
  fullAccess: true,
} as unknown as AgentStatus;

function museSetup(overrides: Partial<ProviderSetupState>): ProviderSetupState {
  return {
    provider: "muse",
    phase: "idle",
    message: null,
    url: null,
    userCode: null,
    installable: true,
    progress: null,
    ...overrides,
  };
}

function install(setup: ProviderSetupState) {
  Object.defineProperty(window, "sahkarmi", {
    configurable: true,
    value: {
      getAppInfo: async () => ({ name: "Sahkarmi", version: "0.42.0", platform: "win32" }),
      openUrl: async () => undefined,
      agent: { probeProviders: async () => STATUS },
      aiAccounts: { list: async () => ({ providers: {} }) },
      providerSetup: {
        list: async () => [setup],
        onEvent: () => () => undefined,
        connect: async () => setup,
        check: async () => setup,
      },
    },
  });
}

afterEach(() => {
  Reflect.deleteProperty(window, "sahkarmi");
});

describe("Meta Muse row while Muse Code is missing (owner's point 3)", () => {
  it("shows Meta's installer running with a bar even before any percent is known", async () => {
    // <progress value={undefined}> throws in the browser; the whole state never reached the row.
    install(
      museSetup({
        phase: "installing",
        message: "Running Meta's installer for Muse Code…",
        installable: false,
      }),
    );
    const { container } = render(() => <ProviderConnect agentStatus={STATUS} />);
    await waitFor(() => expect(screen.getByText("Running Meta's installer for Muse Code…")).toBeTruthy());
    expect(container.querySelector(".provider-connect-progress progress")).not.toBeNull();
    // The manual road waits until the installer is done.
    expect(container.querySelector(".muse-missing")).toBeNull();
  });

  it("says why an install failed, but not the 'not installed' line the card already says", async () => {
    install(museSetup({ phase: "failed", message: "Meta's installer did not finish in five minutes." }));
    const first = render(() => <ProviderConnect agentStatus={STATUS} />);
    await waitFor(() =>
      expect(screen.getByText("Meta's installer did not finish in five minutes.")).toBeTruthy(),
    );
    first.unmount();

    install(museSetup({ phase: "failed", message: MUSE_NOT_INSTALLED }));
    const { container } = render(() => <ProviderConnect agentStatus={STATUS} />);
    await waitFor(() => expect(container.querySelector(".muse-missing")).not.toBeNull());
    expect(container.textContent).not.toContain(MUSE_NOT_INSTALLED);
  });

  it("has one main button: Install and connect; Meta's page and Check again are secondary", async () => {
    install(museSetup({}));
    const { container } = render(() => <ProviderConnect agentStatus={STATUS} />);
    await waitFor(() => expect(container.querySelector(".muse-missing")).not.toBeNull());
    const row = container.querySelector(".muse-missing")?.closest(".provider-row") as HTMLElement;
    const primaries = [...row.querySelectorAll(".button-primary")].map((b) => b.textContent?.trim());
    expect(primaries).toEqual(["Install and connect"]);
  });
});
