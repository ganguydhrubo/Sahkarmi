import {
  createEffect,
  createMemo,
  createSignal,
  For,
  type JSX,
  on,
  onCleanup,
  onMount,
  Show,
  untrack,
} from "solid-js";
import { Portal } from "solid-js/web";
import { TAB_ICON } from "../components/HubTabs";
import { LogoMark } from "../components/Logo";
import type { CenterView } from "../components/Sidebar";
import { SponsoredPlace } from "../components/SponsoredPlace";
import { PLACE_ICON } from "../components/TopBar";
import { focusables, trapTab } from "../components/ui/Dialog";
import { FOUNDER, writeToFounder } from "../founder";
import { hubOf } from "../hubs";
import { loadHelpWords, t } from "../i18n";
import { holdTips } from "../onboarding";
import { noteLink } from "../usage-count";
import { searchStops, stopAnswers, stopLead, stopTitle } from "./find";
import { AIR, type Box, holeFor, placeCard, roundedPath, trimFor } from "./place";
import { CHAPTERS, type Stop, type StopAction, shownStops, stopForScreen } from "./stops";
import { tourWord } from "./tour-words";
import "./tour.css";

const LEFT_AT = "sahkarmi:tour-left-at";
const GLIDE_MS = 420;
const CLOSE_MS = 160;
const OPEN_MS = 260;
/** How long a screen may take to draw its part before the card says it is not there. */
const WAIT_MS = 2_500;
const SECONDS_A_STOP = 7;

export interface GuidedTourProps {
  view: CenterView;
  /** An open coworker's chat, not the page of cards. */
  inChat: boolean;
  /** Requests that wait for the owner; when one more comes the tour steps aside. */
  asking: number;
  /** What is done already of the getting-started list; its button is not shown. */
  done: Partial<Record<StopAction, boolean>>;
  /** Opens a stop's screen, without counting it as the owner's own visit. */
  onGo: (stop: Stop) => void;
  /** Back to the screen and the chat from before the tour. */
  onReturn: () => void;
  onAction: (action: StopAction) => void;
  onEnd: (result: "finished" | "skipped") => void;
}

function leftAt(): string | null {
  try {
    return window.localStorage.getItem(LEFT_AT);
  } catch {
    return null;
  }
}
function rememberLeft(id: string | null): void {
  try {
    if (id) window.localStorage.setItem(LEFT_AT, id);
    else window.localStorage.removeItem(LEFT_AT);
  } catch {
    // A convenience only.
  }
}

const isStill = () =>
  typeof window.matchMedia !== "function" ||
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isRtl = () => document.documentElement.dir === "rtl";
const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** The part to light: the first of the stop's parts that is drawn, then its tab or menu place. */
export function findPart(stop: Stop): { element: HTMLElement; first: boolean } | null {
  const hub = stop.view && stop.view !== "chat" ? hubOf(stop.view) : null;
  const all = [
    ...stop.targets,
    ...(stop.view ? [`[data-hub-tab="${stop.view}"]`] : []),
    ...(hub ? [`[data-hub="${hub}"]`] : []),
  ];
  for (const [index, selector] of all.entries()) {
    const drawn = [...document.querySelectorAll<HTMLElement>(selector)];
    // In a chat the newest is the one in front of the person.
    if (stop.newest) drawn.reverse();
    for (const element of drawn) {
      const box = element.getBoundingClientRect();
      if (box.width > 0 && box.height > 0) return { element, first: index === 0 };
    }
  }
  return null;
}

/** Whether the part stands inside the window and inside the list that scrolls it. */
function inSight(element: HTMLElement): boolean {
  const box = element.getBoundingClientRect();
  if (box.top < 0 || box.bottom > window.innerHeight || box.left < 0) return false;
  for (let up = element.parentElement; up; up = up.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(up).overflowY)) continue;
    const list = up.getBoundingClientRect();
    // A part taller than its list can only fill it.
    if (box.height > list.height) return box.top < list.bottom && box.bottom > list.top;
    return box.top >= list.top - 1 && box.bottom <= list.bottom + 1;
  }
  return true;
}

/** Scrolls without gliding; again when messages drawn on the way moved the part. */
export async function bringIntoSight(element: HTMLElement): Promise<void> {
  for (let look = 0; look < 4 && !inSight(element); look += 1) {
    element.scrollIntoView?.({ block: "center", inline: "nearest", behavior: "instant" });
    await sleep(40);
  }
}

