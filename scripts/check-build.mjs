import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fullExamSubjectReadiness, PRACTICE_POOL_SIZE } from "../site/core.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const read = async (file) => readFile(path.join(dist, file), "utf8");
const manifest = JSON.parse(await readFile(path.join(root, "site/data/manifest.json"), "utf8"));
const builtManifest = JSON.parse(await read("data/manifest.json"));
const examConfig = JSON.parse(await read("data/exam-config.json"));
const sitemap = await read("sitemap.xml");
const robots = await read("robots.txt");
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const errors = [];

async function checkVariantFiles(folder, folderManifest, key, allowedStatuses) {
  const expectedFiles = new Set(folderManifest.subjects.map((subject) => path.basename(subject.file)));
  for (const subject of folderManifest.subjects) {
    for (const entry of Object.values(subject.practice || {}).flat()) {
      if (entry.file) expectedFiles.add(path.basename(entry.file));
    }
    for (const entry of subject.practice?.[key] || []) {
      if (!entry.ready) continue;
      if (!entry.file) {
        errors.push(`${folder}/${subject.id}: ready variant ${entry.variant} is missing its pool file.`);
        continue;
      }
      let pool;
      try {
        pool = JSON.parse(await readFile(path.join(root, folder, "data", entry.file), "utf8"));
      } catch {
        errors.push(`${folder}/${subject.id}: ${entry.file} is missing or invalid.`);
        continue;
      }
      const questions = pool.topics?.flatMap((topic) => topic.questions || []) || [];
      if (pool.subjectId !== subject.id || pool.variant !== entry.variant || pool.targetPoolSize !== PRACTICE_POOL_SIZE) {
        errors.push(`${folder}/${subject.id}: variant ${entry.variant} pool metadata is invalid.`);
      }
      if (questions.length !== entry.questionCount || new Set(questions.map((question) => question.id)).size !== questions.length) {
        errors.push(`${folder}/${subject.id}: variant ${entry.variant} pool count is invalid.`);
      }
      if (questions.some((question) => !allowedStatuses.includes(question.reviewStatus) || question.practiceVariant !== entry.variant)) {
        errors.push(`${folder}/${subject.id}: variant ${entry.variant} pool exposes an ineligible question.`);
      }
    }
  }
  const files = await readdir(path.join(root, folder, "data", "questions")).catch(() => []);
  for (const fileName of files.filter((name) => name.endsWith(".json"))) {
    if (!expectedFiles.has(fileName)) errors.push(`${folder}: unexpected variant pool file ${fileName}.`);
  }
}
for (const privateEntry of ["admin", "panel.js", "panel.html", "questions.json", "history.json"]) {
  const exposed = await stat(path.join(dist, privateEntry)).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (exposed) errors.push(`Public build contains an administrative entry: ${privateEntry}.`);
}
if (builtManifest.buildMode !== "public" || builtManifest.privatePreview !== false) errors.push("dist must be a public build.");
if (!/shell-v\d+-[0-9a-f]{12}/.test(await read("sw.js"))) errors.push("Service worker shell is missing the build revision.");
const origin = new URL(urls[0] || "http://localhost:4173/").origin;
const headers = await read("_headers");
for (const required of [
  "X-Content-Type-Options: nosniff",
  "X-Frame-Options: DENY",
  "Referrer-Policy: strict-origin-when-cross-origin",
  "Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()",
  "script-src 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
]) {
  if (!headers.includes(required)) errors.push(`Missing public artifact header directive: ${required}`);
}
if (origin.startsWith("https://") && !headers.includes("Strict-Transport-Security: max-age=31536000")) {
  errors.push("The HTTPS public artifact must include HSTS.");
}
const expected = ["/", "/subjects/", ...manifest.subjects.map((subject) => `/subjects/${subject.id}/`)];
if (urls.length !== expected.length || new Set(urls).size !== expected.length) errors.push(`Sitemap should contain ${expected.length} unique public URLs; found ${urls.length}.`);
for (const pathname of expected) if (!urls.includes(`${origin}${pathname}`)) errors.push(`Sitemap missing ${pathname}`);
if (!robots.includes(`${origin}/sitemap.xml`) || !robots.includes("Disallow: /data/questions/")) errors.push("robots.txt must point to the sitemap and hide raw question banks.");

