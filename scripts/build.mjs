import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateSubjectPages } from "./seo-pages.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "site");
const output = path.join(root, "dist");
const rawUrl = process.env.SITE_URL || "http://localhost:4173";
let siteUrl;
try {
  const parsed = new URL(rawUrl);
  if (!/^https?:$/.test(parsed.protocol) || parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error();
  if (parsed.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(parsed.hostname)) throw new Error();
  siteUrl = parsed.origin.replace(/\/$/, "");
} catch { throw new Error("SITE_URL https URL болуы керек (немесе тек localhost). Жариялау алдында production доменін нақты бер."); }

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(source, output, { recursive: true });
const publicUrls = await generateSubjectPages(output, siteUrl);
const indexPath = path.join(output, "index.html");
const siteData = JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: "Дайын — тегін ҰБТ дайындығы", url: `${siteUrl}/`, inLanguage: "kk" }).replace(/</g, "\\u003c");
const index = (await readFile(indexPath, "utf8"))
  .replace("<!-- generated:canonical -->", `<link rel="canonical" href="${siteUrl}/">`)
  .replace("<!-- generated:structured-data -->", `<script type="application/ld+json">${siteData}</script>`);
await writeFile(indexPath, index);
await writeFile(path.join(output, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /data/questions/\nSitemap: ${siteUrl}/sitemap.xml\n`);
await writeFile(path.join(output, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicUrls.map((url) => `  <url><loc>${url}</loc></url>`).join("\n")}\n</urlset>\n`);
if (siteUrl.startsWith("https://")) {
  const headersPath = path.join(output, "_headers");
  await writeFile(headersPath, `${await readFile(headersPath, "utf8")}  Strict-Transport-Security: max-age=31536000; includeSubDomains\n`);
}
console.log(`Static output built: ${path.relative(root, output)} (${publicUrls.length} indexable pages, SITE_URL=${siteUrl})`);
