import { mkdir, mkdtemp, rm, truncate, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DASHBOARD_POLICY, PREVIEW_POLICY, serveAttachment } from "./app-schemes";

let root = "";
let folder = "";
const mailbox = {
  resolveAttachment: async (id: string) =>
    id === "att-1" || id === "in-place"
      ? {
          path: join(folder, "report.html"),
          mimeType: "text/html",
          ...(id === "in-place" ? { alone: true } : {}),
        }
      : null,
};
const folders = () => ({ botsRoot: join(root, "bots"), sharedRoots: () => [join(root, "shared")] });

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

  it("serves only the file itself when it is the person's own, not what lies beside it", async () => {
    const own = "sahkarmi-attachment://preview/in-place/";
    expect((await get(`${own}report.html`)).status).toBe(200);
    expect((await get(`${own}assets/style.css`)).status).toBe(404);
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

describe("a result saved outside the coworker's folders (A13 point 35)", () => {
  it("is served only when the backend recorded that very file", async () => {
    const page = join(folder, "report.html");
    const id = (path: string) => Buffer.from(path, "utf8").toString("base64url");
    const known = { ...folders(), isResultFile: (path: string) => path === page };
    const local = (path: string) => ({ url: `sahkarmi-attachment://local/${id(path)}` });
    expect((await serveAttachment(local(page), mailbox, known)).status).toBe(200);
    expect((await serveAttachment(local(page), mailbox, folders())).status).toBe(404);
    const other = join(root, "transfers", "secret.txt");
    expect((await serveAttachment(local(other), mailbox, known)).status).toBe(404);
    const preview = {
      url: `sahkarmi-attachment://preview/${encodeURIComponent(`local:${id(page)}`)}/report.html`,
    };
    expect((await serveAttachment(preview, mailbox, known)).status).toBe(200);
    expect((await serveAttachment(preview, mailbox, folders())).status).toBe(404);
  });
});

describe("a dashboard in the preview (C4)", () => {
  it("is drawn by the app, in the asked language, with every script off", async () => {
    const folder = await mkdtemp(join(tmpdir(), "dash-"));
    const path = join(folder, "Sales.dashboard");
    await writeFile(
      path,
      JSON.stringify({ title: "Sales", numbers: [{ label: "Orders", value: "7" }] }),
    );
    const sources = { resolveAttachment: async () => ({ path, mimeType: "application/json" }) };
    const get = (name: string) =>
      serveAttachment({ url: `sahkarmi-attachment://preview/a1/${name}?lang=de` }, sources, {
        botsRoot: folder,
        sharedRoots: () => [folder],
      });
    const page = await get("Sales.dashboard");
    expect(page.headers.get("Content-Type")).toContain("text/html");
    expect(page.headers.get("Content-Security-Policy")).toBe(DASHBOARD_POLICY);
    expect(DASHBOARD_POLICY).not.toContain("script");
    expect(await page.text()).toContain("Zuletzt aktualisiert");
    // A file that cannot be drawn says why, and never shows its own code.
    await writeFile(path, "<script>x</script>");
    expect(await (await get("Sales.dashboard")).text()).toContain("not valid JSON");
    await rm(folder, { recursive: true, force: true });
  });

  it("passes a long video on piece by piece, never whole in memory", async () => {
    const path = join(folder, "report.html");
    await truncate(path, 128 * 1024 * 1024);
    const before = process.memoryUsage().arrayBuffers;
    const response = await get("sahkarmi-attachment://file/att-1");
    const reader = response.body?.getReader();
    const first = await reader?.read();
    expect(new TextDecoder().decode(first?.value?.slice(0, 15))).toBe("<h1>Report</h1>");
    expect(process.memoryUsage().arrayBuffers - before).toBeLessThan(50 * 1024 * 1024);
    await reader?.cancel();
  });

  it("gives the asked part of a video, so that jumping in it works", async () => {
    const path = join(folder, "report.html");
    const part = async (range: string) => {
      const response = await serveAttachment(
        { url: "sahkarmi-attachment://file/att-1", headers: new Headers({ Range: range }) },
        mailbox,
        folders(),
      );
      const { status, headers } = response;
      return [status, headers.get("Content-Range"), await response.text()];
    };
    await writeFile(path, "0123456789");
    expect((await get("sahkarmi-attachment://file/att-1")).headers.get("Accept-Ranges")).toBe(
      "bytes",
    );
    expect(await part("bytes=2-4")).toEqual([206, "bytes 2-4/10", "234"]);
    expect(await part("bytes=7-")).toEqual([206, "bytes 7-9/10", "789"]);
    expect(await part("bytes=-3")).toEqual([206, "bytes 7-9/10", "789"]);
    expect(await part("bytes=8-99")).toEqual([206, "bytes 8-9/10", "89"]);
    expect(await part("bytes=10-")).toEqual([416, "bytes */10", ""]);
    // Anything else is answered with the whole file, as before.
    for (const other of ["bytes=0-1,4-5", "lines=1-2", "bytes=-", "bytes=5-2"])
      expect(await part(other)).toEqual([200, null, "0123456789"]);
  });
});
