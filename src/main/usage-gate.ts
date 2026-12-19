// Which copies send anonymous usage data, and how each says it was installed.
//
// Until 0.41 this check also asked for Windows (`process.platform !== "win32"` returned early),
// so no Mac copy ever started the usage sender, the daily count or the usage counts, while its
// update check (a separate path) worked. Mac copies count now, the same way as Windows ones.
import type { InstallChannel } from "../backend/usage-ping";

/** The systems the released app runs on. */
const COUNTED_PLATFORMS = new Set(["win32", "darwin", "linux"]);

export interface UsageGateInput {
  /** SAHKARMI_USAGE_RELAY_URL: a test copy's own relay address. */
  testRelay: string | undefined;
  /** SAHKARMI_USAGE_RELAY_STRICT=1: a test relay, but the same check as a real copy (CI proof). */
  strict: boolean;
  /** SAHKARMI_NO_USAGE_COUNT=1. */
  noCount: boolean;
  isPackaged: boolean;
  name: string;
  platform: string;
}

/** True when this copy starts the usage sender. Development runs never count without a test relay. */
export function usageCountingAllowed(input: UsageGateInput): boolean {
  if (input.noCount) return false;
  if (input.testRelay && !input.strict) return true;
  return input.isPackaged && input.name === "Sahkarmi" && COUNTED_PLATFORMS.has(input.platform);
}

export interface ChannelInput {
  isPackaged: boolean;
  windowsStore: boolean;
  platform: string;
  /** Windows only: the NSIS uninstaller sits next to the app. */
  installedByInstaller: () => boolean;
}

/** How this copy was installed, in the relay's fixed words. A Mac copy came from the DMG or ZIP. */
export function usageInstallChannel(input: ChannelInput): InstallChannel {
  if (!input.isPackaged) return "other";
  if (input.windowsStore) return "store";
  if (input.platform === "darwin") return "installer";
  if (input.platform !== "win32") return "other";
  return input.installedByInstaller() ? "installer" : "scoop";
}
