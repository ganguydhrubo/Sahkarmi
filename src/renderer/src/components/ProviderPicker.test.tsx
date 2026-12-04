import { fireEvent, render, screen } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import { ProviderPicker, type ProviderPickerOption } from "./ProviderPicker";

const rows: ProviderPickerOption[] = [
  { id: "claude", name: "Claude", state: "sign-in-required", message: "Log in first" },
  { id: "codex", name: "ChatGPT", state: "available", email: "me@example.com" },
  { id: "opencode", name: "Free AI", state: "not-installed" },
];

describe("ProviderPicker", () => {
  it("renders a labelled radio group with name, email, status and hint", () => {
    const { container } = render(() => (
      <ProviderPicker
        value="codex"
        options={rows}
        ariaLabel="Pick an AI"
        label="Visible label"
        hint="Some hint"
        onChange={() => undefined}
      />
    ));
    const group = screen.getByRole("radiogroup", { name: "Pick an AI" });
    expect(group).toHaveClass("provider-picker", "provider-picker-standalone");
    expect(group).not.toHaveClass("provider-picker-embedded");
    expect(container.querySelector(".provider-picker-label")).toHaveTextContent("Visible label");
    expect(container.querySelector(".provider-picker-hint")).toHaveTextContent("Some hint");

    const radios = screen.getAllByRole("radio") as HTMLInputElement[];
    expect(radios.map((radio) => radio.value)).toEqual(["claude", "codex", "opencode"]);
    expect(radios.every((radio) => radio.name === "Pick an AI")).toBe(true);
    expect(radios[1]).toBeChecked();
    expect(radios[0]).not.toBeChecked();

    const options = container.querySelectorAll(".provider-picker-option");
    expect(options[1]).toHaveClass("provider-picker-option-selected");
    expect(options[0]).toHaveClass("provider-picker-option-unavailable");
    expect(options[0]).not.toHaveClass("provider-picker-option-selectable-unavailable");
    expect(options[0]).toHaveAttribute("title", "Log in first");
    expect(options[1]).not.toHaveAttribute("title");
    expect(options[1].querySelector(".provider-picker-email")).toHaveTextContent("me@example.com");
    expect(options[0].querySelector(".provider-picker-email")).toBeNull();
    expect(options[1].querySelector(".provider-picker-name")).toHaveTextContent("ChatGPT");
    expect(
      options[0].querySelector(".provider-picker-status.provider-picker-status-sign-in-required"),
    ).toHaveTextContent("Sign in required");
    expect(options[1].querySelector(".provider-picker-status-available")).toHaveTextContent(
      "Available",
    );
    expect(options[2].querySelector(".provider-picker-status-not-installed")).toHaveTextContent(
      "Not installed",
    );
    expect(options[0].querySelector(".provider-picker-status i")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("omits the label and hint when not given and supports the embedded variant", () => {
    const { container } = render(() => (
      <ProviderPicker
        value={null}
        options={rows}
        ariaLabel="Group"
        hint=""
        embedded
        onChange={() => undefined}
      />
    ));
    const group = screen.getByRole("radiogroup", { name: "Group" });
    expect(group).toHaveClass("provider-picker-embedded");
    expect(group).not.toHaveClass("provider-picker-standalone");
    expect(container.querySelector(".provider-picker-label")).toBeNull();
    expect(container.querySelector(".provider-picker-hint")).toBeNull();
    expect(screen.getAllByRole("radio").some((radio) => (radio as HTMLInputElement).checked)).toBe(
      false,
    );
  });

  it("shows the status words for every state", () => {
    const states: ProviderPickerOption[] = [
      { id: "claude", name: "A", state: "outdated" },
      { id: "codex", name: "B", state: "error" },
      { id: "opencode", name: "C", state: "checking" },
      { id: "antigravity", name: "D", state: "not-started" },
    ];
    const { container } = render(() => (
      <ProviderPicker value={null} options={states} ariaLabel="S" onChange={() => undefined} />
    ));
    const texts = [...container.querySelectorAll(".provider-picker-status")].map((node) =>
      node.textContent?.trim(),
    );
    expect(texts).toEqual(["Update required", "Unavailable", "Checking", "Checking"]);
  });

  it("only lets available providers be chosen by default", async () => {
    const change = vi.fn();
    render(() => <ProviderPicker value={null} options={rows} ariaLabel="P" onChange={change} />);
    const radios = screen.getAllByRole("radio");
    expect(radios[0]).toBeDisabled();
    expect(radios[1]).toBeEnabled();
    expect(radios[2]).toBeDisabled();
    await fireEvent.click(radios[1]);
    expect(change).toHaveBeenCalledWith("codex");
  });

  it("allows unavailable providers when asked", async () => {
    const change = vi.fn();
    const { container } = render(() => (
      <ProviderPicker
        value={null}
        options={rows}
        ariaLabel="P"
        allowUnavailableSelection
        onChange={change}
      />
    ));
    expect(container.querySelectorAll(".provider-picker-option")[0]).toHaveClass(
      "provider-picker-option-selectable-unavailable",
    );
    const radios = screen.getAllByRole("radio");
    expect(radios[0]).toBeEnabled();
    await fireEvent.click(radios[2]);
    expect(change).toHaveBeenCalledWith("opencode");
  });

  it("disables every radio when disabled", () => {
    render(() => (
      <ProviderPicker
        value="codex"
        options={rows}
        ariaLabel="P"
        disabled
        allowUnavailableSelection
        onChange={() => undefined}
      />
    ));
    for (const radio of screen.getAllByRole("radio")) expect(radio).toBeDisabled();
  });

  it("focuses the first available provider", () => {
    render(() => (
      <ProviderPicker value={null} options={rows} ariaLabel="P" focusFirst onChange={() => {}} />
    ));
    expect(document.activeElement).toBe(screen.getAllByRole("radio")[1]);
  });

  it("focuses the first row when none is available and unavailable rows are allowed", () => {
    const none = rows.map((row) => ({ ...row, state: "error" as const }));
    render(() => (
      <ProviderPicker
        value={null}
        options={none}
        ariaLabel="P"
        focusFirst
        allowUnavailableSelection
        onChange={() => {}}
      />
    ));
    expect(document.activeElement).toBe(screen.getAllByRole("radio")[0]);
  });

  it("does not move focus without focusFirst", () => {
    render(() => <ProviderPicker value={null} options={rows} ariaLabel="P" onChange={() => {}} />);
    expect(screen.getAllByRole("radio")).not.toContain(document.activeElement);
  });
});
