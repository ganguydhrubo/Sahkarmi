import "@fontsource-variable/inter/wght.css";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/500.css";
import "@fontsource/mukta/600.css";
import "@fontsource/mukta/700.css";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "./styles.css";
import "./routines.css";
import "./revamp.css";
import "./motion.css";
import { render } from "solid-js/web";
import { App } from "./App";
import { loadLanguage } from "./i18n";
import { applyStoredPreferences, language } from "./preferences";

const mountPoint = document.getElementById("root");
if (!mountPoint) {
  throw new Error("Renderer root element was not found.");
}

applyStoredPreferences();

// Wait for the chosen language so the first paint is already translated; render even if it fails.
void loadLanguage(language()).finally(() => {
  render(() => <App />, mountPoint);
});
