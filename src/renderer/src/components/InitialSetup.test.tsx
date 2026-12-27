import { fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  AgentProviderStatus,
  AgentStatus,
  AppSetupState,
  MacPermissionsState,
} from "../../../shared/ipc";
import { InitialSetup } from "./InitialSetup";

function status(providers?: AgentProviderStatus[], phase: AgentStatus["phase"] = "ready") {
  return {
    phase,
    cliVersion: null,
    auth: { kind: "unknown" },
    providers,
    capabilities: { chat: "ready", browser: "ready", computerUse: "unavailable" },
    message: null,
    fullAccess: true,
  } as AgentStatus;
}

const provider = (
  id: AgentProviderStatus["id"],
  state: AgentProviderStatus["state"],
  extra: Partial<AgentProviderStatus> = {},
): AgentProviderStatus => ({ id, state, version: null, message: null, ...extra });

const noSetup: AppSetupState = { completed: false, preferredProvider: null };

let bridge: {
  agent: { probeProviders: ReturnType<typeof vi.fn> };
  getMacPermissions: ReturnType<typeof vi.fn>;
  requestMacPermission: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  window.localStorage.setItem("sahkarmi:language", "en");
  bridge = {
    agent: { probeProviders: vi.fn().mockResolvedValue(undefined) },
    getMacPermissions: vi.fn().mockResolvedValue({
      screenRecording: "not-determined",
      accessibility: "granted",
    } satisfies MacPermissionsState),
    requestMacPermission: vi.fn(),
  };
  Object.defineProperty(window, "sahkarmi", { value: bridge, configurable: true, writable: true });
});

afterEach(() => {
  window.localStorage.clear();
});

describe("InitialSetup first run", () => {
  it("shows one AI question, five cards, free preselected, and no work question", () => {
    render(() => (
      <InitialSetup
        state={noSetup}
        agentStatus={status([provider("opencode", "available")])}
        platform="win32"
        onSave={vi.fn()}
      />
    ));
    expect(
      screen.getByRole("dialog", { name: "Which AI should your coworkers use?" }),
    ).toBeVisible();
    expect(
      screen.getByRole("radiogroup", { name: "Which AI should your coworkers use?" }),
    ).toBeVisible();
    expect(document.querySelector('input[value="opencode"]')).toBeChecked();
    expect(screen.getByText("Meta Muse")).toBeVisible();
    expect(screen.queryByText(/line of work/i)).toBeNull();
    expect(bridge.agent.probeProviders).toHaveBeenCalledOnce();
  });

  it("goes back to the languages from the AI question", async () => {
    render(() => (
      <InitialSetup
        state={noSetup}
        agentStatus={status([provider("opencode", "available")])}
        platform="win32"
        onSave={vi.fn()}
      />
    ));
    expect(document.querySelectorAll(".first-run-language-option")).toHaveLength(0);
    const line = document.querySelector(".first-run-language-now") as HTMLElement;
    expect(line).toHaveTextContent("English");
    await fireEvent.click(within(line).getByRole("button"));
    expect(document.querySelectorAll(".first-run-language-option")).toHaveLength(17);
  });

  it("keeps provider selection and the existing save path", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render(() => (
      <InitialSetup
        state={noSetup}
        agentStatus={status([
          provider("opencode", "available"),
          provider("claude", "sign-in-required"),
        ])}
        platform="win32"
        onSave={save}
      />
    ));
    await fireEvent.click(screen.getByRole("radio", { name: /Claude/ }));
    expect(screen.getByRole("radio", { name: /Claude/ })).toBeChecked();
    await fireEvent.click(screen.getByRole("button", { name: "Continue with Claude" }));
    expect(save).toHaveBeenCalledWith("claude");
  });

  it("keeps Mac permissions in the Settings review rather than the first-run choice", () => {
    render(() => (
      <InitialSetup
        state={noSetup}
        agentStatus={status([provider("opencode", "available")])}
        platform="darwin"
        onSave={vi.fn()}
      />
    ));
    expect(screen.queryByRole("region", { name: "Mac permissions" })).toBeNull();
    expect(bridge.getMacPermissions).not.toHaveBeenCalled();
  });

  it("starts with all languages visible when no language was chosen", async () => {
    window.localStorage.removeItem("sahkarmi:language");
    render(() => (
      <InitialSetup
        state={noSetup}
        agentStatus={status([provider("opencode", "available")])}
        platform="win32"
        onSave={vi.fn()}
      />
    ));
    expect(document.querySelectorAll(".first-run-language-option")).toHaveLength(17);
    await fireEvent.click(document.querySelector(".language-wheel-continue") as HTMLButtonElement);
    expect(
      screen.getByRole("dialog", { name: "Which AI should your coworkers use?" }),
    ).toBeVisible();
  });
});

