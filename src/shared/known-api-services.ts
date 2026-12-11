/**
 * Services a pasted key can be tried against, so one tap connects them. Each entry names the
 * company's own API address, how the key is sent, one free reading request and the page where
 * the key is made. A key is only ever sent to the address listed here (all https, all the
 * company's own domain), and only when its shape fits: a plain 32-character key is tried on the
 * few services that give such keys, a prefixed key only on its company.
 *
 * Addresses were read on each company's own documentation page on 11 Dec 2026 (`docs`).
 */
import type { ApiAuth } from "./ipc";

export interface KnownApiService {
  id: string;
  provider: string;
  /** Shown as a one-tap choice when Sahkarmi could not tell the service from the key alone. */
  blurb: string;
  baseUrl: string;
  auth: ApiAuth;
  /** "GET /path?fixed=values" on the base address; the key is added the way `auth` says. */
  testRequest: string;
  docsUrl: string;
  /** Key shapes this service hands out; a key that fits none is never sent here. */
  shapes: readonly RegExp[];
  /** A 200 whose body matches this is still a refusal (some services never use 401). */
  refusal?: RegExp;
}

const HEX32 = /^[a-f0-9]{32}$/i;
/** WeatherAPI keys are 30 to 32 hex characters. */
const HEX30 = /^[a-f0-9]{30,32}$/i;

export const KNOWN_API_SERVICES: readonly KnownApiService[] = [
  {
    id: "weatherapi",
    provider: "WeatherAPI",
    blurb: "Weather now and forecasts for any town",
    baseUrl: "https://api.weatherapi.com/v1",
    auth: { kind: "query", name: "key" },
    testRequest: "GET /current.json?q=London",
    docsUrl: "https://www.weatherapi.com/docs/",
    shapes: [HEX30],
  },
  {
    id: "openweather",
    provider: "OpenWeather",
    blurb: "Weather and air quality",
    baseUrl: "https://api.openweathermap.org/data/2.5",
    auth: { kind: "query", name: "appid" },
    testRequest: "GET /weather?q=London",
    docsUrl: "https://openweathermap.org/api",
    shapes: [HEX32],
  },
  {
    id: "newsapi",
    provider: "NewsAPI",
    blurb: "Headlines and news search",
    baseUrl: "https://newsapi.org/v2",
    auth: { kind: "header", name: "X-Api-Key" },
    testRequest: "GET /top-headlines?country=us&pageSize=1",
    docsUrl: "https://newsapi.org/docs",
    shapes: [HEX32],
  },
  {
    id: "tmdb",
    provider: "TMDB",
    blurb: "Films and TV shows",
    baseUrl: "https://api.themoviedb.org/3",
    auth: { kind: "query", name: "api_key" },
    testRequest: "GET /configuration",
    docsUrl: "https://developer.themoviedb.org/reference/intro/getting-started",
    shapes: [HEX32],
  },
  {
    id: "alphavantage",
    provider: "Alpha Vantage",
    blurb: "Stock prices and currency rates",
    baseUrl: "https://www.alphavantage.co",
    auth: { kind: "query", name: "apikey" },
    testRequest: "GET /query?function=GLOBAL_QUOTE&symbol=IBM",
    docsUrl: "https://www.alphavantage.co/documentation/",
    shapes: [/^[A-Z0-9]{16}$/],
    refusal: /"Error Message"|invalid api|"Information"\s*:\s*"[^"]*premium/i,
  },
  {
    id: "omdb",
    provider: "OMDb",
    blurb: "Film details from IMDb data",
    baseUrl: "https://www.omdbapi.com",
    auth: { kind: "query", name: "apikey" },
    testRequest: "GET /?t=Inception",
    docsUrl: "https://www.omdbapi.com/",
    shapes: [/^[a-f0-9]{8}$/i],
    refusal: /"Response"\s*:\s*"False"/,
  },
  {
    id: "nasa",
    provider: "NASA",
    blurb: "Space pictures and data",
    baseUrl: "https://api.nasa.gov",
    auth: { kind: "query", name: "api_key" },
    testRequest: "GET /planetary/apod",
    docsUrl: "https://api.nasa.gov/",
    shapes: [/^[A-Za-z0-9]{40}$/],
  },
  {
    id: "exchangerate",
    provider: "ExchangeRate-API",
    blurb: "Currency exchange rates",
    baseUrl: "https://v6.exchangerate-api.com/v6",
    auth: { kind: "header", name: "Authorization" },
    testRequest: "GET /latest/USD",
    docsUrl: "https://www.exchangerate-api.com/docs/overview",
    shapes: [/^[a-f0-9]{24}$/i],
    refusal: /"result"\s*:\s*"error"/,
  },
  {
    id: "unsplash",
    provider: "Unsplash",
    blurb: "Free photos",
    baseUrl: "https://api.unsplash.com",
    auth: { kind: "query", name: "client_id" },
    testRequest: "GET /photos?per_page=1",
    docsUrl: "https://unsplash.com/documentation",
    shapes: [/^[A-Za-z0-9_-]{43}$/],
  },
  {
    id: "pexels",
    provider: "Pexels",
    blurb: "Free photos and videos",
    baseUrl: "https://api.pexels.com/v1",
    auth: { kind: "header", name: "Authorization" },
    testRequest: "GET /curated?per_page=1",
    docsUrl: "https://www.pexels.com/api/documentation/",
    shapes: [/^[A-Za-z0-9]{56}$/],
  },
  {
    id: "ipinfo",
    provider: "IPinfo",
    blurb: "Where an IP address is",
    baseUrl: "https://ipinfo.io",
    auth: { kind: "query", name: "token" },
    testRequest: "GET /8.8.8.8/json",
    docsUrl: "https://ipinfo.io/developers",
    shapes: [/^[a-f0-9]{14}$/i],
  },
  {
    id: "resend",
    provider: "Resend",
    blurb: "Send email from your own domain",
    baseUrl: "https://api.resend.com",
    auth: { kind: "bearer", name: null },
    testRequest: "GET /domains",
    docsUrl: "https://resend.com/docs/api-reference/introduction",
    shapes: [/^re_[A-Za-z0-9_]{20,}$/],
  },
  {
    id: "brevo",
    provider: "Brevo",
    blurb: "Email and SMS campaigns",
    baseUrl: "https://api.brevo.com/v3",
    auth: { kind: "header", name: "api-key" },
    testRequest: "GET /account",
    docsUrl: "https://developers.brevo.com/reference/getting-started-1",
    shapes: [/^xkeysib-[A-Za-z0-9-]{40,}$/],
  },
  {
    id: "googlemaps",
    provider: "Google Maps",
    blurb: "Addresses, places and directions",
    baseUrl: "https://maps.googleapis.com/maps/api",
    auth: { kind: "query", name: "key" },
    testRequest: "GET /geocode/json?address=Kolkata",
    docsUrl: "https://developers.google.com/maps/documentation",
    shapes: [/^AIza[A-Za-z0-9_-]{35}$/],
    refusal: /"status"\s*:\s*"REQUEST_DENIED"/,
  },
];

/** Services whose key shapes fit this key, in catalogue order (the ones worth one try each). */
export function knownServicesForKey(key: string): KnownApiService[] {
  const text = key.trim();
  return KNOWN_API_SERVICES.filter((service) => service.shapes.some((shape) => shape.test(text)));
}

export function knownService(id: string | undefined): KnownApiService | undefined {
  return KNOWN_API_SERVICES.find((service) => service.id === id);
}
