import { describe, expect, it } from "vitest";
import { PREVIEW_POLICY } from "./app-schemes";
import { applyContentSecurityPolicy, contentSecurityPolicy } from "./content-security-policy";

type Listener = (
  details: { url: string; responseHeaders?: Record<string, string[]> },
  callback: (response: { responseHeaders: Record<string, string | string[]> }) => void,
) => void;

describe("content policy", () => {
  it("keeps the app's policy for the app, and the strict sandbox policy for previewed pages", () => {
    let listener: Listener | null = null;
    const session = {
      webRequest: { onHeadersReceived: (fn: Listener) => (listener = fn) },
    } as never;
    applyContentSecurityPolicy(session, false);
    const run = (url: string, own?: string) => {
      let headers: Record<string, string | string[]> = {};
      listener?.(
        { url, responseHeaders: own ? { "Content-Security-Policy": [own] } : {} },
        (response) => (headers = response.responseHeaders),
      );
      return headers["Content-Security-Policy"];
    };
    expect(run("sahkarmi-app://app/index.html")).toEqual([contentSecurityPolicy(false)]);
    // A page cannot bring its own looser policy.
    expect(run("sahkarmi-attachment://preview/a/page.html", "default-src *")).toEqual([
      PREVIEW_POLICY,
    ]);
    expect(run("https://example.com/", "default-src *")).toEqual([contentSecurityPolicy(false)]);
  });
});
