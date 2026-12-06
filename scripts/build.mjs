import { createHash } from "node:crypto";
import { readdir, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getPracticeVariantCounts } from "../site/core.js";
import { generateSubjectPages } from "./seo-pages.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "site");
const privatePreview = process.argv[2] === "--private-preview";
const output = path.join(root, privatePreview ? "dist-preview" : "dist");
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
const manifestPath = path.join(output, "data", "manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
manifest.privatePreview = privatePreview;
const revision = createHash("sha256");
for (const subject of manifest.subjects) {
  const data = await readFile(path.join(output, "data", subject.file), "utf8");
  const bank = JSON.parse(data);
  subject.bankVersion = createHash("sha256").update(data).digest("hex").slice(0, 12);
  revision.update(subject.bankVersion);
  subject.practice = {
    approved: getPracticeVariantCounts(bank).filter((variant) => variant.ready),
    checked: getPracticeVariantCounts(bank, { includeDevelopmentContent: true }).filter((variant) => variant.ready),
  };
}
await writeFile(manifestPath, JSON.stringify(manifest));
const workerPath = path.join(output, "sw.js");
const worker = await readFile(workerPath, "utf8");
const cacheVersion = revision.update(String(privatePreview)).digest("hex").slice(0, 12);
await writeFile(workerPath, worker.replace("shell-v22", `shell-v22-${cacheVersion}`));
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
if (privatePreview) {
  const files = await readdir(output, { recursive: true });
  for (const file of files.filter((entry) => entry.endsWith(".html"))) {
    const page = path.join(output, file);
    const html = await readFile(page, "utf8");
    await writeFile(page, html.replace(/<head[^>]*>/i, '$&<meta name="robots" content="noindex, nofollow">'));
  }
  await writeFile(path.join(output, "robots.txt"), "User-agent: *\nDisallow: /\n");
  const headersPath = path.join(output, "_headers");
  await writeFile(headersPath, `${await readFile(headersPath, "utf8")}  X-Robots-Tag: noindex, nofollow\n`);
}
console.log(`Static output built: ${path.relative(root, output)} (${publicUrls.length} pages${privatePreview ? ", noindex" : ""}, SITE_URL=${siteUrl})`);
