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
  it("asks language, trade and AI with translated English text", async () => {
    render(() => (
      <InitialSetup
        state={noSetup}
        agentStatus={status([provider("opencode", "available")])}
        platform="win32"
        onSave={vi.fn()}
      />
    ));
    const dialog = screen.getByRole("dialog", { name: "Let us set up Sahkarmi for you" });
    expect(dialog).toHaveClass("initial-setup");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleDescription(
      "Three short questions. It takes under 2 minutes, and you can change everything later.",
    );
    expect(screen.getByText("Welcome")).toHaveClass("initial-setup-eyebrow");
    expect(screen.getByText("1. Which language do you want to read?")).toBeInTheDocument();
    expect(screen.getByText("English")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change" })).toHaveClass("start-language-change");
    expect(screen.getByText("2. What is your line of work?")).toBeInTheDocument();
    expect(screen.getByText("Sahkarmi shows ready jobs for your work.")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "3. Which AI should your coworkers use?" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "AI for your coworkers" })).toBeInTheDocument();
    expect(bridge.agent.probeProviders).toHaveBeenCalledTimes(1);
    expect(bridge.getMacPermissions).not.toHaveBeenCalled();
    expect(document.querySelector(".mac-permissions")).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("lists the four built-in AIs plus connected extra agents with fallback states", () => {
    render(() => (
      <InitialSetup
        state={noSetup}
        agentStatus={status([
          provider("claude", "sign-in-required", { message: "Sign in to Claude" }),
          provider("cursor", "available", { email: "dev@example.com" }),
          provider("kimi", "not-installed"),
          provider("qwen", "sign-in-required"),
        ])}
        platform="linux"
        onSave={vi.fn()}
      />
    ));
    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios.map((radio) => radio.value)).toEqual([
      "opencode",
      "claude",
      "codex",
      "antigravity",
      "cursor",
      "qwen",
    ]);
    expect(screen.getByText("OpenCode (free, built in)")).toBeInTheDocument();
    expect(screen.getByText("Gemini (Google Antigravity)")).toBeInTheDocument();
    expect(screen.getByText("Cursor")).toBeInTheDocument();
    expect(screen.getByText("dev@example.com")).toBeInTheDocument();
    expect(radios[1].closest("label")).toHaveAttribute("title", "Sign in to Claude");
    // No status for opencode/codex while ready: shown as errors, yet still choosable.
    expect(radios[0].closest("label")).toHaveTextContent("Unavailable");
    expect(radios[0]).toBeEnabled();
    // The first available AI is picked when nothing was saved.
    expect(radios[4]).toBeChecked();
    expect(screen.getByRole("button", { name: "Continue with Cursor" })).toBeEnabled();
  });

  it("shows checking while the agent is starting and asks to choose without a pick", () => {
    render(() => (
      <InitialSetup
        state={noSetup}
        agentStatus={status(undefined, "starting")}
        platform="win32"
        onSave={vi.fn()}
      />
    ));
    expect(screen.getAllByText("Checking")).toHaveLength(4);
    const save = screen.getByRole("button", { name: "Choose an AI" });
    expect(save).toBeDisabled();
    expect(save).toHaveClass("initial-setup-save");
  });

  it("starts on the saved provider and saves the new choice", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    render(() => (
      <InitialSetup
        state={{ completed: false, preferredProvider: "claude" }}
        agentStatus={status([provider("opencode", "available"), provider("claude", "available")])}
        platform="win32"
        onSave={save}
      />
    ));
    expect(screen.getByRole("radio", { name: /^Claude/ })).toBeChecked();
    await fireEvent.click(screen.getByRole("radio", { name: /ChatGPT/ }));
    const button = screen.getByRole("button", { name: "Continue with ChatGPT (Codex)" });
    await fireEvent.click(button);
    expect(save).toHaveBeenCalledWith("codex");
    expect(await screen.findByRole("button", { name: "Saving…" })).toBeDisabled();
    for (const radio of screen.getAllByRole("radio")) expect(radio).toBeDisabled();
  });

  it("shows the save error and lets the owner try again", async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error("Disk is full"));
    render(() => (
      <InitialSetup
        state={{ completed: false, preferredProvider: "claude" }}
        agentStatus={status([provider("claude", "available")])}
        platform="win32"
        onSave={save}
      />
    ));
    await fireEvent.click(screen.getByRole("button", { name: "Continue with Claude" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Disk is full");
    expect(alert).toHaveClass("initial-setup-error");
    expect(screen.getByRole("button", { name: "Continue with Claude" })).toBeEnabled();
  });

  it("uses a fallback text when the save fails without an Error", async () => {
    const save = vi.fn().mockRejectedValueOnce("nope");
    render(() => (
      <InitialSetup
        state={{ completed: false, preferredProvider: "claude" }}
        agentStatus={status([provider("claude", "available")])}
        platform="win32"
        onSave={save}
      />
    ));
    await fireEvent.click(screen.getByRole("button", { name: "Continue with Claude" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Sahkarmi could not save your provider.",
    );
  });

  it("records the chosen line of work", async () => {
    render(() => (
      <InitialSetup state={noSetup} agentStatus={status([])} platform="win32" onSave={vi.fn()} />
    ));
    const choices = document.querySelectorAll(".start-choices.start-choices-trade .start-choice");
    expect(choices).toHaveLength(6);
    const clinic = screen.getByRole("button", { name: "Clinic or pharmacy" });
    expect(clinic).toHaveAttribute("aria-pressed", "false");
    await fireEvent.click(clinic);
    expect(clinic).toHaveAttribute("aria-pressed", "true");
    expect(clinic).toHaveClass("start-choice-on");
    expect(window.localStorage.getItem("sahkarmi:trade")).toBe("clinic");
  });

  it("shows the language wheel first for an owner who never chose a language", async () => {
    window.localStorage.removeItem("sahkarmi:language");
    render(() => (
      <InitialSetup state={noSetup} agentStatus={status([])} platform="win32" onSave={vi.fn()} />
    ));
    expect(screen.queryByRole("dialog")).toBeNull();
    const next = document.querySelector(".language-wheel-continue") as HTMLButtonElement;
    expect(next).not.toBeNull();
    await fireEvent.click(next);
    expect(screen.getByRole("dialog", { name: "Let us set up Sahkarmi for you" })).toBeVisible();
    await fireEvent.click(screen.getByRole("button", { name: "Change" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector(".language-wheel-continue")).not.toBeNull();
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
    // On Windows nothing speaks of macOS permissions (they exist only on a Mac).
    const dialog = screen.getByRole("dialog", { name: "Providers" });
    expect(dialog).toHaveAccessibleDescription("Choose the default provider for new agents.");
    expect(screen.queryByText(/macOS/)).toBeNull();
    expect(screen.queryByText("1. Which language do you want to read?")).toBeNull();
    expect(screen.getByRole("radiogroup", { name: "Default provider" })).toBeInTheDocument();
    expect(
      screen.getByText("Used for new agents. You can change it for each agent later."),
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
    expect(
      screen.getByRole("dialog", { name: "Providers & permissions" }),
    ).toHaveAccessibleDescription(
      "Choose the default provider for new agents and review macOS permissions.",
    );
    const section = screen.getByRole("region", { name: "Mac permissions" });
    expect(
      within(section).getByText("Optional. Computer Use needs both permissions."),
    ).toBeVisible();
    expect(within(section).getByText("Screen Recording")).toBeInTheDocument();
    expect(
      within(section).getByText("Let Computer Use control apps on your Mac."),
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
      "Sahkarmi could not read macOS permissions.",
    );
    const buttons = screen.getAllByRole("button", { name: "Open Settings" });
    await fireEvent.click(buttons[0]);
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Settings would not open"),
    );
  });
});
