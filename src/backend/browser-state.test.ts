// @vitest-environment node

import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { browserPagesFromAudit, persistentBrowserUrl } from "./browser-state";

describe("persistentBrowserUrl", () => {
  it("drops a user name and password from the saved address", () => {
    expect(persistentBrowserUrl("https://ana:hunter2@portal.example.org/inbox?x=1")).toBe(
      "https://portal.example.org/inbox?x=1",
    );
    expect(persistentBrowserUrl("http://only-user@intranet.local:8080/")).toBe(
      "http://intranet.local:8080/",
    );
  });

  it("keeps path, query, port and hash routes", () => {
    const address = "https://app.example.net:4443/a/b?q=two%20words&n=3#/reports/7";
    expect(persistentBrowserUrl(address)).toBe(address);
  });

  it("returns the normalised URL form", () => {
    expect(persistentBrowserUrl("https://EXAMPLE.com")).toBe("https://example.com/");
  });

  it("throws on an address that is not a URL", () => {
    expect(() => persistentBrowserUrl("not a url")).toThrow();
  });
});

describe("browserPagesFromAudit", () => {
  let folder = "";

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "browser-state-spec-"));
  });

  afterAll(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  async function auditFile(name: string, content: string): Promise<string> {
    const path = join(folder, name);
    await writeFile(path, content, "utf8");
    return path;
  }

  it("reads an existing permission-audit.json in the stored format", async () => {
    const fixture = {
      version: 1,
      entries: [
        {
          id: "a1",
          at: "2026-10-01T10:00:00.000Z",
          botId: "bot-tax",
          provider: "codex",
          category: "browser",
          action: "Open https://www.gst.gov.in/login in the browser",
          level: "ask",
          effective: "ask",
          decision: "approved",
          reason: "Owner approved",
        },
        {
          id: "a2",
          at: "2026-10-01T10:01:00.000Z",
          botId: null,
          provider: "codex",
          category: "browser",
          action: "Open https://ignored.example.com",
          level: "ask",
          effective: "ask",
          decision: "approved",
          reason: "",
        },
        {
          id: "a3",
          at: "2026-10-01T10:02:00.000Z",
          botId: "bot-files",
          provider: "claude",
          category: "files",
          action: "Write C:\\Users\\me\\notes.txt",
          level: "allow",
          effective: "allow",
          decision: "allowed",
          reason: "",
        },
        {
          id: "a4",
          at: "2026-10-01T10:03:00.000Z",
          botId: "bot-tax",
          provider: "codex",
          category: "browser",
          action: "Visit http://example.com/a?b=1, then https://second.example.com",
          level: "ask",
          effective: "ask",
          decision: "allowed",
          reason: "",
        },
      ],
    };
    const path = await auditFile("permission-audit.json", JSON.stringify(fixture, null, 2));
    await expect(browserPagesFromAudit(path)).resolves.toEqual([
      { botId: "bot-tax", url: "https://www.gst.gov.in/login" },
      { botId: "bot-tax", url: "http://example.com/a?b=1," },
    ]);
  });

  it("keeps duplicates in file order", async () => {
    const path = await auditFile(
      "dupes.json",
      JSON.stringify({
        entries: [
          { botId: "b", action: "https://x.example/1" },
          { botId: "a", action: "see https://x.example/2" },
          { botId: "b", action: "https://x.example/1" },
        ],
      }),
    );
    await expect(browserPagesFromAudit(path)).resolves.toEqual([
      { botId: "b", url: "https://x.example/1" },
      { botId: "a", url: "https://x.example/2" },
      { botId: "b", url: "https://x.example/1" },
    ]);
  });

  it("skips entries without a string bot id or a web address", async () => {
    const path = await auditFile(
      "skips.json",
      JSON.stringify({
        entries: [
          { botId: 7, action: "https://x.example/" },
          { botId: "b", action: 42 },
          { botId: "b", action: "ftp://files.example/" },
          { botId: "b" },
          { action: "https://x.example/" },
        ],
      }),
    );
    await expect(browserPagesFromAudit(path)).resolves.toEqual([]);
  });

  it("returns an empty list when entries are missing", async () => {
    const path = await auditFile("no-entries.json", JSON.stringify({ version: 1 }));
    await expect(browserPagesFromAudit(path)).resolves.toEqual([]);
  });

  it("never throws for a missing, broken or odd file", async () => {
    await expect(browserPagesFromAudit(join(folder, "absent.json"))).resolves.toEqual([]);
    const broken = await auditFile("broken.json", "{ not json");
    await expect(browserPagesFromAudit(broken)).resolves.toEqual([]);
    const odd = await auditFile("odd.json", JSON.stringify({ entries: "nope" }));
    await expect(browserPagesFromAudit(odd)).resolves.toEqual([]);
  });
});
