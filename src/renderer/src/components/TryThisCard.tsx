import { createSignal, Show } from "solid-js";
import "./try-this.css";
import { type Ability, closeTryThis, tryThis } from "../next-steps";
import { language } from "../preferences";
import { TRY_TEXT } from "./try-this-text";

/**
 * Part F6: one ability the owner has not used yet, changing weekly, closable; and a soft line
 * on how many of them are in use, which opens All features. No badges, streaks or nagging.
 */
export function TryThisCard(props: { onTry: (ability: Ability) => void; onOpenAll: () => void }) {
  const [state, setState] = createSignal(tryThis());
  const say = (key: string, used = "") =>
    ((TRY_TEXT[language()] ?? TRY_TEXT.en)?.[key] ?? TRY_TEXT.en?.[key] ?? "")
      // The texts say 8; without Open Dive there are 7.
      .replace("8", String(state().all))
      .replace("৮", state().all.toLocaleString("bn"))
      .replace("{used}", used);
  return (
    <Show when={state().next}>
      {(next) => (
        <section class="home-try" aria-labelledby="home-try-title">
          <header>
            <h2 id="home-try-title">{say("title")}</h2>
            <button
              type="button"
              class="home-try-close own-look"
              aria-label={say("close")}
              title={say("close")}
              onClick={() => {
                closeTryThis();
                setState({ ...state(), next: null });
              }}
            >
              ×
            </button>
          </header>
          <strong>{say(next())}</strong>
          <p>{say(`${next()}Line`)}</p>
          <div class="home-try-foot">
            <button type="button" class="home-try-go own-look" onClick={() => props.onTry(next())}>
              {say("show")}
            </button>
            <button type="button" class="home-try-all own-look" onClick={() => props.onOpenAll()}>
              {state().used === 0 ? say("none") : say("used", String(state().used))}{" "}
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </section>
      )}
    </Show>
  );
}

export default TryThisCard;
