import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  Show,
  untrack,
} from "solid-js";
import { lightLook } from "../../light-way";
import { dismissalKey, type SeasonPhase, seasonPhaseFor, seasonTime } from "./calendar";
import type { SeasonBannerProps } from "./index";
import { countdown, locale, messages, numberLocale } from "./season-strings";
import { snow } from "./snow";
import { Hills, Lights, Santa, Snowman } from "./Winter";
import "./season.css";

const systemNow = () => new Date();
function dismissed() {
  try {
    return localStorage.getItem(dismissalKey) === "1";
  } catch {
    return false;
  }
}
function lowPower() {
  const gb = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return (gb !== undefined && gb <= 4) || navigator.hardwareConcurrency <= 4;
}

export default function SeasonBanner(props: SeasonBannerProps) {
  const [closed, setClosed] = createSignal(dismissed());
  const close = () => {
    try {
      localStorage.setItem(dismissalKey, "1");
    } catch {
      /* memory only if storage is blocked */
    }
    setClosed(true);
    props.onClose?.();
  };
  return (
    <Show when={props.enabled !== false && props.visible && !closed()}>
      <CalendarBanner {...props} dismiss={close} />
    </Show>
  );
}

function CalendarBanner(props: SeasonBannerProps & { dismiss: () => void }) {
  const [date, setDate] = createSignal((props.now ?? systemNow)());
  const phase = createMemo(() => seasonPhaseFor(date()));
  const [awake, setAwake] = createSignal(false);
  createEffect(() => {
    if (!awake() || !phase()) return;
    const now = props.now ?? systemNow;
    const next = seasonTime(date()).next;
    const id = window.setTimeout(() => setDate(now()), next);
    onCleanup(() => window.clearTimeout(id));
  });
  return (
    <Show when={phase()}>
      {(value) => (
        <Scene
          {...props}
          date={date()}
          phase={value()}
          wake={(running) => {
            if (running) setDate((props.now ?? systemNow)());
            setAwake(running);
          }}
        />
      )}
    </Show>
  );
}

