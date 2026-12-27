import { For, Show } from "solid-js";
import { type EmailPreset, emailPreset } from "../../../shared/email-presets";
import { type MessageKey, t } from "../i18n";
import { pressFailed } from "../press-failed";

/** One line in a drawn browser screen. The provider's own pages are in English, so these are too. */
type Line =
  | { menu: string; on?: boolean }
  | { text: string }
  | { button: string }
  | { code: string }
  | { field: string; button: string };

interface Step {
  title: MessageKey;
  text: MessageKey;
  /** The address bar at the top of the drawn screen. */
  screen: string;
  lines: Line[];
}

const EXAMPLE_CODE = "abcd efgh ijkl mnop";

const GMAIL: Step[] = [
  {
    title: "emGuideGmail1Title",
    text: "emGuideGmail1Text",
    screen: "myaccount.google.com/security",
    lines: [
      { menu: "Home" },
      { menu: "Personal info" },
      { menu: "Security", on: true },
      { text: "How you sign in to Google" },
      { button: "2-Step Verification   Off ›" },
    ],
  },
  {
    title: "emGuideGmail2Title",
    text: "emGuideGmail2Text",
    screen: "myaccount.google.com/signinoptions/two-step-verification",
    lines: [
      { text: "2-Step Verification" },
      { text: "Add a second step after your password: a prompt on your phone or a code by SMS." },
      { button: "Turn on" },
    ],
  },
  {
    title: "emGuideGmail3Title",
    text: "emGuideGmail3Text",
    screen: "myaccount.google.com/apppasswords",
    lines: [
      { text: "App passwords" },
      {
        text: "App passwords help you sign in to your Google Account on apps that do not support 2-Step Verification.",
      },
      { field: "Sahkarmi", button: "Create" },
    ],
  },
  {
    title: "emGuideGmail4Title",
    text: "emGuideGmail4Text",
    screen: "myaccount.google.com/apppasswords",
    lines: [
      { text: "Generated app password" },
      { text: "Your app password for your device:" },
      { code: EXAMPLE_CODE },
      { button: "Done" },
    ],
  },
  {
    title: "emGuideGmail5Title",
    text: "emGuideGmail5Text",
    screen: "Sahkarmi › Settings › Phone › Email",
    lines: [{ field: "••••  ••••  ••••  ••••", button: "Connect" }],
  },
];

const YAHOO: Step[] = [
  {
    title: "emGuideYahoo1Title",
    text: "emGuideYahoo1Text",
    screen: "login.yahoo.com/myaccount/security",
    lines: [
      { menu: "Personal info" },
      { menu: "Account security", on: true },
      { text: "Two-step verification   On" },
      { button: "Generate and manage app passwords ›" },
    ],
  },
  {
    title: "emGuideYahoo2Title",
    text: "emGuideYahoo2Text",
    screen: "login.yahoo.com/myaccount/security/app-password",
    lines: [{ text: "App passwords" }, { field: "Sahkarmi", button: "Generate password" }],
  },
  {
    title: "emGuideYahoo3Title",
    text: "emGuideYahoo3Text",
    screen: "login.yahoo.com/myaccount/security/app-password",
    lines: [
      { text: "Your app password is ready. Copy it now; it is shown only once." },
      { code: EXAMPLE_CODE },
      { button: "Done" },
    ],
  },
  {
    title: "emGuideYahoo4Title",
    text: "emGuideYahoo4Text",
    screen: "Sahkarmi › Settings › Phone › Email",
    lines: [{ field: "••••  ••••  ••••  ••••", button: "Connect" }],
  },
];

const OTHER: Step[] = [
  {
    title: "emGuideOther1Title",
    text: "emGuideOther1Text",
    screen: "Your mail provider › Account › Security",
    lines: [
      { menu: "Security", on: true },
      { text: "Two-step verification   On" },
      { button: "App passwords ›" },
    ],
  },
  {
    title: "emGuideOther2Title",
    text: "emGuideOther2Text",
    screen: "Your mail provider › App passwords",
    lines: [{ field: "Sahkarmi", button: "Create" }, { code: EXAMPLE_CODE }],
  },
  {
    title: "emGuideOther3Title",
    text: "emGuideOther3Text",
    screen: "Sahkarmi › Settings › Phone › Email",
    lines: [{ field: "••••  ••••  ••••  ••••", button: "Connect" }],
  },
];

function stepsFor(preset: EmailPreset | undefined): Step[] {
  if (preset?.id === "gmail") return GMAIL;
  if (preset?.id === "yahoo") return YAHOO;
  return OTHER;
}

/**
 * A newcomer's walk-through for the app password, drawn screen by screen for the provider the
 * owner picked, with a button straight to that provider's app-password page.
 */
export function EmailGuide(props: { provider: string; open?: boolean }) {
  const preset = () => emailPreset(props.provider);
  const steps = () => stepsFor(preset());
  const page = () => preset()?.appPasswordPage ?? null;
  return (
    <details class="tg-guide em-guide" open={props.open}>
      <summary>{t("emGuideShow", { count: String(steps().length) })}</summary>
      <p class="settings-meta em-guide-why">{t("emGuideWhy")}</p>
      <Show when={page()}>
        {(url) => (
          <button
            type="button"
            class="button-primary em-guide-open"
            onClick={() => void window.sahkarmi?.openUrl?.(url()).catch(pressFailed)}
          >
            {t("emGuideOpen", { name: preset()?.label ?? "" })}
          </button>
        )}
      </Show>
      <ol class="tg-guide-steps">
        <For each={steps()}>
          {(step, index) => (
            <li class="tg-step">
              <div class="tg-phone em-screen" role="img" aria-label={t(step.title)}>
                <div class="tg-phone-bar em-screen-bar">{step.screen}</div>
                <div class="tg-phone-chat em-screen-body">
                  <For each={step.lines}>{(line) => <ScreenLine line={line} />}</For>
                </div>
              </div>
              <div class="tg-step-text">
                <h3>
                  {index() + 1}. {t(step.title)}
                </h3>
                <p>{t(step.text)}</p>
              </div>
            </li>
          )}
        </For>
      </ol>
      <p class="settings-meta">{t("emGuideDone")}</p>
    </details>
  );
}

function ScreenLine(props: { line: Line }) {
  const line = props.line;
  if ("menu" in line) {
    return <div classList={{ "em-menu": true, "em-menu-on": line.on }}>{line.menu}</div>;
  }
  if ("button" in line && !("field" in line))
    return <div class="tg-phone-button">{line.button}</div>;
  if ("code" in line) return <code class="tg-token em-code">{line.code}</code>;
  if ("field" in line) {
    return (
      <div class="tg-phone-form">
        <div class="tg-phone-field">{line.field}</div>
        <div class="tg-phone-button">{line.button}</div>
      </div>
    );
  }
  return <div class="em-text">{line.text}</div>;
}
