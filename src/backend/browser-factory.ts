import type { BrowserWindow } from "electron";
import { BrowserHost, type CoworkerBrowser } from "./browser-host";
import { ChromeBrowserHost, findInstalledBrowser } from "./chrome-browser-host";
import type { MyChromeBridge } from "./my-chrome-bridge";

/**
 * The coworker browser: the one built into Sahkarmi, shown in the side panel.
 * My Chrome (Settings, off by default) uses the owner's own Chrome through the Sahkarmi extension.
 * SAHKARMI_BROWSER=chrome drives the Chrome (or Edge) installed on this computer instead.
 */
export function createCoworkerBrowser(
  window: BrowserWindow,
  downloadsRoot: string,
  statePath: string,
  profileDir: string,
  myChrome: MyChromeBridge | null = null,
): CoworkerBrowser {
  if (myChrome?.activeThisRun) {
    const installed = findInstalledBrowser() ?? { name: "Chrome" as const, executable: "" };
    return new ChromeBrowserHost(window, installed, profileDir, downloadsRoot, statePath, {
      name: "your Chrome",
      connect: () => myChrome.connect(),
    });
  }
  if (process.env.SAHKARMI_BROWSER === "chrome") {
    const installed = findInstalledBrowser();
    if (installed) {
      return new ChromeBrowserHost(window, installed, profileDir, downloadsRoot, statePath);
    }
  }
  return new BrowserHost(window, downloadsRoot, statePath);
}