type SceneProps = SeasonBannerProps & {
  date: Date;
  phase: SeasonPhase;
  dismiss: () => void;
  wake: (value: boolean) => void;
};
function Scene(props: SceneProps) {
  let root!: HTMLDivElement;
  const [paused, setPaused] = createSignal(true);
  const [systemStill, setSystemStill] = createSignal(false);
  const [tipping, tip] = createSignal(false);
  const [jumping, jump] = createSignal(false);
  // The light way's light look keeps the scene still, like the system's reduce-motion.
  const still = () => props.reducedMotion === true || systemStill() || lightLook();
  const lite = () => (typeof props.lite === "boolean" ? props.lite : lowPower());
  const lang = createMemo(() => locale(props.lang));
  const copy = createMemo(() => messages[lang()]);
  const fmt = createMemo(() => new Intl.NumberFormat(numberLocale(lang()), { useGrouping: false }));
  const number = (n: number) => fmt().format(n);
  const time = createMemo(() => seasonTime(props.date));
  const party = createMemo(() => props.phase === "newyear");
  const counting = createMemo(() => props.phase === "countdown");
  const title = createMemo(() => copy()[counting() ? 2 : party() ? 4 : 0]);
  const year = () => number(2027);
  const label = createMemo(() =>
    counting()
      ? countdown(lang(), time().days, time().hours, time().minutes).replace(
          "#",
          number(time().days),
        )
      : copy()[party() ? 5 : 1],
  );
  const sign = () => (party() ? year() : counting() ? number(time().days) : "");
  let puff = () => {};
  let copyBox: HTMLDivElement | undefined;
  onMount(() => {
    // The banner grows with its words (reviewer, 20 Dec): a longer line (German, Bangla, a
    // narrow window) raised the header instead of running into the snow.
    const fit = () => {
      const header = root.parentElement;
      if (!header || !copyBox) return;
      if (header.style.minHeight) header.style.minHeight = "";
      const share = copyBox.clientHeight / Math.max(1, root.clientHeight);
      if (copyBox.scrollHeight > copyBox.clientHeight + 1 && share > 0) {
        header.style.minHeight = `${Math.ceil(copyBox.scrollHeight / share) + 4}px`;
      }
    };
    const sizes = window.ResizeObserver ? new ResizeObserver(() => fit()) : undefined;
    sizes?.observe(root);
    if (copyBox) sizes?.observe(copyBox);
    // The observer answers once by itself when the page is laid out; asking now would lay out
    // the whole new Home an extra time (A7).
    if (!sizes) fit();
    onCleanup(() => sizes?.disconnect());
    let onScreen = !window.IntersectionObserver;
    let blurred = false,
      grace: number | undefined;
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const change = () => setSystemStill(motion?.matches ?? false);
    change();
    motion?.addEventListener("change", change);
    const sync = () => {
      const visible = onScreen && !document.hidden;
      window.clearTimeout(grace);
      const waiting = visible && !document.hasFocus();
      if (!waiting) blurred = false;
      if (waiting && !blurred)
        grace = window.setTimeout(() => {
          blurred = true;
          sync();
        }, 10000);
      const run = visible && !blurred;
      setPaused(!run);
      props.wake(run);
    };
    const observation = window.IntersectionObserver
      ? new IntersectionObserver((entries) => {
          onScreen = entries[entries.length - 1].isIntersecting;
          sync();
        })
      : undefined;
    observation?.observe(root);
    window.addEventListener("focus", sync);
    window.addEventListener("blur", sync);
    document.addEventListener("visibilitychange", sync);
    sync();
    onCleanup(() => {
      observation?.disconnect();
      window.clearTimeout(grace);
      motion?.removeEventListener("change", change);
      window.removeEventListener("focus", sync);
      window.removeEventListener("blur", sync);
      document.removeEventListener("visibilitychange", sync);
    });
  });
  createEffect(() => {
    const engine = snow(root, lite(), still(), party());
    puff = () => engine?.puff();
    createEffect(() => {
      if (paused()) engine?.pause();
      else engine?.start();
    });
    onCleanup(() => engine?.pause());
  });
  function move(event: PointerEvent) {
    if (still() || paused()) return;
    const box = root.getBoundingClientRect();
    const rel = (event.clientX - box.left) / box.width;
    const x = props.dir === "rtl" ? 1 - rel : rel;
    const y = (event.clientY - box.top) / box.height;
    tip(Math.hypot((x - 0.818) * box.width, (y - 0.59) * box.height) < box.height * 0.51);
    if (!lite()) {
      root.style.setProperty("--drift", `${((x - 0.5) * 10).toFixed(1)}px`);
      root.style.setProperty("--lift", `${((y - 0.5) * 5).toFixed(1)}px`);
    }
  }
  function reset() {
    tip(false);
    root.style.removeProperty("--drift");
    root.style.removeProperty("--lift");
  }
  function bounce() {
    if (!still() && !paused() && !untrack(jumping)) {
      jump(true);
      puff();
    }
  }
  return (
    <div
      ref={root}
      class="sb-scene"
      dir={props.dir}
      lang={lang()}
      data-phase={props.phase}
      data-night={time().night}
      data-paused={paused()}
      data-still={still()}
      data-lite={lite()}
      onPointerMove={move}
      onPointerLeave={reset}
    >
      <div class="sb-land" aria-hidden="true" inert>
        <div class="sb-night" />
        <div class="sb-orbit" />
        <div class="sb-stars" />
        <Hills />
        <Show when={props.picture}>
          <div class="sb-picture">{props.picture}</div>
        </Show>
        <Santa peek />
        <Hills front />
        <Lights />
        <Show when={party() && lite()}>
          <div class="sb-blooms">
            <i />
            <i />
            <i />
          </div>
        </Show>
        <canvas />
        <Santa />
        <div class="sb-bank" />
      </div>
      <div
        class="sb-friend"
        aria-hidden="true"
        data-tip={tipping()}
        data-jump={jumping()}
        onPointerUp={bounce}
        onAnimationEnd={(e) => {
          if (e.animationName === "sb-jump") jump(false);
        }}
      >
        <Snowman sign={sign()} party={party()} />
      </div>
      <div ref={copyBox} class="sb-copy">
        <h1 id="season-title" class="sb-title" aria-label={title().replace("#", year())}>
          <span aria-hidden="true">
            {title().split("#")[0]}
            <Show when={title().includes("#")}>
              <bdi class="sb-year" data-party={party()}>
                <Show when={party() && !still()}>
                  <span>{number(2026)}</span>
                </Show>
                <b>{year()}</b>
              </bdi>
              {title().split("#")[1]}
            </Show>
          </span>
          <span class="sb-cap" aria-hidden="true">
            {title().replace("#", year())}
          </span>
        </h1>
        <p class="sb-line" classList={{ "sb-count": counting() }}>
          <Show when={label()} keyed>
            {(value) => <span>{value}</span>}
          </Show>
        </p>
        <Show when={props.note}>
          <p class="sb-note" title={props.note}>
            {props.note}
          </p>
        </Show>
      </div>
      <button class="sb-close" type="button" aria-label={copy()[6]} onClick={props.dismiss}>
        <svg aria-hidden="true" viewBox="0 0 20 20" width="17" height="17">
          <path
            d="M5 5l10 10M15 5L5 15"
            fill="none"
            stroke="currentColor"
            stroke-linecap="round"
            stroke-width="2"
          />
        </svg>
      </button>
    </div>
  );
}
