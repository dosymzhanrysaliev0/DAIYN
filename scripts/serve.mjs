import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const selected = process.argv[2] || "dist";
const base = path.resolve(root, selected);
if (!base.startsWith(`${root}${path.sep}`)) throw new Error("Serve path must stay inside project.");
const mime = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };
const folder = path.basename(base);
const port = Number(process.env.PORT || (["admin", "dist-admin"].includes(folder) ? 4174 : 4173));
const noindex = ["dist-preview", "dist-dev", "dist-admin"].includes(folder);
const server = createServer(async (request, response) => {
  if (noindex) response.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (folder === "dist-admin") {
    response.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  }
  try {
    const raw = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    const relative = raw === "/" ? "index.html" : raw.replace(/^\/+/, "");
    let file = path.resolve(base, relative);
    if (!file.startsWith(`${base}${path.sep}`)) throw new Error("Path outside site root");
    let info = await stat(file);
    if (info.isDirectory()) {
      file = path.join(file, "index.html");
      info = await stat(file);
    }
    if (!info.isFile()) throw new Error("Not a file");
    response.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" });
    response.end(await readFile(file));
  } catch {
    response.writeHead(404, { "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff" });
    try { response.end(await readFile(path.join(base, "404.html"))); } catch { response.end("Not found"); }
  }
});
server.listen(port, "127.0.0.1", () => console.log(`Local preview: http://127.0.0.1:${port}`));
