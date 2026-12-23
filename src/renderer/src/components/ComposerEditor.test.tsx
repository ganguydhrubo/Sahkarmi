import { fireEvent, render, screen, waitFor, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BotProfile } from "../data";
import { setSendKey } from "../preferences";
import { ComposerEditor, expandComposerMentions, LONG_PASTE_CHARS } from "./ComposerEditor";

function agent(id: string, name: string, role: string, extra: Partial<BotProfile> = {}) {
  return {
    id,
    workspaceId: "ws",
    name,
    role,
    description: "",
    notifications: true,
    model: "gpt-5.6-luna",
    reasoningEffort: "medium",
    threadId: null,
    accent: "neutral",
    avatarShape: "hex",
    avatarColor: "teal",
    time: "",
    preview: "",
    ...extra,
  } as BotProfile;
}

const TEAM = [
  agent("host", "Meera", "Planner"),
  agent("a1", "Asha", "Designer", { avatarColor: "magenta", avatarShape: "cloud" }),
  agent("r2", "Ravi", "Accountant"),
  agent("k3", "Kabir", "Researcher"),
];

interface Options {
  initial?: string;
  botId?: string;
  bots?: BotProfile[];
  disabled?: boolean;
  suggestion?: string | null;
  withEscape?: boolean;
  withLongPaste?: boolean;
  echo?: boolean;
}

function mount(options: Options = {}) {
  const changes = vi.fn<(value: string) => void>();
  const submit = vi.fn();
  const accept = vi.fn();
  const onEsc = vi.fn();
  const longPaste = vi.fn<(text: string) => void>();
  const [value, setValue] = createSignal(options.initial ?? "");
  const [botId, setBotId] = createSignal<string | undefined>(options.botId ?? "host");
  const [disabled, setDisabled] = createSignal(options.disabled ?? false);
  const [suggestion, setSuggestion] = createSignal<string | null>(options.suggestion ?? null);

  render(() => (
    <ComposerEditor
      botId={botId()}
      bots={options.bots ?? TEAM}
      value={value()}
      placeholder="Write to Meera"
      ariaLabel="Chat box"
      disabled={disabled()}
      suggestion={suggestion()}
      onAcceptSuggestion={accept}
      onEscape={options.withEscape === false ? undefined : onEsc}
      onLongPaste={options.withLongPaste === false ? undefined : longPaste}
      onSubmit={submit}
      onValueChange={(next) => {
        changes(next);
        if (options.echo !== false) setValue(next);
      }}
    />
  ));

  const box = screen.getByRole("textbox", { name: "Chat box" });
  return {
    box,
    changes,
    submit,
    accept,
    onEsc,
    longPaste,
    setValue,
    setBotId,
    setDisabled,
    setSuggestion,
  };
}