const pages = [
  ["index.html", `${origin}/`, "WebSite"],
  ["subjects/index.html", `${origin}/subjects/`, "CollectionPage"],
  ...manifest.subjects.map((subject) => [`subjects/${subject.id}/index.html`, `${origin}/subjects/${subject.id}/`, "WebPage"]),
];
const totalQuestionCount = manifest.subjects.reduce((total, subject) => total + subject.questionCount, 0);
const directory = await read("subjects/index.html");
if (!directory.includes(`${manifest.subjects.length} пәнде ${totalQuestionCount} жазба бар.`)) {
  errors.push("Subject directory must show the current total bank count.");
}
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
  for (const combo of manifest.combos.filter((pair) => pair.includes(subject.id))) {
    const related = combo.find((id) => id !== subject.id);
    if (!html.includes(`href="../${related}/"`)) errors.push(`${subject.id}: broken related subject link for ${related}.`);
  }
  const bankPath = path.join(dist, "data", subject.file);
  let builtBank;
  try { builtBank = await readFile(bankPath, "utf8"); }
  catch (error) {
    if (error.code !== "ENOENT") throw error;
    builtBank = null;
  }
  const plan = examConfig.subjectBlueprints[subject.id] || examConfig.profileSubject;
  const readiness = fullExamSubjectReadiness(subject, builtBank ? JSON.parse(builtBank) : { topics: [] }, plan, { answerOptionCounts: examConfig.answerOptionCounts });
  const builtSubject = builtManifest.subjects.find(({ id }) => id === subject.id);
  if (builtSubject?.fullExam?.ready !== readiness.ready) errors.push(`${subject.id}: full exam readiness disagrees with the approved public bank.`);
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
await checkVariantFiles("dist", builtManifest, "approved", ["approved"]);
const guideCss = await stat(path.join(dist, "subject-guide.css")).catch(() => null);
if (!guideCss?.isFile()) errors.push("Subject guide stylesheet is missing from the build.");
if (process.argv.includes("--previews")) {
  for (const [folder, mode] of [["dist-dev", "source-preview"], ["dist-preview", "private-preview"]]) {
    const readPreview = (file) => readFile(path.join(root, folder, file), "utf8");
    const previewManifest = JSON.parse(await readPreview("data/manifest.json"));
    if (previewManifest.buildMode !== mode || previewManifest.privatePreview !== (mode === "private-preview")) {
      errors.push(`${folder}: unexpected build mode.`);
    }
    if (!/^Disallow: \/$/m.test(await readPreview("robots.txt")) || !(await readPreview("_headers")).includes("X-Robots-Tag: noindex, nofollow")) {
      errors.push(`${folder}: preview indexing restrictions are missing.`);
    }
    for (const file of pages.map(([file]) => file)) {
      const previewRobots = (await readPreview(file)).match(/<meta name="robots"[^>]*>/g) || [];
      if (previewRobots.length !== 1 || !previewRobots[0].includes('content="noindex, nofollow"')) {
        errors.push(`${folder}/${file}: expected one noindex meta directive.`);
      }
    }
    for (const subject of manifest.subjects) {
      const previewBank = JSON.parse(await readPreview(`data/${subject.file}`));
      if (previewBank.topics.flatMap((topic) => topic.questions).length !== subject.questionCount) {
        errors.push(`${folder}/${subject.id}: preview bank is incomplete.`);
      }
      if (mode === "source-preview") {
        const readiness = previewManifest.subjects.find(({ id }) => id === subject.id)?.fullExam?.ready;
        if (readiness !== builtManifest.subjects.find(({ id }) => id === subject.id)?.fullExam?.ready) {
          errors.push(`${folder}/${subject.id}: source-preview bypasses approved-only full exam readiness.`);
        }
      }
    }
    await checkVariantFiles(folder, previewManifest, "approved", ["approved"]);
    await checkVariantFiles(folder, previewManifest, "checked", ["approved", "source-verified"]);
  }
}
if (errors.length) {
  console.error(`Build checks failed (${errors.length}):\n- ${errors.join("\n- ")}`);
  process.exitCode = 1;
} else console.log(`Build checks passed: ${pages.length} canonical pages, sitemap/robots metadata and structured data verified.`);
