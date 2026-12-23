import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { providerForModel } from "../../../shared/ipc";
import {
  type HeadsUpItem,
  type HeadsUpKind,
  headsUpItems,
  hiddenToday,
  hideToday,
  jobsTonight,
  lateTwice,
  signedOutJobs,
} from "../heads-up";
import { t } from "../i18n";
import { language } from "../preferences";

const TEXT: Record<HeadsUpKind, { line: string; tip: string; action: string }> = {
  disk: { line: "headsDisk", tip: "headsDiskTip", action: "headsDiskDo" },
  limit: { line: "headsLimit", tip: "headsLimitTip", action: "headsLimitDo" },
  device: { line: "headsDevice", tip: "headsDeviceTip", action: "headsDeviceDo" },
  signin: { line: "headsSignin", tip: "headsSigninTip", action: "headsSigninDo" },
  late: { line: "headsLate", tip: "headsLateTip", action: "headsLateDo" },
  rest: { line: "headsRest", tip: "headsRestTip", action: "headsLimitDo" },
};

/** The resting time as the owner's clock shows it. */
function shownValues(item: HeadsUpItem): Record<string, string> {
  if (!item.values.until) return item.values;
  const time = new Intl.DateTimeFormat(language(), { hour: "numeric", minute: "2-digit" }).format(
    new Date(item.values.until),
  );
  return { ...item.values, time };
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Home: up to two warnings about a problem the owner can still avoid, each with the
 * recommended thing to do. Reads only what this PC already knows; quiet when all is well.
 */
export function HeadsUp(props: { onOpen: (kind: HeadsUpKind) => void }) {
  const [items, setItems] = createSignal<HeadsUpItem[]>([]);
  const [tonight, setTonight] = createSignal(0);
  let alive = true;

  async function read() {
    const api = window.sahkarmi;
    if (!api) return;
    // Each reading may fail on its own (an older build, a switched-off feature): the others still count.
    const [disk, usage, devices, status, accounts, schedules, routines, bots] = await Promise.all([
      Promise.resolve(api.maintenance?.diskFree?.()).catch(() => null),
      Promise.resolve(api.usage?.overview?.()).catch(() => null),
      Promise.resolve(api.devices?.state?.()).catch(() => null),
      Promise.resolve(api.agent?.getStatus?.()).catch(() => null),
      Promise.resolve(api.aiAccounts?.list?.()).catch(() => null),
      Promise.resolve(api.schedules?.list?.()).catch(() => null),
      Promise.resolve(api.routines?.list?.()).catch(() => null),
      Promise.resolve(api.agent?.listBots?.()).catch(() => null),
    ]);
    if (!alive) return;
    const resting = [
      ...(status?.providers ?? []).flatMap((provider) =>
        provider.limitedUntil ? [{ provider: provider.id, until: provider.limitedUntil }] : [],
      ),
      ...Object.entries(accounts?.providers ?? {}).flatMap(([provider, state]) =>
        state.accounts.some((account) => account.active && account.restingUntil)
          ? state.accounts
              .filter((account) => account.active && account.restingUntil)
              .map((account) => ({ provider, until: account.restingUntil as string }))
          : [],
      ),
    ];
    setTonight(jobsTonight([...(schedules ?? []), ...(routines?.routines ?? [])]));
    setItems(
      headsUpItems(
        {
          disk: disk ?? null,
          providers: usage?.providers ?? [],
          deviceProblems: (devices?.devices ?? [])
            .filter((device) => device.problem)
            .map((device) => device.name),
          resting,
          signedOut: signedOutJobs(
            (status?.providers ?? [])
              .filter((provider) => provider.state === "sign-in-required")
              .map((provider) => provider.id),
            schedules ?? [],
            (botId) => {
              const bot = bots?.find((item) => item.id === botId);
              return bot ? providerForModel(bot.model) : null;
            },
          ),
          late: lateTwice(schedules ?? [], storage()),
        },
        hiddenToday(today(), storage()),
      ),
    );
  }

  onMount(() => {
    // After Home has drawn: this is never worth delaying the first paint for.
    const first = window.setTimeout(() => void read(), 1_500);
    const again = window.setInterval(() => void read(), 10 * 60_000);
    onCleanup(() => {
      alive = false;
      window.clearTimeout(first);
      window.clearInterval(again);
    });
  });

  /** The same job at its new time; the old one goes only when the new one is saved. */
  async function move(item: HeadsUpItem): Promise<void> {
    const to = item.move;
    const api = window.sahkarmi.schedules;
    const task = (await api.list()).find((entry) => entry.id === to?.scheduleId);
    if (!to || !task || !("time" in task.cadence)) return;
    await api.create({
      botId: task.botId,
      text: task.text,
      cadence: { ...task.cadence, time: to.time },
      ...(task.sendResultToPhone ? { sendResultToPhone: true } : {}),
    });
    await api.delete(task.id);
    setItems((current) => current.filter((entry) => entry.id !== item.id));
  }

  function hide(item: HeadsUpItem) {
    const hidden = hideToday(item.id, today(), storage());
    setItems((current) => current.filter((entry) => !hidden.has(entry.id)));
  }

  return (
    <>
      <Show when={items().length > 0}>
        <section class="heads-up" aria-label={t("headsTitle")}>
          <For each={items()}>
            {(item) => (
              <div
                class="heads-up-card"
                classList={{ "heads-up-critical": item.level === "critical" }}
              >
                <span class="heads-up-dot" aria-hidden="true" />
                <div class="heads-up-text">
                  <strong>{t(TEXT[item.kind].line as never, shownValues(item))}</strong>
                  <span>
                    <em>{t("headsRecommended")}</em>{" "}
                    {t(TEXT[item.kind].tip as never, shownValues(item))}
                  </span>
                </div>
                <div class="heads-up-actions">
                  <button
                    type="button"
                    class="heads-up-do"
                    onClick={() =>
                      item.kind === "late"
                        ? void move(item).catch(() => props.onOpen("late"))
                        : props.onOpen(item.kind)
                    }
                  >
                    {t(TEXT[item.kind].action as never, shownValues(item))}
                  </button>
                  <button type="button" class="heads-up-hide" onClick={() => hide(item)}>
                    {t("headsHide")}
                  </button>
                </div>
              </div>
            )}
          </For>
        </section>
      </Show>
      <Show when={tonight() > 0}>
        <p class="heads-up-tonight">
          {t(tonight() === 1 ? "headsTonightOne" : "headsTonightMany", {
            count: String(tonight()),
          })}
        </p>
      </Show>
    </>
  );
}