function caretToEnd(node: Node) {
  const range = document.createRange();
  range.selectNodeContents(node);
  range.collapse(false);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

async function typeInto(box: HTMLElement, text: string) {
  box.textContent = text;
  caretToEnd(box);
  await fireEvent.input(box);
}

function clipboard(text: string, files: unknown[] = []) {
  return {
    clipboardData: { files, getData: (kind: string) => (kind === "text/plain" ? text : "") },
  };
}

function picker() {
  return screen.queryByRole("listbox", { name: "Tag a coworker" });
}

afterEach(() => {
  setSendKey("enter");
});

describe("expandComposerMentions", () => {
  it("turns every stored tag into a plain @name", () => {
    expect(expandComposerMentions("Ask @[Asha](a1), then @[Ravi K](r2).")).toBe(
      "Ask @Asha, then @Ravi K.",
    );
  });

  it("leaves text without tags alone", () => {
    expect(expandComposerMentions("mail me@home.in [x](y) @[](z)")).toBe(
      "mail me@home.in [x](y) @[](z)",
    );
  });

  it("exposes the long-paste limit", () => {
    expect(LONG_PASTE_CHARS).toBe(5000);
  });
});

describe("ComposerEditor surface", () => {
  it("is an accessible multi-line text box inside the editor root", () => {
    const { box } = mount();
    expect(box).toHaveClass("composer-editor-surface");
    expect(box).toHaveAttribute("aria-multiline", "true");
    expect(box).toHaveAttribute("aria-disabled", "false");
    expect(box).toHaveAttribute("contenteditable", "true");
    expect(box).toHaveAttribute("tabindex", "0");
    expect(box).toHaveAttribute("spellcheck", "true");
    expect(box.parentElement).toHaveClass("composer-editor-root");
  });

  it("locks the box when disabled and unlocks when enabled again", async () => {
    const { box, setDisabled } = mount({ disabled: true });
    expect(box).toHaveAttribute("aria-disabled", "true");
    expect(box).toHaveAttribute("contenteditable", "false");
    expect(box).toHaveAttribute("tabindex", "-1");
    setDisabled(false);
    expect(box).toHaveAttribute("contenteditable", "true");
    expect(box).toHaveAttribute("tabindex", "0");
  });

  it("shows the placeholder only while the draft is empty", async () => {
    const { box, setValue } = mount();
    const hint = document.querySelector(".composer-editor-placeholder");
    expect(hint).toHaveTextContent("Write to Meera");
    expect(hint).toHaveAttribute("aria-hidden", "true");
    await typeInto(box, "hello");
    expect(document.querySelector(".composer-editor-placeholder")).toBeNull();
    setValue("");
    expect(document.querySelector(".composer-editor-placeholder")).toHaveTextContent(
      "Write to Meera",
    );
  });

  it("shows a suggestion with a Tab hint instead of the placeholder", () => {
    mount({ suggestion: "Send the invoice" });
    const hint = document.querySelector(".composer-editor-placeholder");
    expect(hint).not.toHaveTextContent("Write to Meera");
    const suggestion = hint?.querySelector(".composer-suggestion");
    expect(suggestion).toHaveTextContent("Send the invoice");
    const key = suggestion?.querySelector("kbd.composer-suggestion-key");
    expect(key).toHaveTextContent("Tab");
  });
});

describe("ComposerEditor value", () => {
  it("reports typed text", async () => {
    const { box, changes } = mount();
    await typeInto(box, "Namaste");
    expect(changes).toHaveBeenLastCalledWith("Namaste");
  });

  it("reports an empty string when the box is cleared", async () => {
    const { box, changes } = mount({ initial: "abc" });
    await typeInto(box, "");
    expect(changes).toHaveBeenLastCalledWith("");
  });

  it("reads browser line wrappers and breaks as newlines", async () => {
    const { box, changes } = mount();
    box.innerHTML = "one<div>two</div><p>three</p>four<br>five<b>six</b>";
    await fireEvent.input(box);
    expect(changes).toHaveBeenLastCalledWith("onetwo\nthree\nfour\nfivesix");
  });

  it("draws stored tags as chips with the agent's look", () => {
    const { box } = mount({ initial: "Hi @[Asha](a1) there" });
    const chip = within(box).getByLabelText("Coworker Asha");
    expect(chip).toHaveClass("composer-mention-token");
    // jsdom does not reflect contentEditable, so accept either the attribute or the property.
    expect(chip.getAttribute("contenteditable") ?? chip.contentEditable).toBe("false");
    expect(chip).toHaveAttribute("data-mention-id", "a1");
    expect(chip).toHaveAttribute("data-mention-name", "Asha");
    const avatar = chip.firstElementChild;
    expect(avatar).toHaveClass(
      "composer-mention-avatar",
      "bot-avatar-color-magenta",
      "composer-mention-shape-cloud",
    );
    expect(chip.lastElementChild).toHaveTextContent("Asha");
    expect(box.textContent).toBe("Hi Asha there");
  });

  it("shows a known agent's current name, not the name stored in the draft", async () => {
    const { box, changes } = mount({ initial: "@[Old Name](a1)" });
    const chip = within(box).getByLabelText("Coworker Asha");
    expect(chip).toHaveAttribute("data-mention-name", "Asha");
    expect(box.textContent).toBe("Asha");
    expect(within(box).queryByLabelText("Coworker Old Name")).toBeNull();
    box.append(document.createTextNode(" hi"));
    caretToEnd(box);
    await fireEvent.input(box);
    expect(changes).toHaveBeenLastCalledWith("@[Asha](a1) hi");
  });

  it("draws a gray blob chip for an agent it does not know", () => {
    const { box } = mount({ initial: "@[Ghost](zz9)" });
    const chip = within(box).getByLabelText("Coworker Ghost");
    expect(chip).toHaveAttribute("data-mention-id", "zz9");
    expect(chip.firstElementChild).toHaveClass(
      "bot-avatar-color-gray",
      "composer-mention-shape-blob",
    );
  });

  it("keeps chips in the stored form when more is typed", async () => {
    const { box, changes } = mount({ initial: "@[Ravi](r2)" });
    box.append(document.createTextNode(" please check"));
    caretToEnd(box);
    await fireEvent.input(box);
    expect(changes).toHaveBeenLastCalledWith("@[Ravi](r2) please check");
  });

  it("redraws when the parent replaces the draft", () => {
    const { box, setValue } = mount({ initial: "old" });
    setValue("new @[Kabir](k3)");
    expect(box.textContent).toBe("new Kabir");
    expect(within(box).getByLabelText("Coworker Kabir")).toBeInTheDocument();
  });

  it("does not redraw when the parent only echoes what was typed", async () => {
    const { box } = mount();
    const typed = document.createTextNode("draft");
    box.append(typed);
    caretToEnd(box);
    await fireEvent.input(box);
    expect(typed.isConnected).toBe(true);
  });

  it("redraws when the chat switches to another agent", async () => {
    const { box, setBotId } = mount({ echo: false });
    await typeInto(box, "unsent text");
    setBotId("r2");
    expect(box.textContent).toBe("");
  });
});

describe("ComposerEditor keys", () => {
  it("sends on Enter without touching the draft", async () => {
    const { box, changes, submit } = mount();
    await typeInto(box, "line a\nline b");
    changes.mockClear();
    await fireEvent.keyDown(box, { key: "Enter" });
    expect(submit).toHaveBeenCalledTimes(1);
    expect(changes).not.toHaveBeenCalled();
    expect(box.textContent).toBe("line a\nline b");
  });

  it("adds new lines on Shift+Enter instead of sending", async () => {
    const { box, changes, submit } = mount();
    await typeInto(box, "Total");
    await fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    caretToEnd(box);
    await fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(submit).not.toHaveBeenCalled();
    expect(changes).toHaveBeenLastCalledWith("Total\n\n");
    expect(box.textContent).toBe("Total\n\n");
  });

  it("adds a new line on Ctrl+Enter or Cmd+Enter with the default send key", async () => {
    const { box, changes, submit } = mount();
    await typeInto(box, "x");
    await fireEvent.keyDown(box, { key: "Enter", ctrlKey: true });
    caretToEnd(box);
    await fireEvent.keyDown(box, { key: "Enter", metaKey: true });
    expect(submit).not.toHaveBeenCalled();
    expect(changes).toHaveBeenLastCalledWith("x\n\n");
  });

  it("swaps the keys when the owner prefers Ctrl+Enter to send", async () => {
    setSendKey("ctrl-enter");
    const { box, changes, submit } = mount();
    await typeInto(box, "y");
    await fireEvent.keyDown(box, { key: "Enter" });
    expect(submit).not.toHaveBeenCalled();
    expect(changes).toHaveBeenLastCalledWith("y\n");
    await fireEvent.keyDown(box, { key: "Enter", ctrlKey: true });
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("puts a new line in place of selected text", async () => {
    const { box, changes } = mount();
    await typeInto(box, "abcdef");
    const range = document.createRange();
    const text = box.firstChild as Text;
    range.setStart(text, 2);
    range.setEnd(text, 4);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    await fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(changes).toHaveBeenLastCalledWith("ab\nef");
  });

  it("ignores Enter while an IME is composing", async () => {
    const { box, submit, changes } = mount();
    await typeInto(box, "ka");
    changes.mockClear();
    await fireEvent.compositionStart(box);
    await fireEvent.keyDown(box, { key: "Enter" });
    await fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(submit).not.toHaveBeenCalled();
    expect(changes).not.toHaveBeenCalled();
    await fireEvent.compositionEnd(box);
    await fireEvent.keyDown(box, { key: "Enter" });
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("ignores Enter that reports it is part of a composition", async () => {
    const { box, submit } = mount();
    await fireEvent.keyDown(box, { key: "Enter", isComposing: true });
    expect(submit).not.toHaveBeenCalled();
  });

  it("ends a stuck composition when the box loses focus", async () => {
    const { box, submit } = mount();
    await fireEvent.compositionStart(box);
    await fireEvent.blur(box);
    await fireEvent.keyDown(box, { key: "Enter" });
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("accepts the suggestion with Tab in an empty box", async () => {
    const { box, accept } = mount({ suggestion: "Yes, go ahead" });
    const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    box.dispatchEvent(event);
    expect(accept).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it("leaves Tab alone without a suggestion, with Shift, or with a draft", async () => {
    const { box, accept, setSuggestion } = mount();
    await fireEvent.keyDown(box, { key: "Tab" });
    expect(accept).not.toHaveBeenCalled();
    setSuggestion("Try this");
    await fireEvent.keyDown(box, { key: "Tab", shiftKey: true });
    expect(accept).not.toHaveBeenCalled();
    await typeInto(box, "typed");
    await fireEvent.keyDown(box, { key: "Tab" });
    expect(accept).not.toHaveBeenCalled();
  });

  it("passes Escape to the chat when no tag list is open", async () => {
    const { box, onEsc } = mount();
    await fireEvent.keyDown(box, { key: "Escape" });
    expect(onEsc).toHaveBeenCalledTimes(1);
  });

  it("does nothing on Escape when the chat gave no handler", async () => {
    const { box } = mount({ withEscape: false });
    expect(() => box.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))).not.toThrow();
  });
});

describe("ComposerEditor paste", () => {
  it("inserts plain text with every line ending turned into \\n", async () => {
    const { box, changes } = mount();
    caretToEnd(box);
    await fireEvent.paste(box, clipboard("a\r\nb\rc\nd"));
    expect(changes).toHaveBeenLastCalledWith("a\nb\nc\nd");
    expect(box.textContent).toBe("a\nb\nc\nd");
  });

  it("inserts at the caret inside existing text", async () => {
    const { box, changes } = mount();
    await typeInto(box, "Hello world");
    const range = document.createRange();
    range.setStart(box.firstChild as Text, 5);
    range.collapse(true);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    await fireEvent.paste(box, clipboard(","));
    expect(changes).toHaveBeenLastCalledWith("Hello, world");
  });

  it("appends at the end when the caret is outside the box", async () => {
    const { box, changes } = mount();
    await typeInto(box, "start");
    window.getSelection()?.removeAllRanges();
    await fireEvent.paste(box, clipboard(" end"));
    expect(changes).toHaveBeenLastCalledWith("start end");
  });

  it("prevents the browser's own paste", () => {
    const { box } = mount();
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.assign(event, clipboard("x"));
    box.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it("hands text over the limit to the chat instead of the box", async () => {
    const { box, changes, longPaste } = mount();
    caretToEnd(box);
    const big = `${"z".repeat(LONG_PASTE_CHARS)}\r\n`;
    await fireEvent.paste(box, clipboard(big));
    expect(longPaste).toHaveBeenCalledWith(`${"z".repeat(LONG_PASTE_CHARS)}\n`);
    expect(changes).not.toHaveBeenCalled();
    expect(box.textContent).toBe("");
  });

  it("inserts text exactly at the limit", async () => {
    const { box, changes, longPaste } = mount();
    caretToEnd(box);
    const exact = "q".repeat(LONG_PASTE_CHARS);
    await fireEvent.paste(box, clipboard(exact));
    expect(longPaste).not.toHaveBeenCalled();
    expect(changes).toHaveBeenLastCalledWith(exact);
  });

  it("inserts long text when the chat cannot take it as a file", async () => {
    const { box, changes } = mount({ withLongPaste: false });
    caretToEnd(box);
    const big = "w".repeat(LONG_PASTE_CHARS + 10);
    await fireEvent.paste(box, clipboard(big));
    expect(changes).toHaveBeenLastCalledWith(big);
  });

  it("ignores pastes that carry files, empty text, or a disabled box", async () => {
    const { box, changes, longPaste, setDisabled } = mount();
    caretToEnd(box);
    await fireEvent.paste(box, clipboard("caption", [new File(["x"], "a.png")]));
    await fireEvent.paste(box, clipboard(""));
    setDisabled(true);
    await fireEvent.paste(box, clipboard("blocked"));
    expect(changes).not.toHaveBeenCalled();
    expect(longPaste).not.toHaveBeenCalled();
    expect(box.textContent).toBe("");
  });
});

describe("ComposerEditor tagging", () => {
  function options() {
    const list = picker();
    if (!list) throw new Error("tag list is not open");
    return within(list).getAllByRole("option");
  }

  it("opens a tag list on @ listing every agent except the current one", async () => {
    const { box } = mount();
    await typeInto(box, "@");
    const list = picker();
    expect(list).toHaveClass("mention-picker");
    expect(box.closest(".composer-editor-root")?.contains(list)).toBe(false);
    const names = options().map((option) => option.querySelector("strong")?.textContent);
    expect(names).toEqual(["Asha", "Ravi", "Kabir"]);
    for (const option of options()) {
      expect(option).toHaveClass("mention-picker-option");
      expect(option).toHaveAttribute("type", "button");
      expect(option.lastElementChild).toHaveTextContent("Coworker");
    }
  });

  it("highlights the first option", async () => {
    const { box } = mount();
    await typeInto(box, "hey @");
    const [first, second] = options();
    expect(first).toHaveAttribute("aria-selected", "true");
    expect(first).toHaveClass("mention-picker-option-active");
    expect(second).toHaveAttribute("aria-selected", "false");
    expect(second).not.toHaveClass("mention-picker-option-active");
  });

  it("filters by name or role, ignoring case and spaces", async () => {
    const { box } = mount();
    await typeInto(box, "ask @ACC");
    expect(options().map((o) => o.querySelector("strong")?.textContent)).toEqual(["Ravi"]);
    await typeInto(box, "ask @kab ");
    expect(options().map((o) => o.querySelector("strong")?.textContent)).toEqual(["Kabir"]);
  });

  it("stays closed when nothing matches or the @ is inside a word", async () => {
    const { box } = mount();
    await typeInto(box, "@nobody");
    expect(picker()).toBeNull();
    await typeInto(box, "mail@a");
    expect(picker()).toBeNull();
    await typeInto(box, "@a\nb");
    expect(picker()).toBeNull();
  });

  it("does not offer the current agent", async () => {
    const { box } = mount();
    await typeInto(box, "@Meera");
    expect(picker()).toBeNull();
  });

  it("closes again once the caret leaves the tag", async () => {
    const { box } = mount();
    await typeInto(box, "@as");
    expect(picker()).not.toBeNull();
    await typeInto(box, "@as is done");
    expect(picker()).toBeNull();
  });

  it("re-checks the tag when the box is clicked", async () => {
    const { box } = mount({ initial: "say @ra" });
    expect(picker()).toBeNull();
    caretToEnd(box);
    await fireEvent.click(box);
    expect(options()).toHaveLength(1);
  });

  it("moves the highlight with the arrow keys, wrapping round", async () => {
    const { box } = mount();
    await typeInto(box, "@");
    await fireEvent.keyDown(box, { key: "ArrowUp" });
    expect(options()[2]).toHaveAttribute("aria-selected", "true");
    await fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(options()[0]).toHaveAttribute("aria-selected", "true");
    await fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(options()[1]).toHaveAttribute("aria-selected", "true");
  });

  it("follows the mouse highlight", async () => {
    const { box } = mount();
    await typeInto(box, "@");
    await fireEvent.mouseEnter(options()[2]);
    expect(options()[2]).toHaveAttribute("aria-selected", "true");
    expect(options()[0]).toHaveAttribute("aria-selected", "false");
  });

  it("puts the highlighted agent in as a chip on Enter, without sending", async () => {
    const { box, changes, submit } = mount();
    await typeInto(box, "Hi @");
    await fireEvent.keyDown(box, { key: "ArrowDown" });
    await fireEvent.keyDown(box, { key: "Enter" });
    expect(submit).not.toHaveBeenCalled();
    expect(changes).toHaveBeenLastCalledWith("Hi @[Ravi](r2) ");
    expect(within(box).getByLabelText("Coworker Ravi")).toHaveClass("composer-mention-token");
    expect(picker()).toBeNull();
    expect(document.activeElement).toBe(box);
  });

  it("puts the agent in on Tab instead of taking the suggestion", async () => {
    const { box, changes, accept } = mount({ suggestion: "unused" });
    await typeInto(box, "@as");
    await fireEvent.keyDown(box, { key: "Tab" });
    expect(accept).not.toHaveBeenCalled();
    expect(changes).toHaveBeenLastCalledWith("@[Asha](a1) ");
  });

  it("puts the clicked agent in", async () => {
    const { box, changes } = mount();
    await typeInto(box, "cc @");
    const target = options()[2];
    const down = new Event("pointerdown", { bubbles: true, cancelable: true });
    target.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    await fireEvent.click(target);
    expect(changes).toHaveBeenLastCalledWith("cc @[Kabir](k3) ");
  });

  it("adds a new line on Shift+Enter even while the list is open", async () => {
    const { box, changes } = mount();
    await typeInto(box, "@");
    await fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
    expect(changes).toHaveBeenLastCalledWith("@\n");
    expect(picker()).toBeNull();
  });

  it("closes the list on Escape without stopping the agent", async () => {
    const { box, onEsc } = mount();
    await typeInto(box, "@");
    await fireEvent.keyDown(box, { key: "Escape" });
    expect(picker()).toBeNull();
    expect(onEsc).not.toHaveBeenCalled();
    await fireEvent.keyDown(box, { key: "Escape" });
    expect(onEsc).toHaveBeenCalledTimes(1);
  });

  it("treats Escape as closing a tag even when no agent matches", async () => {
    const { box, onEsc } = mount();
    await typeInto(box, "@zzz");
    await fireEvent.keyDown(box, { key: "Escape" });
    expect(onEsc).not.toHaveBeenCalled();
  });

  it("sends normally on Enter when a tag matches nobody", async () => {
    const { box, submit } = mount();
    await typeInto(box, "@zzz");
    await fireEvent.keyDown(box, { key: "Enter" });
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it("closes the list shortly after the box loses focus", async () => {
    const { box } = mount();
    await typeInto(box, "@");
    await fireEvent.blur(box);
    expect(picker()).not.toBeNull();
    await waitFor(() => expect(picker()).toBeNull());
  });

  it("closes the list when the parent replaces the draft", async () => {
    const { box, setValue } = mount();
    await typeInto(box, "@");
    setValue("fresh");
    expect(picker()).toBeNull();
  });

  it("places the list above the box", async () => {
    const { box } = mount();
    box.getBoundingClientRect = () =>
      ({ top: 600, left: 40, width: 500, height: 50, bottom: 650, right: 540 }) as DOMRect;
    await typeInto(box, "@");
    const list = picker() as HTMLElement;
    expect(list.style.bottom).toBe(`${window.innerHeight - 600 + 10}px`);
    expect(list.style.left).toBe("40px");
    expect(list.style.width).toBe("536px");
    box.getBoundingClientRect = () =>
      ({ top: 600, left: 0, width: 900, height: 50, bottom: 650, right: 900 }) as DOMRect;
    await typeInto(box, "@a");
    expect((picker() as HTMLElement).style.width).toBe("720px");
  });
});
