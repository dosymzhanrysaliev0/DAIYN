import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const selected = process.argv[2] || "dist";
const base = path.resolve(root, selected);
if (!base.startsWith(`${root}${path.sep}`)) throw new Error("Serve path must stay inside project.");
const mime = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".xml": "application/xml; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };
const folder = path.basename(base);
const port = Number(process.env.PORT || (["admin", "dist-admin"].includes(folder) ? 4174 : 4173));
const host = process.env.MEJE_PREVIEW_HOST || "127.0.0.1";
const noindex = ["dist-preview", "dist-dev", "dist-admin"].includes(folder);
const headersFile = await readFile(path.join(base, "_headers"), "utf8").catch((error) => {
  if (error.code !== "ENOENT" || folder.startsWith("dist") && folder !== "dist-admin") throw error;
  return "";
});
const headers = { "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" };
let globalRule = false;
for (const line of headersFile.split("\n")) {
  if (!line.trim() || line.trimStart().startsWith("#")) continue;
  if (!/^\s/.test(line)) { globalRule = line.trim() === "/*"; continue; }
  const colon = line.indexOf(":");
  if (!globalRule || colon < 0) continue;
  const name = line.slice(0, colon).trim();
  if (name.toLowerCase() !== "strict-transport-security") headers[name] = line.slice(colon + 1).trim();
}
if (noindex) headers["X-Robots-Tag"] = "noindex, nofollow";
if (folder === "dist-admin") {
  headers["Content-Security-Policy"] = "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
}
const server = createServer(async (request, response) => {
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
    const data = request.method === "HEAD" ? undefined : await readFile(file);
    response.writeHead(200, { ...headers, "Content-Type": mime[path.extname(file)] || "application/octet-stream" });
    response.end(data);
  } catch {
    response.writeHead(404, { ...headers, "Content-Type": "text/html; charset=utf-8" });
    try { response.end(await readFile(path.join(base, "404.html"))); } catch { response.end("Not found"); }
  }
});
server.listen(port, host, () => console.log(`Local preview listening on ${host}:${port}`));
