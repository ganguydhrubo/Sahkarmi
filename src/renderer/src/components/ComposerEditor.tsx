import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { Portal } from "solid-js/web";
import type { BotProfile } from "../data";
import { frameWord } from "../frame-words";
import { t } from "../i18n";
import { sendKey } from "../preferences";
import { AgentAvatar } from "./AgentAvatar";

/** Pastes longer than this many characters go to `onLongPaste` instead of into the box. */
export const LONG_PASTE_CHARS = 5000;

const MARKER = /@\[([^\]]+)\]\(([^)]+)\)/g;
const TAG_BEFORE_CARET = /(?:^|\s)@([^@\n]{0,60})$/;
const BLUR_CLOSE_MS = 100;
const PICKER_GAP = 10;
const PICKER_EXTRA_WIDTH = 36;
const PICKER_MAX_WIDTH = 720;

/** Turns the stored draft into the text that is sent: `@[Name](id)` becomes `@Name`. */
export function expandComposerMentions(value: string): string {
  return value.replace(MARKER, (_match, name: string) => `@${name}`);
}

interface ComposerEditorProps {
  botId: string | undefined;
  bots: BotProfile[];
  value: string;
  placeholder: string;
  ariaLabel: string;
  disabled: boolean;
  onValueChange: (value: string) => void;
  onSubmit: () => void;
  suggestion?: string | null;
  onAcceptSuggestion?: () => void;
  onEscape?: () => void;
  onLongPaste?: (text: string) => void;
  /** "/" typed into an empty box: open the chat commands instead of writing the slash. */
  onSlash?: () => void;
}

/** An open `@` tag: the query typed after it and where it sits, as text offsets in the box. */
interface OpenTag {
  query: string;
  from: number;
  to: number;
}

interface PickerPlace {
  bottom: number;
  left: number;
  width: number;
}

function isChip(node: Node): node is HTMLElement {
  return node instanceof HTMLElement && node.hasAttribute("data-mention-id");
}

function makeChip(id: string, name: string, bot: BotProfile | undefined): HTMLSpanElement {
  const chip = document.createElement("span");
  chip.className = "composer-mention-token";
  chip.setAttribute("contenteditable", "false");
  chip.dataset.mentionId = id;
  chip.dataset.mentionName = name;
  chip.setAttribute("aria-label", `${t("boardFilterCoworker")} ${name}`);
  const avatar = document.createElement("span");
  const color = bot?.avatarColor ?? "gray";
  const shape = bot?.avatarShape ?? "blob";
  avatar.className = `composer-mention-avatar bot-avatar-color-${color} composer-mention-shape-${shape}`;
  const label = document.createElement("span");
  label.textContent = name;
  chip.append(avatar, label);
  return chip;
}

/** Builds the surface's nodes from the stored draft. */
function draftToNodes(value: string, bots: BotProfile[]): Node[] {
  const nodes: Node[] = [];
  let cursor = 0;
  for (const match of value.matchAll(MARKER)) {
    const at = match.index ?? 0;
    if (at > cursor) nodes.push(document.createTextNode(value.slice(cursor, at)));
    const [, name, id] = match;
    const bot = bots.find((candidate) => candidate.id === id);
    nodes.push(makeChip(id, bot?.name ?? name, bot));
    cursor = at + match[0].length;
  }
  if (cursor < value.length) nodes.push(document.createTextNode(value.slice(cursor)));
  return nodes;
}

/** Reads nodes back into the stored draft form. */
function nodesToDraft(parent: Node): string {
  let out = "";
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      out += node.textContent ?? "";
    } else if (isChip(node)) {
      out += `@[${node.dataset.mentionName ?? ""}](${node.dataset.mentionId ?? ""})`;
    } else if (node instanceof HTMLElement) {
      const tag = node.tagName;
      if (tag === "BR") out += "\n";
      else if (tag === "DIV" || tag === "P") out += `${nodesToDraft(node)}\n`;
      else out += nodesToDraft(node);
    }
  }
  return out;
}

