const PACKAGED_SCHEME = "sahkarmi-app:";
const PACKAGED_HOST = "app";

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/**
 * Whether a page or frame URL belongs to Sahkarmi's own app window.
 * In development the dev-server origin must match; when packaged, only
 * `sahkarmi-app://app/...` is trusted.
 */
export function isTrustedRendererUrl(
  frameUrl: string | null | undefined,
  developmentUrl: string | undefined = process.env.ELECTRON_RENDERER_URL,
): boolean {
  if (!frameUrl) return false;
  const frame = parseUrl(frameUrl);
  if (!frame) return false;

  if (developmentUrl) {
    const dev = parseUrl(developmentUrl);
    if (!dev) return false;
    // `host` already includes a non-default port, so this compares the full origin.
    return frame.protocol === dev.protocol && frame.host === dev.host;
  }

  return frame.protocol === PACKAGED_SCHEME && frame.host === PACKAGED_HOST;
}
