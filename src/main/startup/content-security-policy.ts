import type { Session } from "electron";
import { PREVIEW_POLICY } from "./app-schemes";

/**
 * The page rules for every response the app session receives. `devServer` adds the local
 * development server (and its live-reload socket) to the allowed connections.
 */
export function contentSecurityPolicy(devServer: boolean): string {
  const connect = devServer
    ? "connect-src 'self' http://localhost:* ws://localhost:*"
    : "connect-src 'self'";
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: sahkarmi-attachment: https:",
    "font-src 'self' data:",
    // Voice-note previews play a blob: address the app makes itself.
    "media-src 'self' blob:",
    connect,
    "object-src 'none'",
    "frame-src 'self' sahkarmi-attachment:",
    "base-uri 'none'",
  ].join("; ");
}

/** Sets the policy header on every response, replacing any policy the response brought. */
export function applyContentSecurityPolicy(target: Session, devServer: boolean): void {
  const policy = contentSecurityPolicy(devServer);
  target.webRequest.onHeadersReceived((details, callback) => {
    const headers: Record<string, string | string[]> = {};
    for (const [name, value] of Object.entries(details.responseHeaders ?? {})) {
      if (name.toLowerCase() !== "content-security-policy") headers[name] = value;
    }
    // A previewed page (Preview pane) gets its own, stricter sandbox policy: it may run its
    // own scripts inside its opaque origin, and nothing else. The app's policy is unchanged.
    const preview = (details.url ?? "").startsWith("sahkarmi-attachment://preview/");
    headers["Content-Security-Policy"] = [preview ? PREVIEW_POLICY : policy];
    callback({ responseHeaders: headers });
  });
}
