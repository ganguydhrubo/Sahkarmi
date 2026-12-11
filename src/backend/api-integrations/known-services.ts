import {
  KNOWN_API_SERVICES,
  type KnownApiService,
  knownServicesForKey,
} from "../../shared/known-api-services";
import { applyAuth, type HttpFetch, requestUrl } from "./http";

export interface KnownServiceHit {
  service: KnownApiService;
  status: number;
  ms: number;
}

const PROBE_TIMEOUT_MS = 8_000;

/** The request line "GET /path?x=y" as a URL on the service's address, with the key added. */
function probeUrl(service: KnownApiService, key: string): { url: URL; headers: Headers } {
  const match = service.testRequest.trim().match(/^([A-Z]+)\s+(.+)$/);
  const path = match?.[2] ?? service.testRequest.trim();
  const url = requestUrl(service.baseUrl, { method: "GET", path });
  const headers = new Headers({ Accept: "application/json", "User-Agent": "Sahkarmi" });
  applyAuth(url, headers, service.auth, key);
  return { url, headers };
}

/**
 * Tries the key, once each, on every known service whose key shape fits (usually one to four),
 * all at the same time. The first in catalogue order that answers 2xx without a refusal in the
 * body wins. Nothing is tried when no shape fits, so a key never goes to a service it cannot
 * belong to. The answers themselves are thrown away: only "it worked" is kept.
 */
export async function probeKnownServices(
  key: string,
  doFetch: HttpFetch,
  options: { timeoutMs?: number; candidates?: readonly KnownApiService[] } = {},
): Promise<KnownServiceHit | null> {
  const candidates = options.candidates ?? knownServicesForKey(key);
  if (candidates.length === 0) return null;
  const timeoutMs = options.timeoutMs ?? PROBE_TIMEOUT_MS;
  const results = await Promise.all(
    candidates.map(async (service): Promise<KnownServiceHit | null> => {
      const started = Date.now();
      try {
        const { url, headers } = probeUrl(service, key);
        const response = await doFetch(url.toString(), {
          method: "GET",
          headers,
          redirect: "follow",
          signal: AbortSignal.timeout(timeoutMs),
        });
        const text = await response.text().catch(() => "");
        if (response.status < 200 || response.status >= 300) return null;
        if (service.refusal?.test(text.slice(0, 4_000))) return null;
        return { service, status: response.status, ms: Date.now() - started };
      } catch {
        return null;
      }
    }),
  );
  return results.find((hit): hit is KnownServiceHit => hit !== null) ?? null;
}

export { KNOWN_API_SERVICES };
