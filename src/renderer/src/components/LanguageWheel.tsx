import { createEffect, createMemo, createSignal, For, onCleanup, onMount } from "solid-js";
import { LANGUAGE_OPTIONS, t } from "../i18n";
import type { LanguageCode } from "../preferences";
import { AgentAvatar } from "./AgentAvatar";
import { LogoMark } from "./Logo";
import "./first-run.css";

const GREETINGS: Record<LanguageCode, string> = {
  en: "Hello",
  hi: "नमस्ते",
  bn: "নমস্কার",
  ar: "مرحبًا",
  de: "Hallo",
  es: "Hola",
  fr: "Bonjour",
  he: "שלום",
  it: "Ciao",
  ja: "こんにちは",
  ko: "안녕하세요",
  nl: "Hallo",
  pl: "Cześć",
  pt: "Olá",
  ru: "Привет",
  tr: "Merhaba",
  zh: "你好",
};
const TEAM = ["startup", "publisher", "mailer", "whatsapp", "outreach"] as const;

interface LanguageWheelProps {
  value: LanguageCode;
  onChange: (code: LanguageCode) => void;
  onContinue: () => void;
}

export function LanguageWheel(props: LanguageWheelProps) {
  const lowMemory =
    Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
  const [teamReady, setTeamReady] = createSignal(false);
  const [nod, setNod] = createSignal(false);
  const [greeting, setGreeting] = createSignal(0);
  createEffect(() => setGreeting(LANGUAGE_OPTIONS.findIndex((item) => item.code === props.value)));
  const selectedIndex = createMemo(() =>
    LANGUAGE_OPTIONS.findIndex((item) => item.code === props.value),
  );
  let list: HTMLFieldSetElement | undefined;
  let team: HTMLDivElement | undefined;
  let nodTimer: number | undefined;
  onMount(() => {
    let mounted = true;
    void Promise.all(
      Array.from(team?.querySelectorAll("img") ?? []).map((img) =>
        img.decode ? img.decode().catch(() => undefined) : Promise.resolve(),
      ),
    ).then(() => {
      if (mounted) setTeamReady(true);
    });
    onCleanup(() => {
      mounted = false;
    });
    const timer = window.setInterval(
      () => setGreeting((value) => (value + 1) % LANGUAGE_OPTIONS.length),
      2000,
    );
    onCleanup(() => window.clearInterval(timer));
    onCleanup(() => window.clearTimeout(nodTimer));
  });
  const select = (index: number) => {
    props.onChange(LANGUAGE_OPTIONS[index].code);
    setGreeting(index);
    setNod(false);
    requestAnimationFrame(() => setNod(true));
    window.clearTimeout(nodTimer);
    nodTimer = window.setTimeout(() => setNod(false), 330);
  };
  const choose = (index: number) => {
    const bounded = Math.max(0, Math.min(index, LANGUAGE_OPTIONS.length - 1));
    select(bounded);
    list?.querySelectorAll<HTMLButtonElement>("button")[bounded]?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const index = selectedIndex();
    const columns = window.matchMedia("(max-width: 640px)").matches ? 3 : 4;
    const next =
      event.key === "ArrowRight"
        ? index + 1
        : event.key === "ArrowLeft"
          ? index - 1
          : event.key === "ArrowDown"
            ? index + columns
            : event.key === "ArrowUp"
              ? index - columns
              : event.key === "Home"
                ? 0
                : event.key === "End"
                  ? LANGUAGE_OPTIONS.length - 1
                  : null;
    if (next !== null) {
      event.preventDefault();
      choose(next);
    }
    if (event.key === "Enter") {
      event.preventDefault();
      props.onContinue();
    }
  };
  const greetingCode = () => LANGUAGE_OPTIONS[greeting()]?.code ?? props.value;
  return (
    <section
      class="first-run-language"
      classList={{ "first-run-still": lowMemory }}
      aria-labelledby="language-wheel-title"
      dir={props.value === "ar" || props.value === "he" ? "rtl" : "ltr"}
    >
      <div class="first-run-brand">
        <LogoMark size={52} motion="turn" />
        <span>Sahkarmi</span>
      </div>
      <div
        ref={team}
        class="first-run-team"
        classList={{ "first-run-team-ready": teamReady(), "first-run-team-nod": nod() }}
        aria-hidden="true"
      >
        <For each={TEAM}>{(model) => <AgentAvatar model={model} />}</For>
      </div>
      <p
        class="first-run-greeting"
        lang={greetingCode()}
        dir={greetingCode() === "ar" || greetingCode() === "he" ? "rtl" : "ltr"}
      >
        {GREETINGS[greetingCode()]}
      </p>
      <h1 id="language-wheel-title">{t("startLanguagePick")}</h1>
      <fieldset
        ref={list}
        class="first-run-language-grid"
        aria-labelledby="language-wheel-title"
        onKeyDown={onKeyDown}
      >
        <For each={LANGUAGE_OPTIONS}>
          {(option, index) => (
            <button
              type="button"
              class="first-run-language-option"
              classList={{ "is-selected": props.value === option.code }}
              aria-pressed={props.value === option.code}
              lang={option.code}
              dir={option.code === "ar" || option.code === "he" ? "rtl" : "ltr"}
              onClick={() => select(index())}
            >
              <span>{option.label}</span>
              <small>{option.code.toUpperCase()}</small>
            </button>
          )}
        </For>
      </fieldset>
      <button
        type="button"
        class="first-run-primary language-wheel-continue"
        onClick={props.onContinue}
      >
        {t("startLanguageNext")}
      </button>
    </section>
  );
}
