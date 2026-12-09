import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const read = async (file) => readFile(path.join(dist, file), "utf8");
const manifest = JSON.parse(await readFile(path.join(root, "site/data/manifest.json"), "utf8"));
const sitemap = await read("sitemap.xml");
const robots = await read("robots.txt");
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const errors = [];
const origin = new URL(urls[0] || "http://localhost:4173/").origin;
const expected = ["/", "/subjects/", ...manifest.subjects.map((subject) => `/subjects/${subject.id}/`)];
if (urls.length !== expected.length || new Set(urls).size !== expected.length) errors.push(`Sitemap should contain ${expected.length} unique public URLs; found ${urls.length}.`);
for (const pathname of expected) if (!urls.includes(`${origin}${pathname}`)) errors.push(`Sitemap missing ${pathname}`);
if (!robots.includes(`${origin}/sitemap.xml`) || !robots.includes("Disallow: /data/questions/")) errors.push("robots.txt must point to the sitemap and hide raw question banks.");

const pages = [
  ["index.html", `${origin}/`, "WebSite"],
  ["subjects/index.html", `${origin}/subjects/`, "CollectionPage"],
  ...manifest.subjects.map((subject) => [`subjects/${subject.id}/index.html`, `${origin}/subjects/${subject.id}/`, "WebPage"]),
];
for (const [file, canonical, expectedType] of pages) {
  let html;
  try { html = await read(file); } catch { errors.push(`Built page is missing: ${file}`); continue; }
  if (html.length < 1000) errors.push(`${file}: page content is unexpectedly short.`);
  if (!html.includes(`rel="canonical" href="${canonical}"`)) errors.push(`${file}: canonical link is missing or incorrect.`);
  if (!/<meta name="description" content="[^"]+"\s*\/?\s*>/.test(html)) errors.push(`${file}: meta description is missing.`);
  const script = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!script) errors.push(`${file}: structured data is missing.`);
  else {
    try { if (JSON.parse(script[1])["@type"] !== expectedType) errors.push(`${file}: structured data type is wrong.`); }
    catch { errors.push(`${file}: structured data JSON is invalid.`); }
  }
}
for (const subject of manifest.subjects) {
  const html = await read(`subjects/${subject.id}/index.html`);
  if (!html.includes("official-section") && !html.includes("guide-sections")) errors.push(`${subject.id}: official subject sections were not rendered.`);
  const bankPath = path.join(dist, "data", subject.file);
  let builtBank;
  try { builtBank = await readFile(bankPath, "utf8"); }
  catch (error) {
    if (error.code !== "ENOENT") throw error;
    builtBank = null;
  }
  if (!subject.approvedQuestionCount) {
    if (builtBank !== null) errors.push(`${subject.id}: public build exposes a question bank with no approved questions.`);
    continue;
  }
  if (builtBank === null) {
    errors.push(`${subject.id}: approved question bank is missing from the public build.`);
    continue;
  }
  const questions = JSON.parse(builtBank).topics.flatMap((topic) => topic.questions);
  const sourceBank = JSON.parse(await readFile(path.join(root, "site", "data", subject.file), "utf8"));
  const approvedIds = sourceBank.topics.flatMap((topic) => topic.questions).filter((question) => question.reviewStatus === "approved").map((question) => question.id).sort();
  const builtIds = questions.map((question) => question.id).sort();
  if (questions.some((question) => question.reviewStatus !== "approved")) errors.push(`${subject.id}: public question JSON contains an unapproved question.`);
  if (JSON.stringify(builtIds) !== JSON.stringify(approvedIds)) errors.push(`${subject.id}: public question JSON does not match the approved source records.`);
}
const guideCss = await stat(path.join(dist, "subject-guide.css")).catch(() => null);
if (!guideCss?.isFile()) errors.push("Subject guide stylesheet is missing from the build.");
if (errors.length) {
  console.error(`Build checks failed (${errors.length}):\n- ${errors.join("\n- ")}`);
  process.exitCode = 1;
} else console.log(`Build checks passed: ${pages.length} canonical pages, sitemap/robots metadata and structured data verified.`);
