// Serves the website/ folder on this computer to look at it before it goes live.
// Usage: node scripts/serve-website.mjs [port]   (default 4173)
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../website");
const port = Number(process.argv[2] ?? 4173);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
};

createServer(async (request, response) => {
  let path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  if (path.endsWith("/")) path += "index.html";
  const file = join(root, path);
  if (!file.startsWith(root)) {
    response.writeHead(403).end();
    return;
  }
  for (const candidate of [file, `${file}.html`, join(file, "index.html")]) {
    try {
      const body = await readFile(candidate);
      response.writeHead(200, {
        "content-type": types[extname(candidate)] ?? "application/octet-stream",
        "cache-control": "no-store",
      });
      response.end(body);
      return;
    } catch {
      /* try the next spelling */
    }
  }
  response.writeHead(404, { "content-type": "text/plain" }).end("Not found");
}).listen(port, () => console.log(`Website: http://localhost:${port}/`));
