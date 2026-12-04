// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";
import { isTrustedRendererUrl } from "./trusted-renderer";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("isTrustedRendererUrl, packaged app", () => {
  it.each([
    "sahkarmi-app://app/index.html",
    "sahkarmi-app://app/",
    "sahkarmi-app://app/assets/chunk.js?x=1#top",
  ])("trusts %s", (url) => {
    expect(isTrustedRendererUrl(url, undefined)).toBe(true);
  });

  it.each([
    "sahkarmi-app://elsewhere/index.html",
    "sahkarmi-app://app:9000/index.html",
    "https://app/index.html",
    "file:///C:/Sahkarmi/index.html",
    "https://example.com/",
    "http://localhost:5173/",
  ])("rejects %s", (url) => {
    expect(isTrustedRendererUrl(url, undefined)).toBe(false);
  });

  it("treats an empty development URL like no development URL", () => {
    expect(isTrustedRendererUrl("sahkarmi-app://app/index.html", "")).toBe(true);
  });

  it("rejects missing, empty and unparsable frame URLs without throwing", () => {
    expect(isTrustedRendererUrl(null, undefined)).toBe(false);
    expect(isTrustedRendererUrl(undefined, undefined)).toBe(false);
    expect(isTrustedRendererUrl("", undefined)).toBe(false);
    expect(isTrustedRendererUrl("not a url at all", undefined)).toBe(false);
  });
});

describe("isTrustedRendererUrl, development server", () => {
  const dev = "http://127.0.0.1:5199/";

  it("trusts any path on the same origin", () => {
    expect(isTrustedRendererUrl("http://127.0.0.1:5199/", dev)).toBe(true);
    expect(isTrustedRendererUrl("http://127.0.0.1:5199/src/main.tsx?t=2#a", dev)).toBe(true);
  });

  it("rejects another port, scheme or host", () => {
    expect(isTrustedRendererUrl("http://127.0.0.1:5200/", dev)).toBe(false);
    expect(isTrustedRendererUrl("https://127.0.0.1:5199/", dev)).toBe(false);
    expect(isTrustedRendererUrl("http://example.org:5199/", dev)).toBe(false);
  });

  it("no longer trusts the packaged scheme", () => {
    expect(isTrustedRendererUrl("sahkarmi-app://app/index.html", dev)).toBe(false);
  });

  it("returns false when the development URL itself is malformed", () => {
    expect(isTrustedRendererUrl("http://127.0.0.1:5199/", "::broken::")).toBe(false);
  });
});

describe("isTrustedRendererUrl, default from the environment", () => {
  it("reads ELECTRON_RENDERER_URL at call time", () => {
    vi.stubEnv("ELECTRON_RENDERER_URL", "http://localhost:6001");
    expect(isTrustedRendererUrl("http://localhost:6001/index.html")).toBe(true);
    expect(isTrustedRendererUrl("sahkarmi-app://app/index.html")).toBe(false);

    vi.stubEnv("ELECTRON_RENDERER_URL", "http://localhost:6002");
    expect(isTrustedRendererUrl("http://localhost:6001/index.html")).toBe(false);
    expect(isTrustedRendererUrl("http://localhost:6002/index.html")).toBe(true);
  });

  it("falls back to the packaged check when the variable is unset", () => {
    vi.stubEnv("ELECTRON_RENDERER_URL", undefined);
    expect(isTrustedRendererUrl("sahkarmi-app://app/index.html")).toBe(true);
    expect(isTrustedRendererUrl("http://localhost:6001/index.html")).toBe(false);
  });
});
