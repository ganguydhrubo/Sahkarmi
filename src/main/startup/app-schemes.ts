import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, isAbsolute, join, relative, resolve } from "node:path";
import { Readable } from "node:stream";
import { isUnderRoots, localAttachmentPath, mimeTypeFor } from "../../backend/attachment-text";
import { dashboardPage } from "../../backend/dashboard-page";
import { isDashboardFile, parseDashboard } from "../../shared/dashboard";

/** The two schemes the app registers as privileged, in registration order. */
export const APP_SCHEME = "sahkarmi-app";
export const ATTACHMENT_SCHEME = "sahkarmi-attachment";

/** The host the renderer page is served from: `sahkarmi-app://app/index.html`. */
const APP_HOST = "app";
/** Attachment host for files under the coworker folders, addressed by their encoded path. */
const LOCAL_HOST = "local";
/** The Preview pane's web pages: `preview/<attachment id>/<file or sibling path>`. */
const PREVIEW_HOST = "preview";

/**
 * Every previewed page gets this policy whatever it asks for: it runs in its own opaque
 * origin (sandbox), its scripts stay inside, it reaches no network, posts no forms, opens no
 * frames or windows, and loads only its own files (owner, 18 Dec).
 */
export const PREVIEW_POLICY = [
  "sandbox allow-scripts",
  "default-src 'none'",
  "script-src 'unsafe-inline' sahkarmi-attachment:",
  "style-src 'unsafe-inline' sahkarmi-attachment:",
  "img-src sahkarmi-attachment: data: blob:",
  "media-src sahkarmi-attachment: data: blob:",
  "font-src sahkarmi-attachment: data:",
  "connect-src 'none'",
  "form-action 'none'",
  "frame-src 'none'",
  "worker-src 'none'",
  "base-uri 'none'",
].join("; ");

const RENDERER_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

export interface SchemeRequest {
  url: string;
  headers?: Headers;
}

export interface AttachmentSources {
  /** `alone`: the person's own file where it lies; what is beside it is not part of the chat. */
  resolveAttachment(
    id: string,
  ): Promise<{ path: string; mimeType: string; alone?: boolean } | null>;
}

export interface CoworkerFolders {
  botsRoot: string;
  sharedRoots: () => string[];
  /** A result a coworker saved somewhere else, recorded by the backend (A13 point 35). */
  isResultFile?: (path: string) => boolean;
}

function mayServe(path: string, folders: CoworkerFolders): boolean {
  return (
    isUnderRoots(path, [folders.botsRoot, ...folders.sharedRoots()]) ||
    folders.isResultFile?.(path) === true
  );
}

/** Files up to this size are read at once; larger ones are streamed. */
const MAX_WHOLE_BYTES = 8 * 1024 * 1024;

function notFound(): Response {
  return new Response("Not found", { status: 404 });
}

/** "bytes=2-4", "bytes=7-", "bytes=-3": the asked part; null: the whole file is given. */
function askedPart(range: string | null | undefined, size: number) {
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(range ?? "") ?? [];
  if ((!from && !to) || size === 0) return null;
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  if (start < size && end < start) return null;
  return { start, end };
}

