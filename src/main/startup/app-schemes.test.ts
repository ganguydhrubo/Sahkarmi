import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PREVIEW_POLICY, serveAttachment } from "./app-schemes";

let root = "";
let folder = "";
const mailbox = {
  resolveAttachment: async (id: string) =>
    id === "att-1" ? { path: join(folder, "report.html"), mimeType: "text/html" } : null,
};
const folders = () => ({ botsRoot: join(root, "bots"), sharedRoot: join(root, "shared") });

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "schemes-"));
  folder = join(root, "transfers", "msg-1");
  await mkdir(join(folder, "assets"), { recursive: true });
  await writeFile(join(folder, "report.html"), "<h1>Report</h1>");
  await writeFile(join(folder, "assets", "style.css"), "h1{color:red}");
  await writeFile(join(root, "transfers", "secret.txt"), "private");
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

const get = (url: string) => serveAttachment({ url }, mailbox, folders());

describe("Preview pages (sahkarmi-attachment://preview/...)", () => {
  it("serves the page with the strict sandbox policy, whatever the page asks for", async () => {
    const response = await get("sahkarmi-attachment://preview/att-1/report.html");
    expect(response.status).toBe(200);
    const policy = response.headers.get("Content-Security-Policy") ?? "";
    expect(policy).toBe(PREVIEW_POLICY);
    expect(policy).toContain("sandbox allow-scripts");
    expect(policy).not.toContain("allow-same-origin");
    expect(policy).toContain("connect-src 'none'");
    expect(policy).toContain("form-action 'none'");
    expect(await response.text()).toBe("<h1>Report</h1>");
  });

  it("serves the page's own files beside it", async () => {
    const response = await get("sahkarmi-attachment://preview/att-1/assets/style.css");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Security-Policy")).toBe(PREVIEW_POLICY);
  });

  it("never serves a file above the page's folder, or an unknown attachment", async () => {
    for (const url of [
      "sahkarmi-attachment://preview/att-1/../secret.txt",
      "sahkarmi-attachment://preview/att-1/%2E%2E/secret.txt",
      "sahkarmi-attachment://preview/att-1/..%2Fsecret.txt",
      "sahkarmi-attachment://preview/att-2/report.html",
      "sahkarmi-attachment://preview/att-1",
    ]) {
      expect((await get(url)).status, url).toBe(404);
    }
  });
});

describe("chat files (sahkarmi-attachment://file/...)", () => {
  it("still serves a chat file as before, without the preview policy", async () => {
    const response = await get("sahkarmi-attachment://file/att-1");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Security-Policy")).toBeNull();
  });
});
