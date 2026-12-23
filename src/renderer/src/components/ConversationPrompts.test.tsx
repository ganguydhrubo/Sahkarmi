import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { describe, expect, it, vi } from "vitest";
import type { AgentPromptQuestion } from "../../../shared/ipc";
import { ChoiceCard, PromptCard } from "./ConversationPrompts";

describe("ChoiceCard", () => {
  it("shows the question, default hint and lettered choices", () => {
    const { container } = render(() => (
      <ChoiceCard title="Which day?" choices={["Monday", "Friday"]} onSubmit={vi.fn()} />
    ));
    expect(container.querySelector(".choice-card .choice-card-heading strong")).toHaveTextContent(
      "Which day?",
    );
    expect(screen.getByText("Pick whatever fits, or type your own.")).toBeInTheDocument();
    const list = screen.getByRole("listbox", { name: "Which day?" });
    expect(list).toHaveClass("choice-options");
    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(2);
    expect(options[0].querySelector(".choice-key")).toHaveTextContent("A");
    expect(options[1].querySelector(".choice-key")).toHaveTextContent("B");
    expect(options[1]).toHaveTextContent("Friday");
    const input = screen.getByRole("textbox", { name: "Type your own answer" });
    expect(input).toHaveClass("choice-input");
    expect(input).toHaveAttribute("placeholder", "Type your own answer");
  });

  it("uses a custom hint", () => {
    render(() => <ChoiceCard title="Q" hint="Choose one" choices={[]} onSubmit={vi.fn()} />);
    expect(screen.getByText("Choose one")).toBeInTheDocument();
  });

  it("sends a clicked choice at once and marks it selected", async () => {
    const submit = vi.fn().mockResolvedValue(true);
    render(() => <ChoiceCard title="Q" choices={["Yes", "No"]} onSubmit={submit} />);
    const yes = screen.getByRole("option", { name: /Yes/ });
    await fireEvent.click(yes);
    expect(submit).toHaveBeenCalledWith("Yes");
    expect(yes).toHaveAttribute("aria-selected", "true");
    expect(yes).toHaveClass("choice-option-selected");
    expect(screen.getByRole("option", { name: /No/ })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("textbox")).toHaveValue("Yes");
  });

  it("the custom choice focuses the text box instead of sending", async () => {
    const submit = vi.fn().mockResolvedValue(true);
    render(() => (
      <ChoiceCard
        title="Q"
        choices={["Yes", "Something else"]}
        customChoice="Something else"
        onSubmit={submit}
      />
    ));
    await fireEvent.click(screen.getByRole("option", { name: /Yes/ }));
    submit.mockClear();
    const custom = screen.getByRole("option", { name: /Something else/ });
    await fireEvent.click(custom);
    expect(submit).not.toHaveBeenCalled();
    const input = screen.getByRole("textbox", { name: "Type your own answer" });
    expect(input).toHaveValue("");
    expect(document.activeElement).toBe(input);
    expect(custom).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("option", { name: /Yes/ })).toHaveAttribute("aria-selected", "false");
  });

  it("sends typed text on Enter, trimmed, and skips empty text", async () => {
    const submit = vi.fn().mockResolvedValue(true);
    render(() => <ChoiceCard title="Q" choices={["A1"]} customChoice="A1" onSubmit={submit} />);
    const input = screen.getByRole("textbox");
    await fireEvent.keyDown(input, { key: "Enter" });
    expect(submit).not.toHaveBeenCalled();
    await fireEvent.input(input, { target: { value: "  my own  " } });
    expect(screen.getByRole("option")).toHaveAttribute("aria-selected", "true");
    await fireEvent.keyDown(input, { key: "Enter" });
    expect(submit).toHaveBeenCalledWith("my own");
  });

  it("disables everything and does not send while pending", async () => {
    const submit = vi.fn().mockResolvedValue(true);
    render(() => <ChoiceCard title="Q" choices={["Yes"]} pending onSubmit={submit} />);
    expect(screen.getByRole("option")).toBeDisabled();
    const input = screen.getByRole("textbox");
    expect(input).toBeDisabled();
    await fireEvent.input(input, { target: { value: "typed" } });
    await fireEvent.keyDown(input, { key: "Enter" });
    expect(submit).not.toHaveBeenCalled();
  });
});

