import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseSiteNotes, SITE_NOTES_MAX_BYTES, SiteNotesService } from "./site-notes";
import { sanitizeUsageEvent } from "./usage-events";

const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});
async function folder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "sahkarmi-site-notes-"));
  roots.push(root);
  return root;
}

const GOOD = {
  v: 1,
  questions: [
    {
      id: "q1",
      after_tasks: 3,
      text: {
        en: "What do you use Sahkarmi for most?",
        hi: "आप Sahkarmi का सबसे ज़्यादा किस काम में उपयोग करते हैं?",
      },
      choices: [{ en: "accounts" }, { en: "sales" }, { en: "other" }],
    },
    {
      id: "q2",
      with: "q1",
      text: { en: "Alone or team?" },
      choices: [{ en: "alone" }, { en: "team" }],
    },
    {
      id: "q4",
      after_tasks: 10,
      after_days: 7,
      text: { en: "How would you feel without Sahkarmi?" },
      choices: [{ en: "very" }, { en: "somewhat" }, { en: "not" }],
    },
  ],
  pro: {
    on: false,
    title: { en: "Sahkarmi Pro" },
    lines: [{ en: "The app stays free." }],
    features: [{ en: "No limits" }, { en: "Team sharing" }],
    prices: [{ en: "under $4" }, { en: "$4-10" }],
    buttons: [{ id: "b1", text: { en: "Tell me" }, link: "https://sahkarmi.site/pro" }],
    waitlist: true,
  },
  notes: [
    { id: "n1", text: { en: "New: workflows." }, link: "https://sahkarmi.site/changelog.html" },
  ],
};

function service(
  root: string,
  over: Partial<{
    fetch: typeof fetch;
    now: () => Date;
    finished: number;
    installDay: string | null;
    language: string;
  }> = {},
) {
  const events: Array<Record<string, unknown>> = [];
  const now = over.now ?? (() => new Date("2026-12-11T10:00:00"));
  const svc = new SiteNotesService(root, {
    url: "https://example.test/app/notes.json",
    relayUrl: "https://relay.test/exec",
    fetch: over.fetch ?? (async () => new Response(JSON.stringify(GOOD), { status: 200 })),
    now,
    version: "0.41.0",
    language: () => over.language ?? "en",
    finishedTasks: () => over.finished ?? 0,
    installDay: () => (over.installDay === undefined ? "2026-12-01" : over.installDay),
    record: (name, fields) => {
      const event = sanitizeUsageEvent(name, fields, now());
      expect(event, `${name} ${JSON.stringify(fields)}`).not.toBeNull();
      if (event) events.push(event);
    },
  });
  return { svc, events };
}