async function fileResponse(
  path: string,
  headers: Record<string, string>,
  request?: SchemeRequest,
): Promise<Response> {
  const { size } = await stat(path);
  const always = {
    ...headers,
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  const part = askedPart(request?.headers?.get("Range"), size);
  if (part && part.start >= size)
    return new Response(null, {
      status: 416,
      headers: { ...always, "Content-Range": `bytes */${size}` },
    });
  if (part)
    return new Response(
      Readable.toWeb(createReadStream(path, part)) as ReadableStream<Uint8Array>,
      {
        status: 206,
        headers: {
          ...always,
          "Content-Length": String(part.end - part.start + 1),
          "Content-Range": `bytes ${part.start}-${part.end}/${size}`,
        },
      },
    );
  // A long video is passed on piece by piece: read whole, it would sit in memory.
  const body =
    size > MAX_WHOLE_BYTES
      ? (Readable.toWeb(createReadStream(path)) as ReadableStream<Uint8Array>)
      : new Uint8Array(await readFile(path));
  return new Response(body, { status: 200, headers: always });
}

/** The content type for a file of the renderer build, by its extension. */
export function rendererContentType(path: string): string {
  return RENDERER_TYPES[extname(path).toLowerCase()] ?? "application/octet-stream";
}

/** Answers `sahkarmi-app://app/...` from the renderer folder only. */
export async function serveRendererFile(
  request: SchemeRequest,
  rendererRoot: string,
): Promise<Response> {
  try {
    const url = new URL(request.url);
    if (url.hostname !== APP_HOST) return notFound();
    const pathname = url.pathname === "/" || url.pathname === "" ? "/index.html" : url.pathname;
    const decoded = decodeURIComponent(pathname);
    const root = resolve(rendererRoot);
    const file = resolve(join(root, decoded));
    const inside = relative(root, file);
    if (inside === "" || inside.startsWith("..") || isAbsolute(inside)) return notFound();
    return await fileResponse(file, { "Content-Type": rendererContentType(file) });
  } catch {
    return notFound();
  }
}

/** Answers `sahkarmi-attachment://<host>/<id>`: chat attachments and coworker files. */
export async function serveAttachment(
  request: SchemeRequest,
  mailbox: AttachmentSources,
  folders: CoworkerFolders,
): Promise<Response> {
  try {
    const url = new URL(request.url);
    if (url.hostname === PREVIEW_HOST) return await servePreview(url, mailbox, folders);
    const id = url.pathname.split("/").filter(Boolean).at(-1);
    if (!id) return notFound();
    const inline = { "Content-Disposition": "inline" };
    if (url.hostname === LOCAL_HOST) {
      const path = localAttachmentPath(`local:${id}`);
      if (!path || !mayServe(path, folders)) return notFound();
      return await fileResponse(path, { ...inline, "Content-Type": mimeTypeFor(path) }, request);
    }
    const stored = await mailbox.resolveAttachment(id);
    if (!stored) return notFound();
    return await fileResponse(stored.path, { ...inline, "Content-Type": stored.mimeType }, request);
  } catch {
    return notFound();
  }
}

/**
 * A previewed page and the files beside it: `preview/<id>/<name>` is the attachment itself;
 * any other path is a file in the same folder, never above it (no traversal).
 */
async function servePreview(
  url: URL,
  mailbox: AttachmentSources,
  folders: CoworkerFolders,
): Promise<Response> {
  const [rawId, ...rest] = url.pathname.split("/").filter(Boolean);
  if (!rawId || rest.length === 0) return notFound();
  const id = decodeURIComponent(rawId);
  let entry: string | null = null;
  let alone = false;
  if (id.startsWith("local:")) {
    const path = localAttachmentPath(id);
    entry = path && mayServe(path, folders) ? path : null;
  } else {
    const stored = await mailbox.resolveAttachment(id);
    entry = stored?.path ?? null;
    alone = stored?.alone === true;
  }
  if (!entry) return notFound();
  const folder = resolve(entry, "..");
  const wanted = rest.map((part) => decodeURIComponent(part)).join("/");
  const file = wanted === basenameOf(entry) ? entry : resolve(join(folder, wanted));
  if (alone && file !== entry) return notFound();
  const inside = relative(folder, file);
  if (inside === "" || inside.startsWith("..") || isAbsolute(inside)) return notFound();
  if (isDashboardFile(file)) return await serveDashboard(file, url.searchParams.get("lang"));
  return await fileResponse(file, {
    "Content-Type": mimeTypeFor(file),
    "Content-Security-Policy": PREVIEW_POLICY,
    "Content-Disposition": "inline",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-site",
  });
}

/** A dashboard's page is drawn here from its data: still, with no script and no address. */
export const DASHBOARD_POLICY = "sandbox; default-src 'none'; style-src 'unsafe-inline'";

async function serveDashboard(file: string, language: string | null): Promise<Response> {
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": DASHBOARD_POLICY,
    "Content-Disposition": "inline",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-site",
  };
  return new Response(await dashboardFilePage(file, { language: language ?? undefined }), {
    headers,
  });
}

/** Also says plainly what is wrong with a file that cannot be drawn. */
export async function dashboardFilePage(
  file: string,
  options: { language?: string; print?: boolean },
): Promise<string> {
  const [text, info] = await Promise.all([readFile(file, "utf8"), stat(file)]);
  try {
    return dashboardPage(parseDashboard(text), { ...options, updatedAt: info.mtime });
  } catch (error) {
    if (options.print) throw error;
    const reason = error instanceof Error ? error.message : "The dashboard cannot be read.";
    return `<!doctype html><meta charset="utf-8"><p style="font:14px system-ui;color:#5e6a8f">${reason.replace(/[<&]/g, "")}</p>`;
  }
}

function basenameOf(path: string): string {
  return path.split(/[\\/]/).at(-1) ?? path;
}
