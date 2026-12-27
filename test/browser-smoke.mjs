import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";

const modulePath = process.env.DAIYN_PLAYWRIGHT_MODULE;
if (!modulePath) throw new Error("Set DAIYN_PLAYWRIGHT_MODULE to a locally installed playwright/index.mjs.");
const endpoint = new URL(process.env.DAIYN_PREVIEW_URL || "http://127.0.0.1:4175/");
assert.ok(["127.0.0.1", "localhost"].includes(endpoint.hostname), "The smoke test uses local Private Preview.");
const { firefox, webkit } = await import(pathToFileURL(path.resolve(modulePath)));
const engines = { firefox, webkit };
const selected = process.argv.slice(2);

for (const name of selected.length ? selected : Object.keys(engines)) {
  const engine = engines[name];
  assert.ok(engine, `Unknown browser engine: ${name}`);
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    const banks = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.includes("/data/questions/")) banks.push(request.url());
    });
    const tests = new URL("?view=tests", endpoint);
    const started = performance.now();
    await page.goto(tests.href);
    const full = page.locator('[data-action="start-full-exam"]');
    await full.waitFor();
    const startupMilliseconds = Math.round(performance.now() - started);
    const startupBytes = await page.evaluate(() => performance.getEntriesByType("resource")
      .reduce((total, entry) => total + entry.encodedBodySize, performance.getEntriesByType("navigation")[0]?.encodedBodySize ?? 0));
    assert.equal(await page.evaluate(() => performance.getEntriesByType("resource")
      .some((entry) => new URL(entry.name).pathname.endsWith("/data/history-events.json"))), false,
    "the exam chooser does not request history data");
    assert.equal(banks.length, 0, "question banks are lazy-loaded");
    assert.equal(await full.isEnabled(), true);
    await page.keyboard.press("Tab");
    assert.equal(await page.locator(":focus").getAttribute("class"), "skip-link");
    await page.keyboard.press("Enter");
    assert.equal(await page.locator(":focus").getAttribute("id"), "app");
    await full.click();
    const prompt = page.locator(".question-prompt");
    await prompt.waitFor();
    const firstQuestion = await prompt.textContent();
    assert.equal(await page.locator('[data-action="go-question"]').count(), 120);
    assert.equal(new Set(banks).size, 5, "five exam subjects are loaded");
    await page.locator('[data-action="answer"]').first().press("Space");
    await page.locator('[data-action="answer"][aria-pressed="true"]').waitFor();
    assert.equal(await page.locator(":focus").getAttribute("data-action"), "answer", "choosing an answer keeps keyboard focus");
    await page.waitForFunction(() => {
      const saved = JSON.parse(localStorage.getItem("daiyn-ubt-progress-v1"));
      return saved?.activeTest?.answers?.[0] === 0;
    });
    await page.reload();
    await prompt.waitFor();
    assert.equal(await prompt.textContent(), firstQuestion);
    assert.equal(await page.locator('[data-action="answer"][aria-pressed="true"]').count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.locator('[data-action="next"]').press("Enter");
    assert.equal(await page.locator(":focus").getAttribute("class"), "question-prompt");
    await page.locator('[data-action="previous"]').press("Enter");
    assert.equal(await prompt.textContent(), firstQuestion);
    await page.locator('.page-heading [data-action="finish-now"]').click();
    await page.waitForFunction(() => document.activeElement?.dataset.action === "keep-testing");
    await page.keyboard.press("Shift+Tab");
    assert.equal(await page.locator(":focus").getAttribute("data-action"), "confirm-finish");
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(":focus").getAttribute("data-action"), "finish-now");
    await page.locator('.page-heading [data-action="finish-now"]').click();
    await page.locator('[data-action="confirm-finish"]').click();
    await page.locator(".result-hero").waitFor();
    assert.match(await page.locator(".result-copy p").textContent(), /[01]\/140 оқу ұпайы/);
    await page.locator('.mobile-nav [data-view="library"]').click();
    await page.locator('[data-action="library-tab"][data-tab="history"]').press("Enter");
    await page.locator(".history-event-card").first().waitFor();
    assert.equal(await page.locator(":focus").getAttribute("data-tab"), "history");
    assert.equal(await page.locator(".history-event-card").count(), 30, "the history catalog is loaded on demand");
    assert.deepEqual(errors, []);
    console.log(`${engine.name()} ${browser.version()}: 390px, first view ${startupMilliseconds} ms and ${startupBytes} bytes; keyboard, full exam, reload, score and history passed.`);
  } finally {
    await browser.close();
  }
}
