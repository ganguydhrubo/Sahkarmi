import { readFile } from "node:fs/promises";
import { extname, isAbsolute, join, relative, resolve } from "node:path";
import { isUnderRoots, localAttachmentPath, mimeTypeFor } from "../../backend/attachment-text";

/** The two schemes the app registers as privileged, in registration order. */
export const APP_SCHEME = "sahkarmi-app";
export const ATTACHMENT_SCHEME = "sahkarmi-attachment";

/** The host the renderer page is served from: `sahkarmi-app://app/index.html`. */
const APP_HOST = "app";
/** Attachment host for files under the coworker folders, addressed by their encoded path. */
const LOCAL_HOST = "local";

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
}

export interface AttachmentSources {
  resolveAttachment(id: string): Promise<{ path: string; mimeType: string } | null>;
}

export interface CoworkerFolders {
  botsRoot: string;
  sharedRoot: string;
}

function notFound(): Response {
  return new Response("Not found", { status: 404 });
}

async function fileResponse(path: string, headers: Record<string, string>): Promise<Response> {
  const bytes = await readFile(path);
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { ...headers, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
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
    const id = url.pathname.split("/").filter(Boolean).at(-1);
    if (!id) return notFound();
    const inline = { "Content-Disposition": "inline" };
    if (url.hostname === LOCAL_HOST) {
      const path = localAttachmentPath(`local:${id}`);
      if (!path || !isUnderRoots(path, [folders.botsRoot, folders.sharedRoot])) return notFound();
      return await fileResponse(path, { ...inline, "Content-Type": mimeTypeFor(path) });
    }
    const stored = await mailbox.resolveAttachment(id);
    if (!stored) return notFound();
    return await fileResponse(stored.path, { ...inline, "Content-Type": stored.mimeType });
  } catch {
    return notFound();
  }
}
