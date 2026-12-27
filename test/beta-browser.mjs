import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const modulePath = process.env.DAIYN_PLAYWRIGHT_MODULE;
if (!modulePath) throw new Error("Set DAIYN_PLAYWRIGHT_MODULE to a local playwright/index.mjs.");
const { chromium, firefox } = await import(pathToFileURL(path.resolve(modulePath)));
const url = new URL(process.env.DAIYN_PREVIEW_URL || "http://127.0.0.1:4175/");
assert.ok(["127.0.0.1", "localhost"].includes(url.hostname), "Use a local Private Preview.");
const manifest = await fetch(new URL("/data/manifest.json", url)).then((response) => response.json());
assert.equal(manifest.buildMode, "private-preview");
const previewResponse = await fetch(url, { method: "HEAD" });
assert.equal(previewResponse.status, 200);
assert.match(previewResponse.headers.get("content-security-policy"), /script-src 'self'/);
assert.equal(previewResponse.headers.get("x-frame-options"), "DENY");
assert.equal(previewResponse.headers.get("x-content-type-options"), "nosniff");
assert.equal(previewResponse.headers.get("x-robots-tag"), "noindex, nofollow");
const action = (name) => `[data-action="${name}"]`;
const pageUrl = (view) => new URL(`?view=${view}`, url).href;
const viewport = { width: 390, height: 844 };
const browser = await (process.env.DAIYN_BETA_ENGINE === "firefox" ? firefox.launch() : chromium.launch({ channel: "chrome" }));

try {
  const source = await browser.newContext({ viewport, acceptDownloads: true });
  const clean = await browser.newContext({ viewport });
  const outbound = [];
  for (const context of [source, clean]) {
    context.on("request", (request) => {
      const requested = new URL(request.url());
      if (requested.protocol.startsWith("http") && requested.origin !== url.origin) outbound.push(requested.origin);
    });
  }
  const original = await source.newPage();
  await original.goto(pageUrl("tests"));
  await original.locator(action("start-full-exam")).click();
  await original.locator(".question-prompt").waitFor();
  await original.locator(".page-heading " + action("finish-now")).click();
  await original.locator(action("confirm-finish")).click();
  await original.locator(".result-hero").waitFor();
  await original.goto(pageUrl("profile"));
  await original.locator('[name="targetScore"]').fill("100");
  await original.locator('[name="profileCombo"]').selectOption("1");
  await original.locator('#study-profile-form button[type="submit"]').click();
  await original.waitForFunction(() => document.querySelector("#toast")?.classList.contains("show"));
  await original.goto(pageUrl("progress"));
  await original.locator("#progress-daily-goal").selectOption("45");
  await original.locator("[data-daily-goal-form] button").click();
  await original.waitForFunction(() => document.querySelector("#toast")?.classList.contains("show"));
  const download = original.waitForEvent("download");
  await original.locator(action("export-progress")).click();
  const progressFile = await (await download).path();
  const snapshot = JSON.parse(await readFile(progressFile, "utf8"));
  assert.equal(snapshot.data.studyProfile.targetScore, 100);
  assert.equal(snapshot.data.dailyGoalMinutes, 45);
  assert.equal(snapshot.data.attempts.length, 1);

  const restored = await clean.newPage();
  await restored.goto(pageUrl("progress"));
  await restored.locator(action("import-progress")).waitFor();
  await restored.locator("#progress-import").setInputFiles(progressFile);
  await restored.getByText("Көшірме осы құрылғыдағы деректермен біріктірілді.", { exact: true }).waitFor();
  assert.equal(await restored.locator(".progress-card strong").first().textContent(), "1");
  assert.equal(await restored.locator("#progress-daily-goal").inputValue(), "45");
  await restored.goto(pageUrl("profile"));
  assert.equal(await restored.locator('[name="targetScore"]').inputValue(), "100");
  assert.equal(await restored.locator('[name="profileCombo"]').inputValue(), "1");
  await restored.goto(pageUrl("progress"));
  await restored.locator("#progress-import").setInputFiles(progressFile);
  await restored.getByText("Көшірме осы құрылғыдағы деректермен біріктірілді.", { exact: true }).waitFor();
  assert.equal(await restored.locator(".progress-card strong").first().textContent(), "1", "reimport does not duplicate attempts");
  await restored.locator("#progress-import").setInputFiles({ name: "oversize.json", mimeType: "application/json", buffer: Buffer.alloc(5_000_001, 32) });
  await restored.getByText("Файл 5 МБ-тан үлкен.", { exact: true }).waitFor();
  assert.equal(await restored.locator(".progress-card strong").first().textContent(), "1");
  restored.once("dialog", (dialog) => dialog.accept());
  await restored.locator(action("clear-progress")).click();
  await restored.getByText("Осы браузердегі оқу деректері өшірілді.", { exact: true }).waitFor();
  await restored.reload();
  assert.equal(await restored.locator(".progress-card strong").first().textContent(), "0");
  await original.reload();
  assert.equal(await original.locator(".progress-card strong").first().textContent(), "1");
  assert.deepEqual(outbound, [], "study and restore flows never make third-party network requests");
  console.log(`${browser.version()}: real backup download, isolated restore, duplicate and oversize checks, profile/history, and on-device clear passed.`);
} finally {
  await browser.close();
}
