import { createSignal, onMount, Show } from "solid-js";
import { t } from "../i18n";
import { type BriefPhoneSettings, readBriefPhone, saveBriefPhone } from "../morning-brief";

/**
 * Morning brief to the phone: on or off, and at what time. The text is the Home card's own
 * four lines, sent to Telegram and email (whichever the owner connected in Settings › Phone).
 */
export function MorningBriefSettings() {
  const [settings, setSettings] = createSignal<BriefPhoneSettings>(readBriefPhone());
  const [channels, setChannels] = createSignal<string[] | null>(null);
  onMount(() => {
    const api = window.sahkarmi;
    void Promise.all([
      Promise.resolve(api?.telegram?.status?.()).catch(() => null),
      Promise.resolve(api?.email?.status?.()).catch(() => null),
    ]).then(([telegram, email]) => {
      const found: string[] = [];
      if (telegram?.paired) found.push("Telegram");
      if (email?.connected) found.push(t("briefPhoneEmail"));
      setChannels(found);
    });
  });
  const update = (next: Partial<BriefPhoneSettings>) => {
    const value = { ...settings(), ...next };
    setSettings(value);
    saveBriefPhone(value);
  };
  return (
    <section class="settings-card morning-brief-settings" aria-labelledby="brief-phone-title">
      <h2 class="center-view-subheading" id="brief-phone-title">
        {t("briefPhoneTitle")}
      </h2>
      <label class="activity-check">
        <input
          type="checkbox"
          checked={settings().on}
          onChange={(event) => update({ on: event.currentTarget.checked })}
        />
        <span>{t("briefPhoneOn")}</span>
      </label>
      <label class="morning-brief-time">
        <span>{t("briefPhoneTime")}</span>
        <input
          type="time"
          value={settings().time}
          disabled={!settings().on}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (/^\d{2}:\d{2}$/.test(value)) update({ time: value });
          }}
        />
      </label>
      <Show when={channels()}>
        {(found) => (
          <p class="settings-meta">
            {found().length > 0
              ? t("briefPhoneTo", { channels: found().join(", ") })
              : t("briefPhoneNone")}
          </p>
        )}
      </Show>
    </section>
  );
}
