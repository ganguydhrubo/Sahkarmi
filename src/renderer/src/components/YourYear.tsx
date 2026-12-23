import { createResource, createSignal, For, Show } from "solid-js";
import { localDay } from "../../../shared/agent-memory";
import { type YourYear as Year, yearToShow } from "../../../shared/your-year";
import { language } from "../preferences";
import { pressFailed } from "../press-failed";
import { yearWord as word } from "./your-year-words";

/** Below this the card has nothing to be proud of yet. */
const ENOUGH = 10;

const number = (value: number) => value.toLocaleString(language());
const linesOf = (year: Year) => [
  { label: word("tasks"), value: number(year.tasks) },
  ...(year.hours > 0 ? [{ label: word("hours"), value: number(year.hours) }] : []),
  ...(year.best ? [{ label: word("best"), value: year.best.name }] : []),
];
const sinceOf = (year: Year) =>
  year.since
    ? word("since", {
        date: new Date(`${year.since}T12:00:00`).toLocaleDateString(language(), {
          dateStyle: "medium",
        }),
      })
    : "";

/** The same card as a square picture, in the app's own colours. */
function picture(year: Year): string {
  const size = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("This PC cannot draw the picture.");
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(name).trim();
  const rtl = document.documentElement.dir === "rtl";
  const edge = rtl ? size - 90 : 90;
  const put = (text: string, y: number, px: number, weight: number, colour: string) => {
    pen.fillStyle = colour;
    // A long name or word gets smaller, it never runs out of the picture.
    for (let now = px; now > 20; now -= 4) {
      pen.font = `${weight} ${now}px ${token("--font-ui") || "sans-serif"}`;
      if (pen.measureText(text).width <= size - 180) break;
    }
    pen.fillText(text, edge, y);
  };
  pen.fillStyle = token("--brand-indigo");
  pen.fillRect(0, 0, size, size);
  pen.direction = rtl ? "rtl" : "ltr";
  pen.textAlign = rtl ? "right" : "left";
  const paper = token("--brand-paper");
  put(word("title", { year: year.year }), 170, 72, 700, paper);
  linesOf(year).forEach((line, index) => {
    put(line.value, 370 + index * 215, 112, 700, token("--brand-turmeric"));
    put(line.label, 430 + index * 215, 38, 500, paper);
  });
  put(["Sahkarmi", sinceOf(year)].filter(Boolean).join(" · "), 1000, 30, 500, paper);
  return canvas.toDataURL("image/png");
}

/** C7: private, counted here; it leaves this PC only as a picture the owner saves and sends. */
export function YourYear(props: { workspaceId: string; today?: string }) {
  const shown = yearToShow(props.today ?? localDay(new Date()));
  const [saved, setSaved] = createSignal(false);
  const [year] = createResource(
    () => (shown === null ? false : props.workspaceId),
    async (workspaceId) => {
      const found = await window.sahkarmi.orchestrator
        ?.yourYear?.({ workspaceId, year: shown ?? 0 })
        .catch(() => null);
      return found && found.tasks >= ENOUGH ? found : null;
    },
  );
  const save = async (card: Year) => {
    setSaved(false);
    const done = await window.sahkarmi.orchestrator.saveYourYear?.({
      picture: picture(card),
      name: word("title", { year: card.year }),
    });
    setSaved(Boolean(done));
  };
  return (
    <Show when={year()}>
      {(card) => (
        <section class="settings-card your-year" aria-label={word("title", { year: card().year })}>
          <h4 class="orch-section-title">{word("title", { year: card().year })}</h4>
          <dl class="performance-totals">
            <For each={linesOf(card())}>
              {(line) => (
                <div>
                  <dt>{line.label}</dt>
                  <dd>
                    <bdi>{line.value}</bdi>
                  </dd>
                </div>
              )}
            </For>
          </dl>
          <p class="settings-meta">
            {[sinceOf(card()), word("private")].filter(Boolean).join(" · ")}
          </p>
          <button
            type="button"
            class="link-button"
            onClick={() => void save(card()).catch(pressFailed)}
          >
            {word("save")}
          </button>
          <Show when={saved()}>
            <span role="status">{word("saved")}</span>
          </Show>
        </section>
      )}
    </Show>
  );
}
