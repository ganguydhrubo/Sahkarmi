import { render, screen, waitFor, within } from "@solidjs/testing-library";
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
    await waitFor(() =>
      expect(screen.getByText("Running Meta's installer for Muse Code…")).toBeTruthy(),
    );
    // In the Muse card itself (one left edge), with the app's own moving bar; the manual road
    // and the install button wait until the installer is done.
    expect(container.querySelector(".muse-missing .muse-bar")).not.toBeNull();
    expect(container.querySelector(".muse-by-hand")).toBeNull();
    expect(screen.queryByRole("button", { name: "Install and connect" })).toBeNull();
  });

  it("says why an install failed, but not the 'not installed' line the card already says", async () => {
    install(
      museSetup({ phase: "failed", message: "Meta's installer did not finish in five minutes." }),
    );
    const first = render(() => <ProviderConnect agentStatus={STATUS} />);
    await waitFor(() =>
      expect(screen.getByText("Meta's installer did not finish in five minutes.")).toBeTruthy(),
    );
    // The reason sits at the top of the card; the button says Try again; one Check again only.
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    const museRow = first.container
      .querySelector(".muse-missing")
      ?.closest(".provider-row") as HTMLElement;
    expect(within(museRow).getAllByRole("button", { name: "Check again" })).toHaveLength(1);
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
    const primaries = [...row.querySelectorAll(".button-primary")].map((b) =>
      b.textContent?.trim(),
    );
    expect(primaries).toEqual(["Install and connect"]);
  });
});

describe("an AI whose sign-in ended (A6 f)", () => {
  it("says so once in plain words and offers one Sign in again button", async () => {
    const status = {
      ...STATUS,
      providers: [
        {
          id: "codex",
          state: "sign-in-required",
          version: "1.0.0",
          message: "Your sign-in has ended. Press Sign in again.",
          reason: "sign-in-ended",
        },
      ],
    } as unknown as AgentStatus;
    install({ ...museSetup({}), provider: "codex" });
    render(() => <ProviderConnect agentStatus={status} />);
    await waitFor(() =>
      expect(
        screen.getAllByText("Your sign-in has ended. Sign in again to continue."),
      ).toHaveLength(1),
    );
    expect(screen.getAllByRole("button", { name: "Sign in again" })).toHaveLength(1);
  });
});

it("says when the AIs were looked at last (A14 row 15)", async () => {
  install(museSetup({}));
  const at = new Date(2026, 0, 5, 14, 30).toISOString();
  render(() => <ProviderConnect agentStatus={{ ...STATUS, providersCheckedAt: at }} />);
  expect(await screen.findByText(/^Checked .*30/)).toBeInTheDocument();
});
