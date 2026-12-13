import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";

const modulePath = process.env.DAIYN_PLAYWRIGHT_MODULE;
const axePath = process.env.DAIYN_AXE_SCRIPT;
if (!modulePath || !axePath) throw new Error("Set DAIYN_PLAYWRIGHT_MODULE and DAIYN_AXE_SCRIPT to local test files.");
const { chromium } = await import(pathToFileURL(path.resolve(modulePath)));
const endpoint = new URL(process.env.DAIYN_PREVIEW_URL || "http://127.0.0.1:4175/");
assert.ok(["127.0.0.1", "localhost"].includes(endpoint.hostname));
const browser = await chromium.launch({ channel: "chrome" });
const findings = [];
const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

try {
  const layouts = [390, 1366].flatMap((width) => ["light", "dark"].map((theme) => ({ width, theme })));
  for (const { width, theme } of layouts) {
    // This isolated page loads the local scanner alongside the app. Normal browser tests retain CSP.
    const context = await browser.newContext({ bypassCSP: true, colorScheme: theme, reducedMotion: "reduce", viewport: { width, height: 844 } });
    const page = await context.newPage();
    const scan = async (view) => {
      await page.addScriptTag({ path: axePath });
      const result = await page.evaluate(async (ruleset) => {
        const outcome = await window.axe.run({ runOnly: { type: "tag", values: ruleset } });
        return {
          violations: outcome.violations.map((item) => ({
            id: item.id, nodes: item.nodes.map((node) => ({ target: node.target, summary: node.failureSummary })),
          })),
          incomplete: outcome.incomplete.map((item) => item.id),
        };
      }, tags);
      console.log(`${theme}/${width}/${view}: ${result.violations.length} failing rules, manual checks: ${result.incomplete.join(", ") || "none"}`);
      if (result.violations.length) findings.push({ theme, width, view, violations: result.violations });
    };
    for (const view of ["home", "tests", "library", "schedule", "progress", "profile"]) {
      await page.goto(new URL(`?view=${view}`, endpoint).href);
      await page.locator("main h1").first().waitFor();
      assert.equal(await page.locator("html").getAttribute("data-theme"), theme);
      await scan(view);
      if (view === "tests") {
        await page.locator('[data-action="start-full-exam"]').click();
        await page.locator(".question-prompt").waitFor();
        await scan("exam");
        await page.locator('.page-heading [data-action="finish-now"]').click();
        await page.locator('[data-action="confirm-finish"]').click();
        await page.locator(".result-hero").waitFor();
        await scan("results");
      }
      if (view === "library") {
        await page.locator('[data-action="library-tab"][data-tab="history"]').click();
        await page.locator(".history-test").waitFor();
        await scan("history");
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}
if (findings.length) {
  console.error(JSON.stringify(findings, null, 2));
  process.exitCode = 1;
}