describe("signing in on the first screen", () => {
  it("copies the code, opens the page and cancels", async () => {
    const asked = {
      ...{ provider: "codex", phase: "waiting", message: null, userCode: "KITE-42" },
      url: "https://example.test/device",
    };
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const connect = vi.fn(async (_id: string) => asked);
    const cancel = vi.fn(async () => undefined);
    const openUrl = vi.fn(async () => undefined);
    Object.assign(window.sahkarmi, {
      openUrl,
      providerSetup: { connect, cancel, onEvent: () => () => undefined },
    });
    const { container } = render(() => (
      <InitialSetup
        state={noSetup}
        agentStatus={status([provider("codex", "sign-in-required")])}
        platform="win32"
        onSave={vi.fn()}
      />
    ));
    const card = () => container.ownerDocument.querySelector(".first-run-signin") as HTMLElement;
    await fireEvent.click(document.querySelector(".first-run-ai-signin") as HTMLElement);
    await waitFor(() => expect(card()).not.toBeNull());
    const [copy, page, stop] = card().querySelectorAll("button");
    await fireEvent.click(copy as HTMLElement);
    expect(writeText).toHaveBeenCalledWith("KITE-42");
    await fireEvent.click(page as HTMLElement);
    expect(openUrl).toHaveBeenCalledWith("https://example.test/device");
    await fireEvent.click(stop as HTMLElement);
    expect(cancel).toHaveBeenCalledWith(connect.mock.calls[0]?.[0]);
    await waitFor(() => expect(card()).toBeNull());
  });
});

describe("InitialSetup review", () => {
  it("uses the review texts and closes on Cancel", async () => {
    const close = vi.fn();
    window.localStorage.removeItem("sahkarmi:language");
    render(() => (
      <InitialSetup
        reviewing
        state={{ completed: true, preferredProvider: "codex" }}
        agentStatus={status([provider("codex", "available")])}
        platform="win32"
        onSave={vi.fn()}
        onClose={close}
      />
    ));
    // On Windows nothing speaks of Mac permissions (they exist only on a Mac).
    const dialog = screen.getByRole("dialog", { name: "Default AI" });
    expect(dialog).toHaveAccessibleDescription("Choose the AI for new coworkers.");
    expect(screen.queryByText(/macOS|Mac permissions/)).toBeNull();
    expect(screen.queryByText("1. Which language do you want to use?")).toBeNull();
    expect(screen.getByRole("radiogroup", { name: "Default AI" })).toBeInTheDocument();
    expect(
      screen.getByText("Used for new coworkers. You can change it for each coworker later."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
    await fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(close).toHaveBeenCalled();
  });

  it("shows Saving… while saving in review mode", async () => {
    const save = vi.fn(() => new Promise<void>(() => undefined));
    render(() => (
      <InitialSetup
        reviewing
        state={{ completed: true, preferredProvider: "codex" }}
        agentStatus={status([provider("codex", "available")])}
        platform="win32"
        onSave={save}
      />
    ));
    await fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    await fireEvent.click(screen.getByRole("button", { name: "Saving…" }));
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe("InitialSetup macOS permissions", () => {
  it("reads permissions and requests one", async () => {
    bridge.requestMacPermission.mockResolvedValue({
      screenRecording: "granted",
      accessibility: "granted",
    });
    render(() => (
      <InitialSetup
        reviewing
        state={{ completed: true, preferredProvider: "codex" }}
        agentStatus={status([provider("codex", "available")])}
        platform="darwin"
        onSave={vi.fn()}
      />
    ));
    expect(screen.getByRole("dialog", { name: "AI and permissions" })).toHaveAccessibleDescription(
      "Choose the AI for new coworkers.",
    );
    const section = screen.getByRole("region", { name: "Mac permissions" });
    expect(
      within(section).getByText("Optional. Coworkers need both to control this Mac."),
    ).toBeVisible();
    expect(within(section).getByText("Screen Recording (see the screen)")).toBeInTheDocument();
    expect(
      within(section).getByText("Lets coworkers control apps on this Mac."),
    ).toBeInTheDocument();
    const allow = await within(section).findByRole("button", { name: "Allow" });
    const allowed = within(section).getByRole("button", { name: "Allowed" });
    expect(allowed).toBeDisabled();
    expect(allowed).toHaveClass("mac-permission-action", "mac-permission-allowed");
    await fireEvent.click(allow);
    expect(bridge.requestMacPermission).toHaveBeenCalledWith("screen-recording");
    await waitFor(() =>
      expect(within(section).getAllByRole("button", { name: "Allowed" })).toHaveLength(2),
    );
  });

  it("labels denied, unknown and restricted states and re-reads on focus", async () => {
    bridge.getMacPermissions.mockResolvedValueOnce({
      screenRecording: "denied",
      accessibility: "restricted",
    });
    render(() => (
      <InitialSetup
        reviewing
        state={{ completed: true, preferredProvider: "codex" }}
        agentStatus={status([provider("codex", "available")])}
        platform="darwin"
        onSave={vi.fn()}
      />
    ));
    expect(await screen.findByRole("button", { name: "Restricted" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Open Settings" })).toBeEnabled();
    bridge.getMacPermissions.mockResolvedValueOnce({
      screenRecording: "unknown",
      accessibility: "granted",
    });
    await fireEvent(window, new Event("focus"));
    expect(await screen.findByRole("button", { name: "Allowed" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open Settings" })).toBeInTheDocument();
    expect(bridge.getMacPermissions).toHaveBeenCalledTimes(2);
  });

  it("shows permission errors", async () => {
    bridge.getMacPermissions.mockRejectedValueOnce("broken");
    bridge.requestMacPermission.mockRejectedValueOnce(new Error("Settings would not open"));
    render(() => (
      <InitialSetup
        reviewing
        state={{ completed: true, preferredProvider: "codex" }}
        agentStatus={status([provider("codex", "available")])}
        platform="darwin"
        onSave={vi.fn()}
      />
    ));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach the Mac permissions.",
    );
    const buttons = screen.getAllByRole("button", { name: "Open Settings" });
    await fireEvent.click(buttons[0]);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Settings would not open"),
    );
  });
});