function Icon(props: { stop: Stop }) {
  const path = () => {
    const view = props.stop.view;
    if (!view) return PLACE_ICON[props.stop.id === "support" ? "help" : "features"];
    if (view === "chat") return PLACE_ICON.coworker;
    return TAB_ICON[view] ?? PLACE_ICON[view] ?? PLACE_ICON[hubOf(view) ?? "features"];
  };
  return (
    <span class="tour-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={path()} />
      </svg>
    </span>
  );
}

/** Every part of the app under one light (A21). It never presses anything in the app itself. */
export function GuidedTour(props: GuidedTourProps) {
  // The answers' English words load with the tour, not with the first screen.
  void loadHelpWords();
  const stops = createMemo(shownStops);
  const [at, setAt] = createSignal(-1);
  const [aside, setAside] = createSignal(false);
  const [query, setQuery] = createSignal("");
  const [open, setOpen] = createSignal<string | null>(null);
  const [showMore, setShowMore] = createSignal(false);
  const [note, setNote] = createSignal<"later" | "missing" | null>(null);
  const [spot, setSpot] = createSignal<ReturnType<typeof placeCard> | null>(null);
  const [lit, setLit] = createSignal(false);
  /** The card has a seat already, so its next one is a glide and not a jump. */
  const [seated, setSeated] = createSignal(false);
  const startedOn = stopForScreen(props.view, props.inChat);
  const resume = leftAt();
  const cameFrom = document.activeElement;
  let hole: Box | null = null;
  /** Where the light is going: the card is seated for that, not for a place on the way. */
  let goal: Box | null = null;
  let radius = 12;
  let veil: SVGPathElement | undefined;
  let shade: SVGRadialGradientElement | undefined;
  let ring: HTMLElement | undefined;
  let card: HTMLElement | undefined;
  let frame = 0;
  let turn = 0;
  let gone = false;

  const stop = () => stops()[at()];
  const place = () => (at() < 0 ? "first" : at() >= stops().length ? "last" : "stop");
  const size = () => ({ width: window.innerWidth, height: window.innerHeight });

  const draw = (box: Box | null) => {
    hole = box;
    const { width, height } = size();
    const open = box && box.width > 0.5 && box.height > 0.5 ? box : null;
    veil?.setAttribute("d", `M0 0H${width}V${height}H0Z${open ? roundedPath(open, radius) : ""}`);
    // The veil is lighter near the lit part; with none its centre is off the window: evenly dark.
    shade?.setAttribute("cx", String(open ? open.left + open.width / 2 : width / 2));
    shade?.setAttribute("cy", String(open ? open.top + open.height / 2 : -2 * height));
    shade?.setAttribute("r", String(Math.max(width, height) * 0.85));
    if (ring && open) {
      ring.style.transform = `translate(${open.left}px, ${open.top}px)`;
      ring.style.width = `${open.width}px`;
      ring.style.height = `${open.height}px`;
      ring.style.borderRadius = `${radius}px`;
    }
    setLit(open !== null);
  };
  const point = (box: Box): Box => ({
    left: box.left + box.width / 2,
    top: box.top + box.height / 2,
    width: 0,
    height: 0,
  });
  /** Moves the hole; the one path is the only thing that changes on a frame. */
  const glide = (to: Box, ms: number, round = radius): Promise<void> => {
    cancelAnimationFrame(frame);
    const from = hole;
    const roundFrom = radius;
    if (!from || isStill()) {
      radius = round;
      draw(to);
      return Promise.resolve();
    }
    return new Promise((done) => {
      const start = performance.now();
      const step = (now: number) => {
        if (gone) return done();
        const part = Math.min(1, Math.max(0, (now - start) / ms));
        const eased = part === 1 ? 1 : 1 - 2 ** (-10 * part);
        const between = (a: number, b: number) => a + (b - a) * eased;
        radius = between(roundFrom, round);
        draw({
          left: between(from.left, to.left),
          top: between(from.top, to.top),
          width: between(from.width, to.width),
          height: between(from.height, to.height),
        });
        if (part < 1) frame = requestAnimationFrame(step);
        else done();
      };
      frame = requestAnimationFrame(step);
      // A window that draws no frames (minimised) must not hold the tour.
      setTimeout(done, ms + 200);
    });
  };

  const seat = () => {
    if (!card || !goal) return;
    card.style.maxHeight = "";
    setSpot(
      placeCard(goal, { width: card.offsetWidth, height: card.offsetHeight }, size(), isRtl()),
    );
  };
  const appear = (way: 1 | -1) => {
    const inside = card?.querySelector<HTMLElement>(".tour-in");
    if (typeof inside?.animate !== "function") return;
    const far = isStill() ? 0 : 8 * way * (isRtl() ? -1 : 1);
    inside.animate(
      [
        { opacity: 0, transform: `translateX(${far}px)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: isStill() ? 120 : 220, easing: "ease-out" },
    );
  };
  const focusCard = () =>
    queueMicrotask(() =>
      (card?.querySelector<HTMLElement>("[data-tour-focus]") ?? focusables(card)[0])?.focus({
        preventScroll: true,
      }),
    );

  const boxOf = (element: HTMLElement): Box => {
    const box = element.getBoundingClientRect();
    return { left: box.left, top: box.top, width: box.width, height: box.height };
  };
  /** What to light of a part, with the card as tall as it is now. */
  const lightOf = (element: HTMLElement): Box => {
    const box = holeFor(boxOf(element), size());
    if (!card) return box;
    const most = card.style.maxHeight;
    card.style.maxHeight = "";
    const own = { width: card.offsetWidth, height: card.offsetHeight };
    card.style.maxHeight = most;
    return trimFor(box, own, size());
  };
  const waitFor = async (wanted: Stop, mine: number, drawing: boolean) => {
    const until = Date.now() + WAIT_MS;
    let found = findPart(wanted);
    // The screen stands already: what is not there now has nothing to show.
    if (found && !drawing) return found;
    // The best part may come after its screen; a stand-in is taken only when it does not.
    while (!found?.first && Date.now() < until && mine === turn && !gone) {
      if (found && Date.now() > until - WAIT_MS + 900) break;
      await sleep(60);
      found = findPart(wanted);
    }
    return found;
  };

  const show = async (index: number, answer: string | null = null) => {
    const wanted = stops()[index];
    if (!wanted) return;
    turn += 1;
    const mine = turn;
    const before = stop();
    const way = index >= at() ? 1 : -1;
    const newScreen =
      Boolean(wanted.view) &&
      (before?.view !== wanted.view || before?.section !== wanted.section || at() < 0);
    if (newScreen) {
      if (hole) await glide(point(hole), CLOSE_MS);
      if (mine !== turn || gone) return;
      props.onGo(wanted);
    }
    setNote(null);
    setOpen(answer);
    setShowMore(answer !== null);
    setAt(index);
    rememberLeft(wanted.id);
    appear(way);
    focusCard();
    const found = await waitFor(wanted, mine, newScreen);
    if (mine !== turn || gone) return;
    if (!found) {
      setNote("missing");
      draw(null);
      setSpot(null);
      return;
    }
    if (wanted.needsData && !found.first) setNote("later");
    await bringIntoSight(found.element);
    if (mine !== turn || gone) return;
    const next = lightOf(found.element);
    const corner = Number.parseFloat(getComputedStyle(found.element).borderTopLeftRadius) || 8;
    const round = Math.min(corner + AIR, 22);
    if (newScreen || !hole) {
      radius = round;
      draw(point(next));
    }
    goal = next;
    seat();
    await glide(next, newScreen ? OPEN_MS : GLIDE_MS, round);
  };

  const go = (way: 1 | -1) => {
    const next = at() + way;
    if (next < 0) first();
    else if (next >= stops().length) last();
    else void show(next);
  };
  const away = () => {
    turn += 1;
    cancelAnimationFrame(frame);
    draw(null);
    setSpot(null);
    setNote(null);
  };
  const first = () => {
    away();
    setAt(-1);
    appear(-1);
    focusCard();
  };
  const last = () => {
    away();
    setAt(stops().length);
    rememberLeft(null);
    appear(1);
    focusCard();
  };
  const end = (result: "finished" | "skipped", back = true) => {
    if (gone) return;
    gone = true;
    if (back) {
      props.onReturn();
      requestAnimationFrame(() => {
        const to =
          cameFrom instanceof HTMLElement && cameFrom.isConnected && cameFrom !== document.body
            ? cameFrom
            : document.querySelector<HTMLElement>("[data-help-button]");
        to?.focus({ preventScroll: true });
      });
    }
    props.onEnd(result);
  };
  const leave = () => end(place() === "last" ? "finished" : "skipped");
  const act = (action: StopAction) => {
    end("skipped", false);
    props.onAction(action);
  };

  // An approval, a question or a sign-in came: the app's own words go first.
  createEffect(
    on(
      () => props.asking,
      (now, before) => {
        if (before === undefined || now <= before || untrack(aside)) return;
        away();
        setAside(true);
        props.onReturn();
      },
    ),
  );
  const goOn = () => {
    setAside(false);
    if (place() === "stop") void show(at());
    else focusCard();
  };

  const onKey = (event: KeyboardEvent) => {
    if (aside() || gone) return;
    // Nothing typed during the tour may reach the app under the veil.
    event.stopPropagation();
    if (trapTab(event, card)) return;
    const typing = event.target instanceof HTMLInputElement;
    const forward = isRtl() ? "ArrowLeft" : "ArrowRight";
    const back = isRtl() ? "ArrowRight" : "ArrowLeft";
    if (event.key === "Escape") {
      event.preventDefault();
      leave();
    } else if (!typing && event.key === forward && place() !== "last") {
      event.preventDefault();
      go(1);
    } else if (!typing && event.key === back && place() !== "first") {
      event.preventDefault();
      go(-1);
    } else if (!card?.contains(event.target as Node)) event.preventDefault();
  };

  onMount(() => {
    onCleanup(holdTips());
    draw(null);
    focusCard();
    window.addEventListener("keydown", onKey, true);
    /** The window or the part changed its size or place: the light goes with it. */
    const follow = () => {
      if (aside() || gone) return;
      const wanted = stop();
      const found = wanted && spot() ? findPart(wanted) : null;
      if (!found) return void draw(hole);
      const next = lightOf(found.element);
      const far = hole
        ? Math.abs(next.left - hole.left) +
          Math.abs(next.top - hole.top) +
          Math.abs(next.width - hole.width) +
          Math.abs(next.height - hole.height)
        : 0;
      if (far < 2) return;
      goal = next;
      seat();
      void glide(next, 200);
    };
    window.addEventListener("resize", follow);
    let busyUntil = 0;
    createEffect(
      on(at, () => {
        busyUntil = Date.now() + 900;
      }),
    );
    const watch = setInterval(() => {
      if (Date.now() > busyUntil) follow();
    }, 400);
    onCleanup(() => {
      gone = true;
      clearInterval(watch);
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", follow);
      window.removeEventListener("keydown", onKey, true);
    });
  });

  createEffect(() => {
    if (spot()) requestAnimationFrame(() => setSeated(spot() !== null));
    else setSeated(false);
  });
  // More text on the card: it finds its seat again.
  createEffect(
    on([showMore, open, note], () => queueMicrotask(() => place() === "stop" && seat()), {
      defer: true,
    }),
  );

  const links = () => (
    <div class="tour-links">
      <button type="button" onClick={() => void writeToFounder().catch(() => undefined)}>
        {t("founderWrite", { name: FOUNDER.name })}
      </button>
      <button
        type="button"
        onClick={() => {
          noteLink("telegram");
          void window.sahkarmi.openUrl?.("https://t.me/druboG")?.catch(() => undefined);
        }}
      >
        Telegram
      </button>
      <button
        type="button"
        onClick={() => {
          noteLink("discord");
          void window.sahkarmi
            .openUrl?.("https://discord.com/invite/unk83wqPUD")
            ?.catch(() => undefined);
        }}
      >
        Discord
      </button>
    </div>
  );

  const [searching, setSearching] = createSignal("");
  const hits = createMemo(() => searchStops(stops(), searching()));
  createEffect(() => setSearching(query().trim()));
  const indexOf = (id: string | null) => stops().findIndex((one) => one.id === id);

  const FirstCard = (): JSX.Element => (
    <>
      <header class="tour-hello">
        <LogoMark size={44} />
        <div>
          <h2 id="tour-title">{t("helpShowMeAround")}</h2>
          <p id="tour-body">
            {tourWord("lead", {
              min: String(Math.max(1, Math.round((stops().length * SECONDS_A_STOP) / 60))),
            })}
          </p>
        </div>
      </header>
      <div class="tour-ways">
        <button type="button" class="tour-main" data-tour-focus onClick={() => void show(0)}>
          {tourWord("start")}
        </button>
        <Show when={startedOn && indexOf(startedOn) > 0}>
          <button type="button" class="tour-side" onClick={() => void show(indexOf(startedOn))}>
            {tourWord("here", { name: stopTitle(stops()[indexOf(startedOn)]) })}
          </button>
        </Show>
        <Show when={resume && indexOf(resume) > 0 && resume !== startedOn}>
          <button type="button" class="tour-side" onClick={() => void show(indexOf(resume))}>
            {tourWord("resume", { n: String(indexOf(resume) + 1) })}
          </button>
        </Show>
      </div>
      <input
        type="search"
        class="tour-find"
        aria-label={tourWord("find")}
        placeholder={tourWord("find")}
        value={query()}
        onInput={(event) => setQuery(event.currentTarget.value)}
      />
      <div class="tour-list">
        <Show
          when={hits().length > 0}
          fallback={<p class="tour-quiet">{t("helpNoResults", { query: query().trim() })}</p>}
        >
          <For each={CHAPTERS.filter((one) => hits().some((hit) => hit.stop.chapter === one.id))}>
            {(chapter) => (
              <section>
                <h3>{t(chapter.label)}</h3>
                <ul>
                  <For each={hits().filter((hit) => hit.stop.chapter === chapter.id)}>
                    {(hit) => (
                      <li>
                        <button
                          type="button"
                          onClick={() => void show(indexOf(hit.stop.id), hit.question ?? null)}
                        >
                          <Icon stop={hit.stop} />
                          <span>{hit.label}</span>
                          <small aria-hidden="true">{indexOf(hit.stop.id) + 1}</small>
                        </button>
                      </li>
                    )}
                  </For>
                </ul>
              </section>
            )}
          </For>
        </Show>
        <SponsoredPlace place="help" />
      </div>
      <footer class="tour-foot">
        <button type="button" class="tour-quiet-button" onClick={leave}>
          {t("tourSkip")}
        </button>
        {links()}
      </footer>
    </>
  );

  const StopCard = (own: { stop: Stop }): JSX.Element => (
    <>
      <header class="tour-head">
        <Icon stop={own.stop} />
        <div>
          <div class="tour-stepline">
            <p class="tour-step">
              {t("tourStep", { current: String(at() + 1), total: String(stops().length) })}
              {" · "}
              {t(CHAPTERS.find((one) => one.id === own.stop.chapter)?.label ?? "hubWork")}
            </p>
            <button type="button" class="tour-quiet-button" onClick={first}>
              {tourWord("all")}
            </button>
          </div>
          <h2 id="tour-title">{stopTitle(own.stop)}</h2>
        </div>
      </header>
      <div class="tour-text">
        <p id="tour-body">{stopLead(own.stop)}</p>
        <Show when={note()}>{(which) => <p class="tour-note">{tourWord(which())}</p>}</Show>
        <Show when={own.stop.action && !props.done[own.stop.action] ? own.stop.action : null}>
          {(action) => (
            <button type="button" class="tour-side" onClick={() => act(action())}>
              {t(
                (
                  {
                    connect: "welcomeConnect",
                    task: "welcomeStart",
                    browser: "checkBrowser",
                    tools: "checkToolsAction",
                    routine: "checkWorkflowAction",
                  } as const
                )[action()],
              )}
            </button>
          )}
        </Show>
        <Show when={stopAnswers(own.stop).length > 0}>
          <button
            type="button"
            class="tour-more"
            aria-expanded={showMore()}
            onClick={() => setShowMore((shown) => !shown)}
          >
            {tourWord("more")}
          </button>
          <Show when={showMore()}>
            <div class="tour-answers">
              <For each={stopAnswers(own.stop)}>
                {(one) => (
                  <details
                    class="tour-answer"
                    open={open() === one.question || stopAnswers(own.stop).length === 1}
                    onToggle={seat}
                  >
                    <summary>{one.question}</summary>
                    <p>{one.answer}</p>
                  </details>
                )}
              </For>
            </div>
          </Show>
        </Show>
      </div>
      <footer class="tour-foot">
        <button type="button" class="tour-quiet-button" onClick={leave}>
          {t("tourSkip")}
        </button>

        <span class="tour-gap" />
        <Show when={at() > 0}>
          <button type="button" class="tour-side" onClick={() => go(-1)}>
            {t("tourBack")}
          </button>
        </Show>
        <button type="button" class="tour-main" data-tour-focus onClick={() => go(1)}>
          {at() === stops().length - 1 ? t("tourFinish") : t("tourNext")}
        </button>
      </footer>
      <p class="tour-keys">{tourWord("keys")}</p>
    </>
  );

  const LastCard = (): JSX.Element => (
    <>
      <svg class="tour-tick" viewBox="0 0 48 48" aria-hidden="true">
        {/* The tick draws itself: a window over it opens from its start to its end. */}
        <clipPath id="tour-tick-window">
          <rect width="48" height="48" />
        </clipPath>
        <circle cx="24" cy="24" r="22" />
        <path d="m15 24.5 6.5 6.5L34 18" clip-path="url(#tour-tick-window)" />
      </svg>
      <h2 id="tour-title">{tourWord("done")}</h2>
      <p id="tour-body">{tourWord("doneBody")}</p>
      <div class="tour-ways">
        <button type="button" class="tour-main" data-tour-focus onClick={() => act("task")}>
          {t("welcomeStart")}
        </button>
        <Show when={!props.done.connect}>
          <button type="button" class="tour-side" onClick={() => act("connect")}>
            {t("welcomeConnect")}
          </button>
        </Show>
        <button type="button" class="tour-side" onClick={leave}>
          {t("tourFinish")}
        </button>
      </div>
      {links()}
    </>
  );

  return (
    <Portal>
      <Show
        when={!aside()}
        fallback={
          <button type="button" class="tour-go-on" onClick={goOn}>
            {tourWord("goOn")}
          </button>
        }
      >
        {/* The veil takes every press; the app under it gets none. */}
        <div class="tour-veil" classList={{ "tour-lit": lit() }} aria-hidden="true">
          <svg aria-hidden="true">
            <defs>
              <radialGradient
                ref={(gradient) => (shade = gradient)}
                id="tour-shade"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0" stop-opacity=".5" />
                <stop offset=".35" stop-opacity=".64" />
                <stop offset="1" stop-opacity=".8" />
              </radialGradient>
            </defs>
            <path ref={(path) => (veil = path)} fill="url(#tour-shade)" fill-rule="evenodd" />
          </svg>
          <div ref={(element) => (ring = element)} class="tour-ring">
            <i />
          </div>
        </div>
        <section
          ref={(element) => (card = element)}
          class="tour-card"
          classList={{
            "tour-card-middle": !spot(),
            // Not shown at a wrong place first: it comes when its seat is known.
            "tour-card-wait": place() === "stop" && !spot() && note() !== "missing",
            "tour-card-seated": seated(),
            [`tour-card-${place()}`]: true,
          }}
          data-side={spot()?.side}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-title"
          aria-describedby="tour-body"
          style={
            spot()
              ? {
                  transform: `translate(${Math.round(spot()?.left ?? 0)}px, ${Math.round(spot()?.top ?? 0)}px)`,
                  "--tour-point-x": `${spot()?.pointX}px`,
                  "--tour-point-y": `${spot()?.pointY}px`,
                  "max-height": `${spot()?.room}px`,
                }
              : undefined
          }
        >
          <Show when={place() === "stop"}>
            <div class="tour-progress" aria-hidden="true">
              <b style={{ transform: `scaleX(${(at() + 1) / stops().length})` }} />
              <For each={CHAPTERS.slice(1)}>
                {(chapter) => (
                  <i
                    style={{
                      "inset-inline-start": `${(stops().findIndex((one) => one.chapter === chapter.id) / stops().length) * 100}%`,
                    }}
                  />
                )}
              </For>
            </div>
          </Show>
          <div class="sr-only" role="status">
            {place() === "stop"
              ? `${t("tourStep", { current: String(at() + 1), total: String(stops().length) })}. ${stopTitle(stop())}. ${stopLead(stop())}`
              : ""}
          </div>
          <div class="tour-in">
            <Show when={place() === "first"}>
              <FirstCard />
            </Show>
            <Show when={place() === "stop" ? stop() : null} keyed>
              {(one) => <StopCard stop={one} />}
            </Show>
            <Show when={place() === "last"}>
              <LastCard />
            </Show>
          </div>
        </section>
      </Show>
    </Portal>
  );
}
