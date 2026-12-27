import { createHash } from "node:crypto";
import { readdir, cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fullExamSubjectReadiness, getPracticeVariantCounts, PRACTICE_POOL_SIZE, validateExamConfiguration } from "../site/core.js";
import { generateSubjectPages } from "./seo-pages.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "site");
const privatePreview = process.argv[2] === "--private-preview";
const sourcePreview = process.argv[2] === "--source-preview";
const preview = privatePreview || sourcePreview;
const outputFolder = privatePreview ? "dist-preview" : sourcePreview ? "dist-dev" : "dist";
const output = path.join(root, outputFolder);
const sourceQuestions = path.join(source, "data", "questions");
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
await cp(source, output, { recursive: true, filter: (entry) => preview || entry !== sourceQuestions });
await mkdir(path.join(output, "data", "questions"), { recursive: true });
const manifestPath = path.join(output, "data", "manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const examConfig = JSON.parse(await readFile(path.join(output, "data", "exam-config.json"), "utf8"));
const examErrors = validateExamConfiguration(examConfig, manifest.subjects);
if (examErrors.length) throw new Error(examErrors.join("\n"));
manifest.privatePreview = privatePreview;
manifest.buildMode = privatePreview ? "private-preview" : sourcePreview ? "source-preview" : "public";
const revision = createHash("sha256").update(JSON.stringify(examConfig));
for (const subject of manifest.subjects) {
  const bankPath = path.join(output, "data", subject.file);
  const sourceBank = JSON.parse(await readFile(path.join(source, "data", subject.file), "utf8"));
  const bank = preview ? sourceBank : {
    ...sourceBank,
    topics: sourceBank.topics
      .map((topic) => ({ ...topic, questions: topic.questions.filter((question) => question.reviewStatus === "approved") }))
      .filter((topic) => topic.questions.length > 0),
  };
  const data = JSON.stringify(bank);
  if (!preview) {
    if (bank.topics.some((topic) => topic.questions.length > 0)) await writeFile(bankPath, data);
    else await rm(bankPath, { force: true });
  }
  const attachPoolFiles = async (entries) => {
    for (const entry of entries) {
      if (!entry.ready) continue;
      const topics = bank.topics
        .map((topic) => ({
          ...topic,
          questions: topic.questions.filter((question) => question.practiceVariant === entry.variant
            && (preview ? ["approved", "source-verified"] : ["approved"]).includes(question.reviewStatus)),
        }))
        .filter((topic) => topic.questions.length > 0);
      const pool = JSON.stringify({ ...bank, variant: entry.variant, targetPoolSize: PRACTICE_POOL_SIZE, topics });
      const relativeFile = `./questions/${subject.id}-variant-${entry.variant}.json`;
      await writeFile(path.join(output, "data", relativeFile), pool);
      entry.file = relativeFile;
      entry.bankVersion = createHash("sha256").update(pool).digest("hex").slice(0, 12);
      revision.update(entry.bankVersion);
    }
    return entries;
  };
  if (!preview) {
    subject.practice = {
      approved: await attachPoolFiles(getPracticeVariantCounts(bank).filter((variant) => variant.ready)),
    };
  } else {
    subject.practice = {
      approved: await attachPoolFiles(getPracticeVariantCounts(bank).filter((variant) => variant.ready)),
      checked: await attachPoolFiles(getPracticeVariantCounts(bank, { includeDevelopmentContent: true }).filter((variant) => variant.ready)),
    };
  }
  const plan = examConfig.subjectBlueprints[subject.id] || examConfig.profileSubject;
  subject.fullExam = fullExamSubjectReadiness(subject, bank, plan, {
    includeSourceVerified: privatePreview,
    answerOptionCounts: examConfig.answerOptionCounts,
  });
  subject.bankVersion = createHash("sha256").update(data).digest("hex").slice(0, 12);
  revision.update(subject.bankVersion);
}
await writeFile(manifestPath, JSON.stringify(manifest));
const workerPath = path.join(output, "sw.js");
const worker = await readFile(workerPath, "utf8");
for (const asset of ["app.js", "library-content.js", "data/history-events.json", "core.js", "progress-store.js", "index.html", "design-system.css", "apple-touch-icon.png", "sw.js"]) {
  revision.update(await readFile(path.join(output, asset)));
}
const cacheVersion = revision.update(`${privatePreview}:${sourcePreview}`).digest("hex").slice(0, 12);
await writeFile(workerPath, worker.replace(/shell-v\d+/, (name) => `${name}-${cacheVersion}`));
const publicUrls = await generateSubjectPages(output, siteUrl);
const indexPath = path.join(output, "index.html");
const siteData = JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: "MEJE — ҰБТ дайындығы", url: `${siteUrl}/`, inLanguage: "kk" }).replace(/</g, "\\u003c");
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
if (preview) {
  const files = await readdir(output, { recursive: true });
  for (const file of files.filter((entry) => entry.endsWith(".html"))) {
    const page = path.join(output, file);
    const html = await readFile(page, "utf8");
    const robotsMeta = '<meta name="robots" content="noindex, nofollow">';
    const previousRobotsMeta = /<meta\s+name=["']robots["'][^>]*>/gi;
    const previewHtml = previousRobotsMeta.test(html)
      ? html.replace(previousRobotsMeta, robotsMeta)
      : html.replace(/<head[^>]*>/i, `$&${robotsMeta}`);
    await writeFile(page, previewHtml);
  }
  await writeFile(path.join(output, "robots.txt"), "User-agent: *\nDisallow: /\n");
  const headersPath = path.join(output, "_headers");
  await writeFile(headersPath, `${await readFile(headersPath, "utf8")}  X-Robots-Tag: noindex, nofollow\n`);
}
console.log(`Static output built: ${path.relative(root, output)} (${publicUrls.length} pages${preview ? ", noindex" : ""}, SITE_URL=${siteUrl})`);