const questions: AgentPromptQuestion[] = [
  {
    id: "colour",
    header: "Colour",
    question: "Which colour?",
    isSecret: false,
    options: [
      { label: "Blue", description: "Calm" },
      { label: "Red", description: "Loud" },
    ],
  },
  { id: "token", header: "Token", question: "Paste the token", isSecret: true, options: null },
];

describe("PromptCard", () => {
  it("renders each question with options and inputs", () => {
    const { container } = render(() => <PromptCard questions={questions} onSubmit={vi.fn()} />);
    const card = screen.getByRole("region", { name: "Question from your coworker" });
    expect(card).toHaveClass("prompt-card");
    const blocks = container.querySelectorAll(".prompt-question");
    expect(blocks).toHaveLength(2);
    expect(blocks[0].querySelector("strong")).toHaveTextContent("Which colour?");
    expect(blocks[0].querySelectorAll(".choice-options .choice-option")).toHaveLength(2);
    expect(blocks[0].querySelector(".choice-option small")).toHaveTextContent("Calm");
    expect(blocks[1].querySelector(".choice-options")).toBeNull();
    const colour = screen.getByLabelText("Colour");
    expect(colour).toHaveAttribute("type", "text");
    expect(colour).toHaveAttribute("placeholder", "Type your answer");
    expect(screen.getByLabelText("Token")).toHaveAttribute("type", "password");
    expect(container.querySelector(".prompt-submit")).toHaveTextContent("Send answer");
  });

  it("does not send until every question has an answer", async () => {
    const submit = vi.fn().mockResolvedValue(true);
    render(() => <PromptCard questions={questions} onSubmit={submit} />);
    await fireEvent.click(screen.getByRole("button", { name: /Blue/ }));
    await fireEvent.click(screen.getByRole("button", { name: "Send answer" }));
    expect(submit).not.toHaveBeenCalled();
    await fireEvent.input(screen.getByLabelText("Token"), { target: { value: "   " } });
    await fireEvent.keyDown(screen.getByLabelText("Token"), { key: "Enter" });
    expect(submit).not.toHaveBeenCalled();
  });

  it("collects option and typed answers and shows a sending state", async () => {
    let finish: (value: boolean) => void = () => undefined;
    const submit = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finish = resolve;
        }),
    );
    render(() => <PromptCard questions={questions} onSubmit={submit} />);
    const blue = screen.getByRole("button", { name: /Blue/ });
    await fireEvent.click(blue);
    expect(blue).toHaveClass("choice-option-selected");
    expect(screen.getByLabelText("Colour")).toHaveValue("Blue");
    await fireEvent.input(screen.getByLabelText("Token"), { target: { value: " abc " } });
    await fireEvent.keyDown(screen.getByLabelText("Token"), { key: "Enter" });
    expect(submit).toHaveBeenCalledWith({ colour: ["Blue"], token: ["abc"] });
    const button = screen.getByRole("button", { name: "Sending…" });
    expect(button).toBeDisabled();
    await fireEvent.keyDown(screen.getByLabelText("Colour"), { key: "Enter" });
    expect(submit).toHaveBeenCalledTimes(1);
    finish(false);
    await waitFor(() => expect(screen.getByRole("button", { name: "Send answer" })).toBeEnabled());
  });

  it("lets typing replace a picked option", async () => {
    const submit = vi.fn().mockResolvedValue(true);
    render(() => <PromptCard questions={[questions[0]]} onSubmit={submit} />);
    await fireEvent.click(screen.getByRole("button", { name: /Red/ }));
    await fireEvent.input(screen.getByLabelText("Colour"), { target: { value: "Green" } });
    expect(screen.getByRole("button", { name: /Red/ })).not.toHaveClass("choice-option-selected");
    await fireEvent.click(screen.getByRole("button", { name: "Send answer" }));
    expect(submit).toHaveBeenCalledWith({ colour: ["Green"] });
  });
});