describe("the website's notes file is read strictly", () => {
  it("accepts a good file and the one that ships with the website", async () => {
    expect(parseSiteNotes(JSON.stringify(GOOD))).toMatchObject({
      v: 1,
      questions: [
        { id: "q1", afterTasks: 3, afterDays: 0, withId: null },
        { id: "q2", withId: "q1" },
        { id: "q4", afterTasks: 10, afterDays: 7 },
      ],
      pro: { on: false, waitlist: true },
      notes: [{ id: "n1", from: null }],
    });
    const shipped = await readFile(
      join(import.meta.dirname, "..", "..", "website", "app", "notes.json"),
      "utf8",
    );
    expect(Buffer.byteLength(shipped)).toBeLessThanOrEqual(SITE_NOTES_MAX_BYTES);
    const parsed = parseSiteNotes(shipped);
    expect(parsed?.questions.map((q) => q.id)).toEqual(["q1", "q2", "q3", "q4", "q5"]);
    expect(parsed?.pro?.on).toBe(false);
    for (const question of parsed?.questions ?? []) {
      expect(Object.keys(question.text)).toHaveLength(17);
    }
  });

  it("rejects anything that is not the fixed shape", () => {
    const bad = (change: (copy: Record<string, unknown>) => void) => {
      const copy = JSON.parse(JSON.stringify(GOOD)) as Record<string, unknown>;
      change(copy);
      return parseSiteNotes(JSON.stringify(copy));
    };
    expect(parseSiteNotes("not json")).toBeNull();
    expect(parseSiteNotes(JSON.stringify({ v: 2 }))).toBeNull();
    expect(parseSiteNotes(`${"x".repeat(SITE_NOTES_MAX_BYTES + 1)}`)).toBeNull();
    expect(
      bad((c) => (((c.questions as unknown[])[0] as Record<string, unknown>).id = "q31")),
    ).toBeNull();
    expect(
      bad(
        (c) =>
          (((c.questions as unknown[])[0] as Record<string, unknown>).text = { hi: "no english" }),
      ),
    ).toBeNull();
    expect(
      bad(
        (c) =>
          (((c.questions as unknown[])[0] as Record<string, unknown>).text = {
            en: "x".repeat(201),
          }),
      ),
    ).toBeNull();
    expect(
      bad(
        (c) =>
          (((c.questions as unknown[])[0] as Record<string, unknown>).choices = [{ en: "one" }]),
      ),
    ).toBeNull();
    expect(
      bad(
        (c) =>
          (((c.questions as unknown[])[0] as Record<string, unknown>).choices = Array(9).fill({
            en: "c",
          })),
      ),
    ).toBeNull();
    expect(
      bad((c) => (((c.questions as unknown[])[0] as Record<string, unknown>).screen = "chat-text")),
    ).toBeNull();
    expect(
      bad((c) => (((c.questions as unknown[])[1] as Record<string, unknown>).with = "q9")),
    ).toBeNull();
    expect(
      bad(
        (c) =>
          ((c.pro as Record<string, unknown>).buttons = [
            { id: "b1", text: { en: "x" }, link: "http://insecure" },
          ]),
      ),
    ).toBeNull();
    expect(bad((c) => ((c.pro as Record<string, unknown>).on = "yes"))).toBeNull();
    expect(
      bad(
        (c) =>
          (((c.notes as unknown[])[0] as Record<string, unknown>).link = "javascript:alert(1)"),
      ),
    ).toBeNull();
    expect(
      bad((c) => (((c.notes as unknown[])[0] as Record<string, unknown>).from = "yesterday")),
    ).toBeNull();
    expect(bad((c) => (c.script = "alert(1)"))).toBeNull();
    expect(
      bad(
        (c) =>
          (((c.questions as unknown[])[0] as Record<string, unknown>).text = {
            en: "ok",
            xx: "unknown language",
          }),
      ),
    ).toBeNull();
    // Missing optional parts are fine.
    expect(parseSiteNotes(JSON.stringify({ v: 1 }))).toEqual({
      v: 1,
      questions: [],
      pro: null,
      notes: [],
    });
  });
});

