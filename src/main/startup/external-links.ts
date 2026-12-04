import type { ExternalDestination } from "../../shared/ipc";

/** The only fixed addresses the window may open in the default browser. */
export const EXTERNAL_DESTINATIONS: Record<ExternalDestination, string> = {
  "agent-setup": "https://github.com/ganguydhrubo/Sahkarmi/blob/main/docs/TROUBLESHOOTING.md",
  feedback: "https://github.com/ganguydhrubo/Sahkarmi/issues/new/choose",
  message: "https://github.com/ganguydhrubo/Sahkarmi/discussions",
  "tailscale-download": "https://tailscale.com/download",
};

/** The address for a destination name; inherited object keys never count. */
export function externalDestinationUrl(destination: unknown): string {
  if (typeof destination !== "string" || !Object.hasOwn(EXTERNAL_DESTINATIONS, destination)) {
    throw new Error("Unknown external destination.");
  }
  return EXTERNAL_DESTINATIONS[destination as ExternalDestination];
}

const OUTSIDE_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

/** A web or email link, normalised; anything else is refused. */
export function outsideLinkUrl(value: string): string {
  const url = new URL(value);
  if (!OUTSIDE_PROTOCOLS.has(url.protocol)) {
    throw new Error("Only HTTP(S) and email links can open outside Sahkarmi.");
  }
  return url.toString();
}
