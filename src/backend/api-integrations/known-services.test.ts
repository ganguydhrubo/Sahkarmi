import { describe, expect, it } from "vitest";
import { knownServicesForKey } from "../../shared/known-api-services";
import { probeKnownServices } from "./known-services";

const HEX = "29911d62e2f04a4b9de90957261112ab";

function fakeFetch(answers: Record<string, { status: number; body: string }>) {
  const calls: string[] = [];
  const doFetch = async (url: string, init: RequestInit) => {
    calls.push(url);
    const host = new URL(url).host;
    const answer = answers[host] ?? { status: 401, body: '{"error":"no"}' };
    const headers = new Headers(init.headers as HeadersInit);
    // A query-key service must see the key in the URL; a header one in the header.
    const hasKey = url.includes(HEX) || [...headers.values()].some((v) => v.includes(HEX));
    return new Response(hasKey ? answer.body : '{"error":"missing key"}', {
      status: hasKey ? answer.status : 401,
      headers: { "content-type": "application/json" },
    });
  };
  return { doFetch, calls };
}

describe("known services: one tap for a plain key", () => {
  it("a 32-character key is tried only on the services that give such keys", () => {
    const ids = knownServicesForKey(HEX).map((s) => s.id);
    expect(ids).toEqual(["weatherapi", "openweather", "newsapi", "tmdb"]);
    expect(knownServicesForKey("gsk_abcdefghijklmnopqrstuvwxyz0123456789ABCD")).toEqual([]);
    // WeatherAPI hands out 30-character keys: only it is tried for those.
    expect(knownServicesForKey(HEX.slice(0, 30)).map((s) => s.id)).toEqual(["weatherapi"]);
    expect(knownServicesForKey("short")).toEqual([]);
  });

  it("the service that accepts the key wins; the key goes nowhere else", async () => {
    const { doFetch, calls } = fakeFetch({
      "api.weatherapi.com": { status: 200, body: '{"location":{"name":"London"}}' },
    });
    const hit = await probeKnownServices(HEX, doFetch, { timeoutMs: 1_000 });
    expect(hit?.service.id).toBe("weatherapi");
    const hosts = calls.map((url) => new URL(url).host).sort();
    expect(hosts).toEqual(
      ["api.weatherapi.com", "api.openweathermap.org", "newsapi.org", "api.themoviedb.org"].sort(),
    );
    // The key travels the way each service wants it: WeatherAPI in the query, NewsAPI in a header.
    const weather = calls.find((url) => url.includes("weatherapi"));
    expect(weather).toContain(`key=${HEX}`);
    const news = calls.find((url) => url.includes("newsapi"));
    expect(news).not.toContain(HEX);
  });

  it("a 200 that is really a refusal does not count", async () => {
    const { doFetch } = fakeFetch({
      "www.omdbapi.com": { status: 200, body: '{"Response":"False","Error":"Invalid API key!"}' },
    });
    expect(await probeKnownServices("abcd1234", doFetch, { timeoutMs: 1_000 })).toBeNull();
  });

  it("no answer anywhere means null, never a throw", async () => {
    const doFetch = async () => {
      throw new Error("offline");
    };
    expect(await probeKnownServices(HEX, doFetch, { timeoutMs: 1_000 })).toBeNull();
  });
});
