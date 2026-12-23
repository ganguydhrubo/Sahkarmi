import { fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  AgentModelId,
  AgentModelOption,
  AgentProviderStatus,
  AgentStatus,
} from "../../../shared/ipc";
import { isFreeModel, isOwnAiModel, ProviderModelPicker } from "./ProviderModelPicker";

function option(id: AgentModelId, name: string): AgentModelOption {
  return {
    id,
    name,
    description: "",
    defaultReasoningEffort: "low",
    supportedReasoningEfforts: ["low"],
  };
}

const catalogue: AgentModelOption[] = [
  option("gpt-5.6-sol", "Sol"),
  option("codex:gpt-mini", "Mini"),
  option("claude-opus-5", "Claude Opus 5"),
  option("claude:haiku-x", "Haiku X"),
  option("opencode:opencode/paid-pro", "OpenCode/Paid Pro"),
  option("opencode:opencode/zephyr-free", "OpenCode/Zephyr Free"),
  option("opencode:sahkarmi-ab12/my-llm", "opencode/ — My LLM"),
  option("opencode-free", "OpenCode Free"),
];

function makeStatus(
  providers?: AgentProviderStatus[],
  phase: AgentStatus["phase"] = "ready",
): AgentStatus {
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

const ready = makeStatus([
  { id: "codex", state: "available", version: "9.9.9", message: null },
  { id: "claude", state: "available", version: null, message: null },
  { id: "opencode", state: "available", version: "2.0", message: null },
  { id: "antigravity", state: "not-installed", version: null, message: "Install Antigravity" },
]);

let probe: ReturnType<typeof vi.fn>;
beforeEach(() => {
  probe = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(window, "sahkarmi", {
    value: { agent: { probeProviders: probe } },
    configurable: true,
    writable: true,
  });
});
afterEach(() => vi.restoreAllMocks());

function open(name: RegExp | string = /^Agent model:/) {
  return fireEvent.click(screen.getByRole("button", { name }));
}

describe("model id helpers", () => {
  it("recognises free models", () => {
    expect(isFreeModel("opencode-free")).toBe(true);
    expect(isFreeModel("opencode:opencode/big-pickle")).toBe(true);
    expect(isFreeModel("opencode:opencode/zephyr-free")).toBe(true);
    expect(isFreeModel("opencode:opencode/zephyr-pro")).toBe(false);
    expect(isFreeModel("opencode:opencode/a/b-free")).toBe(false);
    expect(isFreeModel("opencode:other/zephyr-free")).toBe(false);
  });

  it("recognises own-AI models", () => {
    expect(isOwnAiModel("opencode:sahkarmi-ab12/x")).toBe(true);
    expect(isOwnAiModel("opencode:sahkarmi-12345678/x")).toBe(true);
    expect(isOwnAiModel("opencode:sahkarmi-123456789/x")).toBe(false);
    expect(isOwnAiModel("opencode:sahkarmi-AB/x")).toBe(false);
    expect(isOwnAiModel("opencode:sahkarmi-/x")).toBe(false);
  });
});

describe("ProviderModelPicker trigger", () => {
  it("names the current model and provider", () => {
    const { container } = render(() => (
      <ProviderModelPicker
        value="gpt-5.6-sol"
        modelOptions={catalogue}
        agentStatus={ready}
        onChange={vi.fn()}
      />
    ));
    const trigger = screen.getByRole("button", { name: "Agent model: Sol" });
    expect(trigger).toHaveClass("provider-model-trigger");
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveAttribute("title", "ChatGPT (Codex) · Sol");
    expect(trigger.querySelector(".provider-model-mark.provider-model-mark-codex")).not.toBeNull();
    expect(trigger.querySelector(".provider-model-trigger-name")).toHaveTextContent("Sol");
    expect(trigger.querySelector("svg.provider-model-chevron")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(container.querySelector(".provider-model-picker")).not.toHaveClass(
      "provider-model-picker-field",
    );
    expect(container.querySelector(".provider-model-field-label")).toBeNull();
  });

  it("supports the field variant, custom labels and unknown ids", () => {
    const { container } = render(() => (
      <ProviderModelPicker
        value="claude:unlisted"
        modelOptions={catalogue}
        agentStatus={ready}
        variant="field"
        ariaLabel="Team model"
        label="Brain"
        onChange={vi.fn()}
      />
    ));
    // An unknown id is kept and marked (new-4).
    const trigger = screen.getByRole("button", {
      name: "Team model: claude:unlisted (Not listed now)",
    });
    expect(trigger).toHaveClass("provider-model-trigger-field");
    expect(container.querySelector(".provider-model-picker")).toHaveClass(
      "provider-model-picker-field",
    );
    expect(trigger.querySelector(".provider-model-field-label")).toHaveTextContent("Brain");
  });

  it("strips the OpenCode prefix from model names", () => {
    render(() => (
      <ProviderModelPicker
        value="opencode:sahkarmi-ab12/my-llm"
        modelOptions={catalogue}
        agentStatus={ready}
        variant="field"
        onChange={vi.fn()}
      />
    ));
    const trigger = screen.getByRole("button", { name: "Agent model: My LLM" });
    expect(trigger.querySelector(".provider-model-field-label")).toHaveTextContent("Model");
  });

  it("stays shut while disabled and shows the reason", async () => {
    render(() => (
      <ProviderModelPicker
        value="gpt-5.6-sol"
        modelOptions={catalogue}
        agentStatus={ready}
        disabled
        disabledReason="Busy right now"
        onChange={vi.fn()}
      />
    ));
    const trigger = screen.getByRole("button", { name: "Agent model: Sol" });
    expect(trigger).toBeDisabled();
    expect(trigger).toHaveAttribute("title", "Busy right now");
    await fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes when it becomes disabled", async () => {
    const [disabled, setDisabled] = createSignal(false);
    render(() => (
      <ProviderModelPicker
        value="gpt-5.6-sol"
        modelOptions={catalogue}
        agentStatus={ready}
        disabled={disabled()}
        onChange={vi.fn()}
      />
    ));
    await open();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    setDisabled(true);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("ProviderModelPicker popover", () => {
  it("opens a portal dialog with the rail, panel and search focused", async () => {
    const { container } = render(() => (
      <ProviderModelPicker
        value="gpt-5.6-sol"
        modelOptions={catalogue}
        agentStatus={ready}
        onChange={vi.fn()}
      />
    ));
    await open();
    const dialog = screen.getByRole("dialog", { name: "Choose agent model" });
    expect(dialog).toHaveClass("provider-model-popover");
    expect(container.contains(dialog)).toBe(false);
    expect(screen.getByRole("button", { name: "Agent model: Sol" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(probe).toHaveBeenCalled();

    const rail = within(dialog).getByRole("tablist", { name: "Model providers" });
    expect(rail).toHaveAttribute("aria-orientation", "vertical");
    const tabs = within(rail).getAllByRole("tab");
    expect(tabs.map((tab) => tab.getAttribute("aria-label"))).toEqual([
      "OpenCode (free): 2.0 (OpenCode)",
      "Claude: Claude Code ready",
      "ChatGPT (Codex): 9.9.9 (Codex CLI)",
      "Google Antigravity: Not installed · Install Antigravity",
    ]);
    expect(tabs[2]).toHaveAttribute("aria-selected", "true");
    expect(tabs[2]).toHaveClass("provider-model-rail-button-selected");
    expect(tabs[2]).toHaveAttribute("tabindex", "0");
    expect(tabs[0]).toHaveAttribute("tabindex", "-1");
    expect(tabs[2]).toHaveAttribute("aria-controls", "provider-model-panel");
    expect(tabs[3]).toHaveClass("provider-model-rail-button-unavailable");
    expect(tabs[1]).toHaveAttribute("title", "Claude · Claude Code ready");

    const panel = within(dialog).getByRole("tabpanel", { name: "ChatGPT (Codex) models" });
    expect(panel).toHaveAttribute("id", "provider-model-panel");
    expect(panel.querySelector(".provider-model-heading strong")).toHaveTextContent(
      "ChatGPT (Codex)",
    );
    expect(panel.querySelector(".provider-model-heading span")).toHaveTextContent(
      "9.9.9 (Codex CLI)",
    );
    const search = within(panel).getByRole("searchbox", { name: "Search models" });
    await waitFor(() => expect(document.activeElement).toBe(search));
    expect(within(panel).queryByRole("checkbox")).toBeNull();

    const list = within(panel).getByRole("listbox", { name: "ChatGPT (Codex) models" });
    const options = within(list).getAllByRole("option");
    expect(options.map((node) => node.getAttribute("aria-label"))).toEqual([
      "Sol, default",
      "Mini",
    ]);
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    expect(options[0]).toHaveClass("provider-model-option-selected");
    expect(options[0]).toHaveAttribute("tabindex", "0");
    expect(options[1]).toHaveAttribute("tabindex", "-1");
    expect(options[0].querySelector("svg.provider-model-check")).not.toBeNull();
    expect(options[1].querySelector("svg.provider-model-check")).toBeNull();
    expect(options[0].querySelector(".provider-model-option-name")).toHaveAttribute(
      "title",
      "gpt-5.6-sol",
    );
    expect(options[0]).toHaveTextContent("default");
  });

  it("switches providers and sends the chosen model id", async () => {
    const change = vi.fn();
    render(() => (
      <ProviderModelPicker
        value="gpt-5.6-sol"
        modelOptions={catalogue}
        agentStatus={ready}
        onChange={change}
      />
    ));
    await open();
    await fireEvent.click(screen.getByRole("tab", { name: /^Claude:/ }));
    expect(change).not.toHaveBeenCalled();
    const panel = screen.getByRole("tabpanel", { name: "Claude models" });
    const options = within(panel).getAllByRole("option");
    expect(options[0]).toHaveAccessibleName("Claude Opus 5, default");
    expect(options[0]).toHaveAttribute("tabindex", "0");
    await fireEvent.click(within(panel).getByRole("option", { name: "Haiku X" }));
    expect(change).toHaveBeenCalledWith("claude:haiku-x");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does not allow models of an unavailable provider", async () => {
    const change = vi.fn();
    const status = makeStatus([
      { id: "codex", state: "available", version: null, message: null },
      { id: "claude", state: "not-installed", version: null, message: null },
    ]);
    render(() => (
      <ProviderModelPicker
        value="gpt-5.6-sol"
        modelOptions={catalogue}
        agentStatus={status}
        onChange={change}
      />
    ));
    await open();
    const claude = screen.getByRole("tab", { name: "Claude: Not installed" });
    await fireEvent.click(claude);
    const opus = screen.getByRole("option", { name: "Claude Opus 5, default" });
    expect(opus).toBeDisabled();
    expect(opus).toHaveAttribute("tabindex", "-1");
    await fireEvent.click(opus);
    expect(change).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("derives status when the agent did not report one", async () => {
    render(() => (
      <ProviderModelPicker
        value="gpt-5.6-sol"
        modelOptions={catalogue}
        agentStatus={makeStatus(undefined)}
        onChange={vi.fn()}
      />
    ));
    await open();
    expect(screen.getByRole("tab", { name: "Claude: Claude Code ready" })).toBeInTheDocument();
    // Not checked yet is "Checking", never "unavailable" (A13 point 1).
    expect(screen.getByRole("tab", { name: /^Google Antigravity: Checking/ })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /is unavailable/ })).toBeNull();
  });

  it("shows checking while the agent starts", async () => {
    render(() => (
      <ProviderModelPicker
        value="gpt-5.6-sol"
        modelOptions={catalogue}
        agentStatus={makeStatus(undefined, "starting")}
        onChange={vi.fn()}
      />
    ));
    await open();
    expect(screen.getByRole("tab", { name: "Claude: Checking" })).toBeInTheDocument();
  });

  it("hides paid OpenCode models until asked and sorts own and free models first", async () => {
    const change = vi.fn();
    render(() => (
      <ProviderModelPicker
        value="opencode-free"
        modelOptions={catalogue}
        agentStatus={ready}
        onChange={change}
      />
    ));
    await open("Agent model: OpenCode Free");
    const panel = screen.getByRole("tabpanel", { name: "OpenCode (free) models" });
    const names = () =>
      within(panel)
        .queryAllByRole("option")
        .map((node) => node.getAttribute("aria-label"));
    expect(names()).toEqual(["My LLM", "Zephyr Free", "OpenCode Free, default"]);
    const own = within(panel).getByRole("option", { name: "My LLM" });
    expect(own).toHaveTextContent("Your own AI");
    expect(within(panel).getByRole("option", { name: "Zephyr Free" })).toHaveTextContent("Free");

    const toggle = within(panel).getByRole("checkbox", {
      name: "Show models requiring an account or credits",
    });
    expect(toggle.closest("label")).toHaveClass("provider-model-account-toggle");
    await fireEvent.click(toggle);
    expect(names()).toEqual(["My LLM", "Zephyr Free", "OpenCode Free, default", "Paid Pro"]);
    expect(within(panel).getByRole("option", { name: "Paid Pro" })).toHaveTextContent(
      "Account / credits",
    );
  });

  it("searches by name or id and reports no matches", async () => {
    render(() => (
      <ProviderModelPicker
        value="opencode-free"
        modelOptions={catalogue}
        agentStatus={ready}
        onChange={vi.fn()}
      />
    ));
    await open("Agent model: OpenCode Free");
    const search = screen.getByRole("searchbox", { name: "Search models" });
    await fireEvent.input(search, { target: { value: "  PAID-pro " } });
    expect(screen.getAllByRole("option").map((node) => node.getAttribute("aria-label"))).toEqual([
      "Paid Pro",
    ]);
    await fireEvent.input(search, { target: { value: "nothing-like-this" } });
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    expect(screen.getByText("No matching models.")).toHaveClass("provider-model-empty");
  });

  it("moves through providers and models with the keyboard", async () => {
    render(() => (
      <ProviderModelPicker
        value="gpt-5.6-sol"
        modelOptions={catalogue}
        agentStatus={ready}
        onChange={vi.fn()}
      />
    ));
    const trigger = screen.getByRole("button", { name: "Agent model: Sol" });
    await fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const sol = screen.getByRole("option", { name: "Sol, default" });
    await waitFor(() => expect(document.activeElement).toBe(sol));
    await fireEvent.keyDown(sol, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("option", { name: "Mini" }));
    await fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement).toBe(sol);
    await fireEvent.keyDown(sol, { key: "ArrowUp" });
    expect(document.activeElement).toBe(screen.getByRole("option", { name: "Mini" }));
    await fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Home" });
    expect(document.activeElement).toBe(sol);
    await fireEvent.keyDown(sol, { key: "End" });
    expect(document.activeElement).toBe(screen.getByRole("option", { name: "Mini" }));

    const codexTab = screen.getByRole("tab", { name: /^ChatGPT/ });
    await fireEvent.keyDown(codexTab, { key: "ArrowDown" });
    const antigravity = screen.getByRole("tab", { name: /^Google Antigravity/ });
    expect(document.activeElement).toBe(antigravity);
    expect(antigravity).toHaveAttribute("aria-selected", "true");
    await fireEvent.keyDown(antigravity, { key: "ArrowRight" });
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: /^OpenCode/ }));
    await fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(antigravity);
    await fireEvent.keyDown(antigravity, { key: "ArrowUp" });
    expect(screen.getByRole("tab", { name: /^ChatGPT/ })).toHaveAttribute("aria-selected", "true");
  });

  it("closes on Escape, returning focus, and on outside pointer", async () => {
    render(() => (
      <div>
        <ProviderModelPicker
          value="gpt-5.6-sol"
          modelOptions={catalogue}
          agentStatus={ready}
          onChange={vi.fn()}
        />
        <p>outside</p>
      </div>
    ));
    const trigger = screen.getByRole("button", { name: "Agent model: Sol" });
    await fireEvent.click(trigger);
    await fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);

    await fireEvent.click(trigger);
    await fireEvent.pointerDown(screen.getByRole("dialog"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await fireEvent.pointerDown(screen.getByText("outside"));
    expect(screen.queryByRole("dialog")).toBeNull();

    await fireEvent.click(trigger);
    await fireEvent.keyDown(trigger, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    await fireEvent.click(trigger);
    await fireEvent.click(trigger);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("lists extra agents only when connected or in use", async () => {
    const status = makeStatus([
      { id: "codex", state: "available", version: null, message: null },
      { id: "cursor", state: "available", version: null, message: null },
      { id: "kimi", state: "sign-in-required", version: null, message: null },
    ]);
    render(() => (
      <ProviderModelPicker
        value="goose:default"
        modelOptions={[...catalogue, option("goose:default", "Goose default")]}
        agentStatus={status}
        onChange={vi.fn()}
      />
    ));
    await open();
    const labels = screen.getAllByRole("tab").map((tab) => tab.getAttribute("aria-label") ?? "");
    expect(labels.map((label) => label.split(":")[0])).toEqual([
      "OpenCode (free)",
      "Claude",
      "ChatGPT (Codex)",
      "Google Antigravity",
      "Cursor",
      "Goose",
    ]);
    expect(screen.getByRole("tab", { name: /^Goose/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: "Goose default, default" })).toBeInTheDocument();
  });

  it("places the popover inside the window and re-places it on resize", async () => {
    const { container } = render(() => (
      <ProviderModelPicker
        value="gpt-5.6-sol"
        modelOptions={catalogue}
        agentStatus={ready}
        onChange={vi.fn()}
      />
    ));
    const root = container.querySelector(".provider-model-picker") as HTMLElement;
    const rect = vi.spyOn(root, "getBoundingClientRect");
    rect.mockReturnValue({ top: 40, bottom: 70, left: 100, right: 600 } as DOMRect);
    await open();
    const dialog = screen.getByRole("dialog");
    const width = Math.min(400, window.innerWidth - 24);
    expect(dialog.style.width).toBe(`${width}px`);
    expect(dialog.style.top).toBe("78px");
    expect(dialog.style.maxHeight).toBe(
      `${Math.min(460, Math.max(0, window.innerHeight - 70 - 20))}px`,
    );

    rect.mockReturnValue({
      top: window.innerHeight - 40,
      bottom: window.innerHeight - 10,
      left: 0,
      right: window.innerWidth,
    } as DOMRect);
    await fireEvent(window, new Event("resize"));
    const top = Number.parseFloat(dialog.style.top);
    const height = Number.parseFloat(dialog.style.maxHeight);
    expect(top).toBeGreaterThanOrEqual(12);
    expect(top + height).toBeLessThanOrEqual(window.innerHeight - 40);
    expect(Number.parseFloat(dialog.style.left) + width).toBeLessThanOrEqual(
      window.innerWidth - 12,
    );
  });
});

describe("a saved model the AI no longer lists (new-4)", () => {
  it("keeps it as saved, marks it not listed now, and never changes it by itself", async () => {
    const onChange = vi.fn();
    const [models, setModels] = createSignal<AgentModelOption[]>(catalogue);
    render(() => (
      <ProviderModelPicker
        value="claude:retired-model"
        modelOptions={models()}
        agentStatus={ready}
        onChange={onChange}
      />
    ));
    const trigger = screen.getByRole("button", {
      name: "Agent model: claude:retired-model (Not listed now)",
    });
    expect(trigger).toHaveTextContent("Not listed now");

    // A fresh model list arrives: the saved model is still not in it, and still kept.
    setModels([...catalogue, option("claude:haiku-y", "Haiku Y")]);
    await open(/^Agent model:/);
    const saved = screen.getByRole("option", { name: "claude:retired-model" });
    expect(saved).toHaveAttribute("aria-selected", "true");
    expect(saved).toHaveTextContent("Not listed now");
    expect(onChange).not.toHaveBeenCalled();

    // Picking a listed model is still the owner's choice.
    await fireEvent.click(screen.getByRole("option", { name: "Haiku Y" }));
    expect(onChange).toHaveBeenCalledWith("claude:haiku-y");
  });

  it("shows no mark while the model list is still loading", () => {
    render(() => (
      <ProviderModelPicker
        value="claude:retired-model"
        modelOptions={[]}
        agentStatus={ready}
        onChange={vi.fn()}
      />
    ));
    expect(screen.getByRole("button", { name: /^Agent model:/ })).not.toHaveTextContent(
      "Not listed now",
    );
  });
});