/** Finds a DOM position for a text offset; chips are whole, so an offset inside one lands before it. */
function positionAt(root: Node, offset: number): [Node, number] {
  let left = offset;
  const walk = (parent: Node): [Node, number] | null => {
    const children = Array.from(parent.childNodes);
    for (let index = 0; index < children.length; index++) {
      const node = children[index];
      const length = node.textContent?.length ?? 0;
      if (node.nodeType === Node.TEXT_NODE) {
        if (left <= length) return [node, left];
        left -= length;
      } else if (isChip(node)) {
        if (left < length) return [parent, index];
        left -= length;
      } else {
        const inner = walk(node);
        if (inner) return inner;
      }
    }
    return null;
  };
  return walk(root) ?? [root, root.childNodes.length];
}

function placeCaret(node: Node, offset: number) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.setStart(node, offset);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

export function ComposerEditor(props: ComposerEditorProps) {
  let surface: HTMLDivElement | undefined;
  let composing = false;
  let lastReported: string | null = null;
  let shownBotId: string | undefined;
  let drawn = false;
  let blurTimer: ReturnType<typeof setTimeout> | undefined;

  const [tag, setTag] = createSignal<OpenTag | null>(null);
  const [active, setActive] = createSignal(0);
  const [place, setPlace] = createSignal<PickerPlace>({ bottom: 0, left: 0, width: 0 });

  const choices = createMemo(() => {
    const open = tag();
    if (!open) return [];
    const query = open.query.trim().toLowerCase();
    return props.bots.filter(
      (bot) =>
        bot.id !== props.botId &&
        (!query || `${bot.name} ${bot.role}`.toLowerCase().includes(query)),
    );
  });
  const pickerShown = () => tag() !== null && choices().length > 0;
  const activeIndex = () => {
    const count = choices().length;
    return count ? ((active() % count) + count) % count : 0;
  };

  onCleanup(() => clearTimeout(blurTimer));

  createEffect(() => {
    const value = props.value;
    const botId = props.botId;
    if (!surface) return;
    if (drawn && botId === shownBotId && value === lastReported) return;
    drawn = true;
    shownBotId = botId;
    lastReported = null;
    surface.replaceChildren(...draftToNodes(value, props.bots));
    setTag(null);
  });

  function report() {
    if (!surface) return;
    const draft = surface.textContent === "" ? "" : nodesToDraft(surface);
    lastReported = draft;
    props.onValueChange(draft);
  }

  function caretOffset(): number | null {
    const selection = window.getSelection();
    const anchor = selection?.anchorNode;
    if (!surface || !selection || !anchor || !surface.contains(anchor)) return null;
    const range = document.createRange();
    range.setStart(surface, 0);
    range.setEnd(anchor, selection.anchorOffset);
    return range.toString().length;
  }

  function detectTag() {
    if (!surface) return;
    const to = caretOffset();
    if (to === null) return setTag(null);
    const before = (surface.textContent ?? "").slice(0, to);
    const found = TAG_BEFORE_CARET.exec(before);
    if (!found) return setTag(null);
    const query = found[1];
    const rect = surface.getBoundingClientRect();
    setPlace({
      bottom: window.innerHeight - rect.top + PICKER_GAP,
      left: rect.left,
      width: Math.min(PICKER_MAX_WIDTH, rect.width + PICKER_EXTRA_WIDTH),
    });
    setTag({ query, from: to - query.length - 1, to });
    setActive(0);
  }

  /** The current selection if it is inside the box, else a caret at the very end. */
  function editRange(): Range | null {
    if (!surface) return null;
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0);
      if (surface.contains(range.startContainer) && surface.contains(range.endContainer)) {
        return range;
      }
    }
    const range = document.createRange();
    range.selectNodeContents(surface);
    range.collapse(false);
    return range;
  }

  function insertText(text: string) {
    const range = editRange();
    if (!range || !surface) return;
    range.deleteContents();
    const { startContainer, startOffset } = range;
    if (startContainer.nodeType === Node.TEXT_NODE) {
      (startContainer as Text).insertData(startOffset, text);
      placeCaret(startContainer, startOffset + text.length);
    } else {
      const node = document.createTextNode(text);
      range.insertNode(node);
      placeCaret(node, text.length);
    }
    report();
    detectTag();
  }

  function insertNewline() {
    insertText("\n");
    if (surface) surface.scrollTop = surface.scrollHeight;
  }

  function chooseAgent(bot: BotProfile) {
    const open = tag();
    if (!surface || !open) return;
    const range = document.createRange();
    const [startNode, startOffset] = positionAt(surface, open.from);
    const [endNode, endOffset] = positionAt(surface, open.to);
    range.setStart(startNode, startOffset);
    range.setEnd(endNode, endOffset);
    range.deleteContents();
    const space = document.createTextNode(" ");
    range.insertNode(space);
    range.insertNode(makeChip(bot.id, bot.name, bot));
    placeCaret(space, 1);
    setTag(null);
    report();
    surface.focus();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter" && (composing || event.isComposing)) return;

    // "/" as the first character opens the chat commands; an IME composition never does.
    if (
      event.key === "/" &&
      props.onSlash &&
      !composing &&
      !event.isComposing &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      props.value.trim() === ""
    ) {
      event.preventDefault();
      props.onSlash();
      return;
    }

    if (pickerShown()) {
      const count = choices().length;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive((activeIndex() + 1) % count);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive((activeIndex() - 1 + count) % count);
        return;
      }
      if ((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") {
        event.preventDefault();
        chooseAgent(choices()[activeIndex()]);
        return;
      }
    }

    if (event.key === "Tab") {
      if (!event.shiftKey && !tag() && props.suggestion && !props.value) {
        event.preventDefault();
        props.onAcceptSuggestion?.();
      }
      return;
    }

    if (event.key === "Escape") {
      if (tag()) {
        event.preventDefault();
        setTag(null);
      } else {
        props.onEscape?.();
      }
      return;
    }

    if (event.key !== "Enter") return;
    event.preventDefault();
    if (event.shiftKey) {
      insertNewline();
      return;
    }
    const withModifier = event.ctrlKey || event.metaKey;
    const sends = sendKey() === "ctrl-enter" ? withModifier : !withModifier;
    if (sends) props.onSubmit();
    else insertNewline();
  }

  function onPaste(event: ClipboardEvent) {
    event.preventDefault();
    if (props.disabled) return;
    const data = event.clipboardData;
    if (!data || (data.files && data.files.length > 0)) return;
    const text = data.getData("text/plain").replace(/\r\n?/g, "\n");
    if (!text) return;
    if (text.length > LONG_PASTE_CHARS && props.onLongPaste) {
      props.onLongPaste(text);
      return;
    }
    insertText(text);
  }

  function onBlur() {
    composing = false;
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => setTag(null), BLUR_CLOSE_MS);
  }

  return (
    <div class="composer-editor-root">
      <Show when={!props.value}>
        <span class="composer-editor-placeholder" aria-hidden="true">
          <Show when={props.suggestion} fallback={props.placeholder}>
            {(text) => (
              <span class="composer-suggestion">
                <span class="composer-suggestion-text">{text()}</span>
                <kbd class="composer-suggestion-key">Tab</kbd>
              </span>
            )}
          </Show>
        </span>
      </Show>
      {/* biome-ignore lint/a11y/useSemanticElements: a textarea cannot hold the inline agent chips. */}
      <div
        ref={surface}
        class="composer-editor-surface"
        role="textbox"
        aria-label={props.ariaLabel}
        aria-multiline="true"
        aria-disabled={props.disabled ? "true" : "false"}
        contenteditable={props.disabled ? "false" : "true"}
        tabIndex={props.disabled ? -1 : 0}
        spellcheck={true}
        onInput={() => {
          report();
          detectTag();
        }}
        onClick={() => detectTag()}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onBlur={onBlur}
        onCompositionStart={() => {
          composing = true;
        }}
        onCompositionEnd={() => {
          composing = false;
        }}
      />
      <Show when={pickerShown()}>
        <Portal>
          <div
            class="mention-picker"
            role="listbox"
            aria-label={frameWord("tag")}
            style={{
              bottom: `${place().bottom}px`,
              left: `${place().left}px`,
              width: `${place().width}px`,
            }}
          >
            <For each={choices()}>
              {(bot, index) => (
                <button
                  type="button"
                  role="option"
                  class="mention-picker-option"
                  classList={{ "mention-picker-option-active": index() === activeIndex() }}
                  aria-selected={index() === activeIndex() ? "true" : "false"}
                  onPointerDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActive(index())}
                  onClick={() => chooseAgent(bot)}
                >
                  <AgentAvatar bot={bot} />
                  <strong>{bot.name}</strong>
                  <span>{t("boardFilterCoworker")}</span>
                </button>
              )}
            </For>
          </div>
        </Portal>
      </Show>
    </div>
  );
}
