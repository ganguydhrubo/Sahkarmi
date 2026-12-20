import "@fontsource-variable/inter/wght.css";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/500.css";
import "@fontsource/mukta/600.css";
import "@fontsource/mukta/700.css";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "./styles.css";
import "./revamp.css";
import "./motion.css";
import "./latin-digits";
import { render } from "solid-js/web";
import { App } from "./App";
import { loadLanguage } from "./i18n";
import { applyStoredPreferences, language } from "./preferences";
import { watchMessageBoxes } from "./warm-free-ai";

const mountPoint = document.getElementById("root");
if (!mountPoint) {
  throw new Error("Renderer root element was not found.");
}

applyStoredPreferences();
watchMessageBoxes();

// Wait for the chosen language so the first paint is already translated; render even if it fails.
// The small Hands-on panel window loads only its own view (see handson-panel-window.ts).
const panelView = location.hash === "#handson-panel";
void loadLanguage(language()).finally(() => {
  if (panelView) {
    void import("./components/HandsOnPanel").then(({ default: HandsOnPanel }) =>
      render(() => <HandsOnPanel />, mountPoint),
    );
    return;
  }
  render(() => <App />, mountPoint);
});
