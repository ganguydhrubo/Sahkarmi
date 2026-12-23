import { createSignal, For, Show } from "solid-js";
import { createStore } from "solid-js/store";
import type { AgentPromptQuestion } from "../../../shared/ipc";
import { frameWord } from "../frame-words";
import { t } from "../i18n";

const DEFAULT_CHOICE_HINT = "Pick whatever fits, or type your own.";

function letterFor(position: number): string {
  return String.fromCharCode(65 + position);
}

export function ChoiceCard(props: {
  title: string;
  hint?: string;
  choices: string[];
  customChoice?: string;
  pending?: boolean;
  onSubmit: (answer: string) => Promise<boolean>;
}) {
  const [text, setText] = createSignal("");
  const [typing, setTyping] = createSignal(false);
  let box: HTMLInputElement | undefined;

  const isCustom = (choice: string) =>
    props.customChoice !== undefined && choice === props.customChoice;

  const isMarked = (choice: string) =>
    isCustom(choice) ? typing() : !typing() && text() === choice;

  const pick = (choice: string) => {
    if (isCustom(choice)) {
      setText("");
      setTyping(true);
      box?.focus();
      return;
    }
    setTyping(false);
    setText(choice);
    void props.onSubmit(choice);
  };

  const sendTyped = () => {
    const answer = text().trim();
    if (!answer || props.pending) return;
    void props.onSubmit(answer);
  };

  return (
    <div class="choice-card">
      <div class="choice-card-heading">
        <strong>{props.title}</strong>
        <span>{props.hint ?? DEFAULT_CHOICE_HINT}</span>
      </div>
      <div class="choice-options" role="listbox" aria-label={props.title}>
        <For each={props.choices}>
          {(choice, position) => (
            <button
              type="button"
              role="option"
              class="choice-option"
              classList={{ "choice-option-selected": isMarked(choice) }}
              aria-selected={isMarked(choice) ? "true" : "false"}
              disabled={props.pending === true}
              onClick={() => pick(choice)}
            >
              <span class="choice-key">{letterFor(position())}</span>
              <span>{choice}</span>
            </button>
          )}
        </For>
      </div>
      <input
        ref={box}
        type="text"
        class="choice-input"
        placeholder={frameWord("own-answer")}
        aria-label={frameWord("own-answer")}
        value={text()}
        disabled={props.pending === true}
        onInput={(event) => {
          setTyping(true);
          setText(event.currentTarget.value);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          sendTyped();
        }}
      />
    </div>
  );
}

export function PromptCard(props: {
  questions: AgentPromptQuestion[];
  onSubmit: (answers: Record<string, string[]>) => Promise<boolean>;
}) {
  const [answers, setAnswers] = createStore<Record<string, string>>({});
  const [sending, setSending] = createSignal(false);

  const send = async () => {
    if (sending()) return;
    const collected: Record<string, string[]> = {};
    for (const question of props.questions) {
      const answer = (answers[question.id] ?? "").trim();
      if (!answer) return;
      collected[question.id] = [answer];
    }
    setSending(true);
    try {
      await props.onSubmit(collected);
    } finally {
      setSending(false);
    }
  };

  return (
    <section class="prompt-card" aria-label={frameWord("question")}>
      <For each={props.questions}>
        {(question) => (
          <div class="prompt-question">
            <strong>{question.question}</strong>
            <Show when={question.options && question.options.length > 0}>
              <div class="choice-options">
                <For each={question.options ?? []}>
                  {(option) => (
                    <button
                      type="button"
                      class="choice-option"
                      classList={{
                        "choice-option-selected": answers[question.id] === option.label,
                      }}
                      onClick={() => setAnswers(question.id, option.label)}
                    >
                      <span>{option.label}</span>
                      <small>{option.description}</small>
                    </button>
                  )}
                </For>
              </div>
            </Show>
            <input
              class="choice-input"
              type={question.isSecret ? "password" : "text"}
              placeholder={frameWord("type-answer")}
              aria-label={question.header}
              value={answers[question.id] ?? ""}
              onInput={(event) => setAnswers(question.id, event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                void send();
              }}
            />
          </div>
        )}
      </For>
      <button type="button" class="prompt-submit" disabled={sending()} onClick={() => void send()}>
        {sending() ? t("sending") : frameWord("send-answer")}
      </button>
    </section>
  );
}
