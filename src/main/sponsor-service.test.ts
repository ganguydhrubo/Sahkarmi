// @vitest-environment node
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { goPage, signedFile } from "../../scripts/sign-sponsors";
import { readSponsorList, type Sponsor } from "../shared/sponsor";
import { openSignedList, SPONSOR_FILE_URL, SponsorService } from "./sponsor-service";

const pair = generateKeyPairSync("ed25519");
const PEM = pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const PUBLIC = pair.publicKey.export({ type: "spki", format: "der" }).toString("base64");
let dir = "";
let clock = new Date(2027, 0, 5, 10, 0, 0);
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sahkarmi-sponsor-"));
  clock = new Date(2027, 0, 5, 10, 0, 0);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const seven: Sponsor[] = Array.from({ length: 7 }, (_, n) => ({
  id: `example-${n + 1}`,
  text: { en: `Line ${n + 1}`, bn: `লাইন ${n + 1}` },
}));
const list = (sponsors: unknown[] = seven, extra: object = {}) =>
  JSON.stringify({
    v: 1,
    on: true,
    issued: "2027-01-01T00:00:00Z",
    expires: "2027-03-01T00:00:00Z",
    sponsors,
    ...extra,
  });

function make(body: string | null, extra: object = {}) {
  const note = vi.fn();
  const open = vi.fn(async (_url: string) => undefined);
  const fetch = vi.fn(async () =>
    body === null ? new Response("", { status: 404 }) : new Response(body),
  );
  const service = new SponsorService(dir, {
    enabled: true,
    country: () => "IN",
    language: () => "en",
    note,
    open,
    fetch: fetch as never,
    publicKey: PUBLIC,
    now: () => clock,
    ...extra,
  });
  return { service, note, open, fetch };
}
const tomorrow = () => {
  clock = new Date(clock.getFullYear(), clock.getMonth(), clock.getDate() + 1, 10, 0, 5);
};

it("asks nobody and shows nothing while it is off", async () => {
  const { service, fetch, note } = make(signedFile(list(), PEM), { enabled: false });
  await service.refresh();
  expect(fetch).not.toHaveBeenCalled();
  expect(service.show("home")).toBeNull();
  await service.note("shown", "home", "example-1");
  expect(note).not.toHaveBeenCalled();
});

it("shows nothing without the file, and asks once a day with nothing about the person", async () => {
  const { service, fetch } = make(null);
  await service.refresh();
  await service.refresh();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith(
    SPONSOR_FILE_URL,
    expect.objectContaining({ credentials: "omit", redirect: "error" }),
  );
  expect(service.show("home")).toBeNull();
});

it("refuses an unsigned, changed, old or wrongly addressed list", () => {
  const good = signedFile(list(), PEM);
  const open = (raw: string) => openSignedList(raw, PUBLIC, clock);
  expect(open(good)?.sponsors).toHaveLength(7);
  expect(open(list())).toBeNull();
  const changed = JSON.parse(good);
  changed.payload = Buffer.from(list([{ ...seven[0], id: "other" }])).toString("base64");
  expect(open(JSON.stringify(changed))).toBeNull();
  const stranger = generateKeyPairSync("ed25519").privateKey;
  const bytes = Buffer.from(list());
  expect(
    open(
      JSON.stringify({
        payload: bytes.toString("base64"),
        signature: sign(null, bytes, stranger).toString("base64"),
      }),
    ),
  ).toBeNull();
  expect(open(signedFile(list(seven, { expires: "2027-01-02T00:00:00Z" }), PEM))).toBeNull();
  expect(open(signedFile(list(seven, { on: false }), PEM))).toBeNull();
  const elsewhere = [{ ...seven[0], link: "https://elsewhere.test/x" }];
  expect(open(signedFile(list(elsewhere), PEM))).toBeNull();
  const inText = [{ id: "example-1", text: { en: "Go to www.elsewhere.test" } }];
  expect(open(signedFile(list(inText), PEM))).toBeNull();
});

