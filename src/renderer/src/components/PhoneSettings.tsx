import { createSignal, For, Match, Switch } from "solid-js";
import type { BotProfile } from "../data";
import { type MessageKey, t } from "../i18n";
import { EmailSettings } from "./EmailSettings";
import { HostSettings } from "./HostSettings";
import { TelegramSettings } from "./TelegramSettings";

type PhoneWay = "telegram" | "email" | "wifi";

const WAYS: Array<{ id: PhoneWay; label: MessageKey }> = [
  { id: "telegram", label: "phoneTelegram" },
  { id: "email", label: "phoneEmail" },
  { id: "wifi", label: "phoneWifi" },
];

/** Settings > Phone: three plain ways to reach the owner away from the desk. */
export function PhoneSettings(props: { bots: BotProfile[]; initial?: PhoneWay }) {
  const [way, setWay] = createSignal<PhoneWay>(props.initial ?? "telegram");
  return (
    <div class="phone-settings">
      <p>{t("phoneIntro")}</p>
      <fieldset class="segmented segmented-wrap">
        <legend class="sr-only">{t("phoneIntro")}</legend>
        <For each={WAYS}>
          {(item) => (
            <button
              type="button"
              aria-pressed={way() === item.id}
              classList={{ "segmented-active": way() === item.id }}
              onClick={() => setWay(item.id)}
            >
              {t(item.label)}
            </button>
          )}
        </For>
      </fieldset>
      <Switch>
        <Match when={way() === "telegram"}>
          <TelegramSettings bots={props.bots} />
        </Match>
        <Match when={way() === "email"}>
          <EmailSettings bots={props.bots} />
        </Match>
        <Match when={way() === "wifi"}>
          <HostSettings />
        </Match>
      </Switch>
    </div>
  );
}