describe("what the window is shown", () => {
  it("asks only what is due, with the questions that go together, in the app's language", async () => {
    const root = await folder();
    const { svc } = service(root, { finished: 2, language: "hi" });
    await svc.initialize();
    expect(await svc.refresh()).toBe("updated");
    expect(svc.view().questions).toEqual([]);
    const later = service(root, { finished: 3, language: "hi" });
    await later.svc.initialize();
    const view = later.svc.view();
    expect(view.questions.map((q) => q.id)).toEqual(["q1", "q2"]);
    expect(view.questions[0]?.text).toContain("Sahkarmi का");
    expect(view.questions[1]?.choices).toEqual(["alone", "team"]);
    // q4 needs 10 tasks and 7 days.
    const much = service(root, { finished: 50, now: () => new Date("2026-12-05T10:00:00") });
    await much.svc.initialize();
    expect(much.svc.view().questions.map((q) => q.id)).toEqual(["q1", "q2"]);
    const week = service(root, { finished: 50, now: () => new Date("2026-12-09T10:00:00") });
    await week.svc.initialize();
    expect(week.svc.view().questions.map((q) => q.id)).toEqual(["q1", "q4", "q2"]);
    expect(week.svc.view().pro).toBeNull();
    expect(week.svc.view().notes).toEqual([
      { id: "n1", text: "New: workflows.", link: "https://sahkarmi.site/changelog.html" },
    ]);
  });

  it("sends only the choice number or the id, remembers the answer, and never asks again", async () => {
    const root = await folder();
    const { svc, events } = service(root, { finished: 5 });
    await svc.initialize();
    await svc.refresh();
    await svc.answer("q1", 1);
    await svc.answer("q1", 7); // out of range: ignored
    await svc.answer("q9", 0); // unknown: ignored
    await svc.skip("q2");
    await svc.note("n1", "seen");
    await svc.note("n1", "seen");
    await svc.note("n1", "clicked");
    await svc.note("n1", "hidden");
    expect(events.map((event) => [event.name, event.id, event.choice])).toEqual([
      ["question_answered", "q1", 1],
      ["question_skipped", "q2", undefined],
      ["note_seen", "n1", undefined],
      ["note_clicked", "n1", undefined],
    ]);
    expect(JSON.stringify(events)).not.toContain("accounts");
    expect(svc.view().questions).toEqual([]);
    expect(svc.view().notes).toEqual([]);
    const again = service(root, { finished: 5 });
    await again.svc.initialize();
    expect(again.svc.view().questions).toEqual([]);
  });

  it("shows the Pro offer only when the file switches it on, with no rebuild", async () => {
    const root = await folder();
    let on = false;
    const { svc, events } = service(root, {
      fetch: async () =>
        new Response(JSON.stringify({ ...GOOD, pro: { ...GOOD.pro, on } }), { status: 200 }),
    });
    await svc.initialize();
    await svc.refresh();
    expect(svc.view().pro).toBeNull();
    svc.pro("interest", "settings"); // nothing to be interested in yet: still recorded? no offer → ignored
    on = true;
    await svc.refresh();
    expect(svc.view().pro).toMatchObject({
      title: "Sahkarmi Pro",
      waitlist: true,
      buttons: [{ id: "b1" }],
    });
    svc.pro("interest", "limit");
    svc.pro("vote", 1);
    svc.pro("price", 9); // out of range
    svc.pro("button", "b1");
    svc.pro("button", "b7");
    expect(events.map((event) => event.name)).toEqual(["pro_interest", "pro_vote", "pro_button"]);
  });

  it("a gone or broken file clears the screen, a network fault keeps the last good copy", async () => {
    const root = await folder();
    let answer: () => Response | Promise<Response> = () => new Response(JSON.stringify(GOOD));
    const { svc } = service(root, { fetch: async () => answer(), finished: 5 });
    await svc.initialize();
    await svc.refresh();
    expect(svc.view().questions.length).toBeGreaterThan(0);
    answer = () => {
      throw new TypeError("fetch failed");
    };
    expect(await svc.refresh()).toBe("kept");
    expect(svc.view().questions.length).toBeGreaterThan(0);
    answer = () => new Response("<html>oops</html>", { status: 200 });
    expect(await svc.refresh()).toBe("cleared");
    expect(svc.view().questions).toEqual([]);
    answer = () => new Response(JSON.stringify(GOOD));
    await svc.refresh();
    answer = () => new Response("", { status: 404 });
    expect(await svc.refresh()).toBe("cleared");
    expect(svc.view()).toEqual({ questions: [], pro: null, notes: [] });
    answer = () =>
      new Response("x".repeat(SITE_NOTES_MAX_BYTES + 1), {
        status: 200,
        headers: { "content-length": String(SITE_NOTES_MAX_BYTES + 1) },
      });
    expect(await svc.refresh()).toBe("cleared");
  });

  it("the waiting-list email goes to the relay's own action and never into usage events", async () => {
    const root = await folder();
    const calls: Array<{ url: string; body: string }> = [];
    const { svc, events } = service(root, {
      fetch: (async (url: string, init?: RequestInit) => {
        if (String(url).includes("relay.test")) {
          calls.push({ url: String(url), body: String(init?.body) });
          return new Response(JSON.stringify({ ok: true }), { status: 200 });
        }
        return new Response(JSON.stringify(GOOD), { status: 200 });
      }) as typeof fetch,
    });
    await svc.initialize();
    await svc.refresh();
    expect(await svc.waitlist("not an email")).toEqual({ ok: false, error: "bad-email" });
    expect(await svc.waitlist(" asha@example.com ")).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      v: 1,
      event: "waitlist",
      email: "asha@example.com",
      language: "en",
      version: "0.41.0",
    });
    expect(events).toEqual([expect.objectContaining({ name: "waitlist_joined" })]);
    expect(JSON.stringify(events)).not.toContain("asha");
  });
});