it("shows seven sponsors on seven days, once each, the same in every place", async () => {
  const { service } = make(signedFile(list(), PEM));
  await service.refresh();
  const seen: string[] = [];
  for (let day = 0; day < 7; day += 1) {
    const id = service.show("home")?.id ?? "";
    expect(service.show("connections")?.id).toBe(id);
    expect(service.show("help")?.id).toBe(id);
    seen.push(id);
    tomorrow();
  }
  expect(new Set(seen).size).toBe(7);
});

it("skips one outside its dates, place, country or language", async () => {
  const sponsors = [
    { id: "past", text: { en: "a" }, to: "2027-01-04" },
    { id: "later", text: { en: "b" }, from: "2027-01-06" },
    { id: "abroad", text: { en: "c" }, countries: ["US"] },
    { id: "french", text: { en: "d" }, languages: ["fr"] },
    { id: "fits", text: { en: "e" }, places: ["home"] },
  ];
  const { service } = make(signedFile(list(sponsors), PEM));
  await service.refresh();
  expect(service.show("home")?.id).toBe("fits");
  expect(service.show("help")).toBeNull();
});

it("counts for each sponsor and place, once a day, and two quick clicks as one", async () => {
  const { service, note, open } = make(signedFile(list(), PEM));
  await service.refresh();
  const id = service.show("home")?.id ?? "";
  await service.note("shown", "home", id);
  await service.note("shown", "home", id);
  await service.note("clicked", "home", id);
  await service.note("clicked", "home", id);
  await service.note("shown", "home", "made-up");
  expect(note.mock.calls).toEqual([
    ["shown", { sponsor: id, place: "home" }],
    ["clicked", { sponsor: id, place: "home" }],
  ]);
  const url = new URL(open.mock.calls[0]?.[0] ?? "");
  expect(url.origin + url.pathname).toBe(`https://sahkarmi.site/go/${id}`);
  expect(url.searchParams.get("utm_campaign")).toBe(id);
  expect(url.searchParams.get("click_id")).toMatch(/^[0-9a-f-]{36}$/);
});

it("a closed place rests for 7 days and that sponsor never comes back", async () => {
  const { service, note } = make(signedFile(list(), PEM));
  await service.refresh();
  const id = service.show("home")?.id ?? "";
  await service.note("closed", "home", id);
  expect(note).toHaveBeenCalledWith("closed", { sponsor: id, place: "home" });
  expect(service.show("home")).toBeNull();
  // The next one takes its day in the other places, also after a restart.
  const again = make(null).service;
  expect(again.show("help")?.id).toBeTruthy();
  expect(again.show("help")?.id).not.toBe(id);
  for (let day = 0; day < 7; day += 1) tomorrow();
  expect(again.show("home")?.id).toBeTruthy();
  expect(again.show("home")?.id).not.toBe(id);
});

it("keeps to the most times a day one copy may see it", async () => {
  const { service } = make(signedFile(list([{ ...seven[0], perDay: 2 }]), PEM));
  await service.refresh();
  for (let n = 0; n < 2; n += 1) await service.note("shown", "home", "example-1");
  expect(service.show("home")).toBeNull();
  tomorrow();
  expect(service.show("home")?.id).toBe("example-1");
});

it("goes off within a day when the file is taken away", async () => {
  const first = make(signedFile(list(), PEM));
  await first.service.refresh();
  tomorrow();
  const second = make(null);
  expect(second.service.show("home")).not.toBeNull();
  await second.service.refresh();
  expect(second.service.show("home")).toBeNull();
});

it("has a correct example list and a redirect page that carries only our own words", () => {
  const example = JSON.parse(readFileSync("deploy/sponsors/sponsors.example.json", "utf8"));
  const shown = JSON.stringify(example);
  expect(readSponsorList(shown, new Date("2027-01-10"))?.sponsors).toHaveLength(7);
  for (const one of example.sponsors) expect(Object.keys(one.text)).toHaveLength(17);
  const page = goPage("https://example.com/p?a=1&b=2");
  expect(page).toContain('new URL("https://example.com/p?a=1&b=2")');
  expect(page).toContain("noindex");
  expect(() => goPage("http://example.com")).toThrow();
});
