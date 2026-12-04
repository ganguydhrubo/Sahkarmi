import { desktopCapturer, shell, systemPreferences } from "electron";
import type { MacPermissionId, MacPermissionState, MacPermissionsState } from "../../shared/ipc";

const ACCESSIBILITY_PANE =
  "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility";
const SCREEN_CAPTURE_PANE =
  "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture";

function onMac(): boolean {
  return process.platform === "darwin";
}

/** What computer-use tools need on macOS; elsewhere neither is granted by the system. */
export function readComputerUsePrerequisites(): {
  screenRecording: boolean;
  accessibility: boolean;
} {
  if (!onMac()) return { screenRecording: false, accessibility: false };
  return {
    screenRecording: systemPreferences.getMediaAccessStatus("screen") === "granted",
    accessibility: systemPreferences.isTrustedAccessibilityClient(false),
  };
}

/** The two macOS permissions as Settings shows them; never prompts. */
export function readMacPermissions(): MacPermissionsState {
  if (!onMac()) return { screenRecording: "unknown", accessibility: "unknown" };
  return {
    screenRecording: systemPreferences.getMediaAccessStatus("screen") as MacPermissionState,
    accessibility: systemPreferences.isTrustedAccessibilityClient(false)
      ? "granted"
      : "not-determined",
  };
}

/**
 * Asks macOS for one permission: the system prompt when it can still be shown, else the
 * matching System Settings pane. Returns the state afterwards.
 */
export async function requestMacPermission(
  permission: MacPermissionId,
): Promise<MacPermissionsState> {
  if (!onMac()) return readMacPermissions();
  if (permission === "accessibility") {
    if (!systemPreferences.isTrustedAccessibilityClient(true)) {
      await shell.openExternal(ACCESSIBILITY_PANE);
    }
    return readMacPermissions();
  }
  const status = systemPreferences.getMediaAccessStatus("screen");
  if (status === "not-determined") {
    // Asking for the screens once makes macOS show its prompt.
    await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: 0, height: 0 } });
  } else if (status === "denied" || status === "unknown") {
    await shell.openExternal(SCREEN_CAPTURE_PANE);
  }
  return readMacPermissions();
}
