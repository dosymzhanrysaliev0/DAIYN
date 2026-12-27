import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const viewports = [
  [320, 568], [360, 800], [375, 812], [390, 844], [393, 852],
  [414, 896], [430, 932], [768, 1024], [1440, 900],
];
const action = (name) => `[data-action="${name}"]`;
const tab = (name) => action("library-tab") + `[data-tab="${name}"]`;
const mobileNav = (name) => `.mobile-nav [data-view="${name}"]`;

export async function checkMobileBrowser({ call, evaluate, preview, click, waitFor, waitForElement }) {
  const screenshots = process.env.MEJE_MOBILE_SCREENSHOTS;
  if (screenshots) await mkdir(screenshots, { recursive: true });

  const visit = async (view, ready) => {
    await call("Page.navigate", { url: `${preview}/?view=${view}` });
    await waitForElement(ready);
  };
  const resize = async ([width, height]) => {
    await call("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width <= 820 });
    await call("Emulation.setTouchEmulationEnabled", { enabled: width <= 820 });
  };
  const assertFits = async (width, page) => {
    const dimensions = await evaluate("({ viewport: innerWidth, content: document.documentElement.scrollWidth })");
    assert.equal(dimensions.viewport, width, `${page} viewport`);
    assert.ok(dimensions.content <= width, `${page} at ${width}px has ${dimensions.content}px of content`);
  };
  const snap = async (name) => {
    if (!screenshots) return;
    await evaluate("window.scrollTo(0, 0)");
    const { data } = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    await writeFile(join(screenshots, `${name}.png`), Buffer.from(data, "base64"));
  };
  const tap = async (selector) => {
    const point = await evaluate(`(() => {
      const target = document.querySelector(${JSON.stringify(selector)});
      if (!target || target.disabled) return null;
      const center = () => {
        const { x, y, width, height } = target.getBoundingClientRect();
        return { x: x + width / 2, y: y + height / 2 };
      };
      const hits = ({ x, y }) => target.contains(document.elementFromPoint(x, y));
      if (!hits(center())) target.scrollIntoView({ block: "center", behavior: "instant" });
      const point = center();
      return hits(point) ? point : null;
    })()`);
    assert.ok(point, `reachable by touch: ${selector}`);
    await call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };

  await call("Storage.clearDataForOrigin", { origin: preview, storageTypes: "all" });
  await resize(viewports[3]);
  await call("Emulation.setEmulatedMedia", { features: [
    { name: "prefers-reduced-motion", value: "reduce" }, { name: "prefers-color-scheme", value: "dark" },
  ] });
  await visit("home", ".home-launch");
  assert.equal(await evaluate("document.documentElement.dataset.themePreference"), "system");
  assert.equal(await evaluate("document.documentElement.dataset.theme"), "dark");
  const safeAreaLayout = (header, nav) => evaluate(`(() => (
    document.querySelector(".topbar").getBoundingClientRect().bottom === ${header}
      && document.querySelector(".mobile-nav").getBoundingClientRect().height === ${nav}
  ))()`);
  await call("Emulation.setSafeAreaInsetsOverride", { insets: { top: 47, bottom: 34, left: 0, right: 0 } });
  await waitFor(() => safeAreaLayout(111, 95), "navigation respects the top and bottom safe areas");
  await call("Emulation.setSafeAreaInsetsOverride", { insets: { top: 0, bottom: 0, left: 0, right: 0 } });
  await waitFor(() => safeAreaLayout(64, 61), "navigation restores the default safe area");
  await snap("01-home");
  assert.equal(await evaluate(`performance.getEntriesByType("resource").some(({ name }) =>
    new URL(name).pathname.includes("/data/questions/") || new URL(name).pathname.endsWith("/library-content.js"))`), false);

  await tap(action("choose-single"));
  await waitForElement(action("test-mode") + '[data-mode="subject-practice"][aria-pressed="true"]');
  await waitForElement(action("single-choice") + '[data-subject="math-literacy"]');
  await tap(action("single-choice") + '[data-subject="math-literacy"]');
  await waitForElement(action("start-subject-practice"));
  await snap("02-subjects");
  await tap(action("practice-variant") + '[data-variant="1"]');
  await tap(action("start-subject-practice"));
  await waitForElement(".question-prompt");
  assert.equal(await evaluate("document.querySelectorAll('.map-button').length"), 20);
  assert.equal(await evaluate("getComputedStyle(document.querySelector('#test-question-panel')).display"), "none");
  await snap("03-test");
  const first = await evaluate("document.querySelector('.question-prompt').textContent");
  const manifest = JSON.parse(await readFile("dist-preview/data/manifest.json", "utf8"));
  const math = manifest.subjects.find(({ id }) => id === "math-literacy");
  const bank = JSON.parse(await readFile(new URL(math.file, new URL("../dist-preview/data/", import.meta.url)), "utf8"));
  const firstQuestion = bank.topics.flatMap(({ questions }) => questions).find(({ prompt }) => prompt === first);
  const correct = JSON.stringify(firstQuestion.answers[firstQuestion.correctIndex]);
  const answer = await evaluate(`[...document.querySelectorAll(".answer-choice")].find((button) =>
    button.textContent.slice(button.firstElementChild.textContent.length) === ${correct})?.dataset.index`);
  await tap(action("answer") + `[data-index="${answer}"]`);
  await tap(action("next"));
  assert.match(await evaluate("document.querySelector('.mobile-question-count').textContent"), /2 \/ 20/);
  await tap(action("previous"));
  assert.equal(await evaluate("document.querySelector('.question-prompt').textContent"), first);

  await tap(action("toggle-question-map"));
  assert.equal(await evaluate("document.activeElement.getAttribute('aria-current')"), "step");
  await call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape" });
  assert.equal(await evaluate("document.activeElement.getAttribute('aria-expanded')"), "false");
  await tap(action("toggle-question-map"));
  await tap(action("go-question") + '[data-index="3"]');
  assert.equal(await evaluate("getComputedStyle(document.querySelector('#test-question-panel')).display"), "none");
  assert.match(await evaluate("document.querySelector('.mobile-question-count').textContent"), /4 \/ 20/);

  for (const viewport of viewports) {
    await resize(viewport);
    const [width] = viewport;
    await assertFits(width, "active test");
    const layout = await evaluate(`(() => {
      const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
      const previous = rect('[data-action="previous"]'), next = rect('[data-action="next"]');
      return { sameRow: Math.abs(previous.top - next.top) < 1 && Math.abs(previous.width - next.width) < 1,
        touch: Math.min(previous.height, next.height, rect('.answer-choice').height),
        desktopMap: getComputedStyle(document.querySelector('.test-side-card')).display !== 'none' };
    })()`);
    assert.equal(layout.sameRow, true, `test controls at ${width}px`);
    assert.ok(layout.touch >= 44, `test touch targets at ${width}px`);
    assert.equal(layout.desktopMap, width > 820, `question panel at ${width}px`);
  }

  await resize(viewports[3]);
  await evaluate("window.scrollTo(0, 240)");
  assert.ok(await evaluate(`(() => {
    const timer = document.querySelector('#timer-value').getBoundingClientRect();
    const header = document.querySelector('.topbar').getBoundingClientRect();
    return timer.top >= header.bottom - 1 && timer.bottom < innerHeight;
  })()`), "timer stays visible when scrolling");
  await waitFor(() => evaluate("!!navigator.serviceWorker.controller"), "mobile service worker control");
  assert.equal(await evaluate(`(async () => {
    const icon = document.querySelector('link[rel="apple-touch-icon"]');
    const response = await fetch(icon.href);
    return icon.sizes.contains("180x180") && response.ok && response.headers.get("content-type") === "image/png";
  })()`), true, "iOS home-screen icon is available");
  await waitFor(() => evaluate(`JSON.parse(localStorage.getItem("daiyn-ubt-progress-v1") || "{}").activeTest?.answers?.[0] === Number("${answer}")`), "mobile answer persisted");
  const { installabilityErrors } = await call("Page.getInstallabilityErrors");
  assert.deepEqual(installabilityErrors, [], "Chromium PWA installability");
  await call("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
  try {
    await call("Page.reload");
    await waitForElement(".question-prompt");
    assert.match(await evaluate("document.querySelector('.mobile-question-count').textContent"), /4 \/ 20/);
    await tap(action("toggle-question-map"));
    await tap(action("go-question") + '[data-index="0"]');
    assert.equal(await evaluate("document.querySelector('.answer-choice[aria-pressed=true]').dataset.index"), answer);
  } finally {
    await call("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  }
  await tap(action("toggle-question-map"));
  await tap(action("go-question") + '[data-index="19"]');
  assert.equal(await evaluate("document.querySelector('.mobile-next-label').textContent"), "Аяқтау");
  await tap(action("next"));
  await tap(action("confirm-finish"));
  await waitForElement(".result-hero");
  assert.match(await evaluate("document.querySelector('.result-copy p').textContent"), /1\/20 оқу ұпайы/);
  await snap("04-results");
  for (const viewport of viewports) {
    await resize(viewport);
    await assertFits(viewport[0], "results");
  }
  await resize(viewports[3]);
  await tap(".profile-button");
  await waitForElement("#study-profile-form");
  await snap("05-profile");

  for (const viewport of viewports) {
    const [width] = viewport;
    await resize(viewport);
    for (const [view, ready] of [
      ["home", ".home-launch"], ["tests", action("start-full-exam")],
      ["progress", ".progress-chart-card"], ["schedule", "#add-task-form"],
      ["profile", "#study-profile-form"], ["auth", "#auth-page"], ["library", "#library-books"],
    ]) {
      await visit(view, ready);
      await assertFits(width, view);
    }
    await click(tab("flashcards"));
    await waitForElement(".topic-flashcard-grid");
    await assertFits(width, "flashcards");
    await click(tab("tables"));
    await waitForElement(".study-table");
    await assertFits(width, "study table");
    assert.ok(await evaluate("document.querySelector('.table-wrap').scrollWidth <= document.querySelector('.table-wrap').clientWidth"));
    await visit("tests", action("test-mode"));
    await click(action("test-mode") + '[data-mode="subject-practice"]');
    await assertFits(width, "subjects and variants");
    if (width <= 820) {
      const nav = await evaluate(`(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        const bar = document.querySelector(".mobile-nav");
        return {
          bottom: bar.getBoundingClientRect().bottom,
          footer: document.querySelector(".site-attribution a").getBoundingClientRect().bottom,
          navTop: bar.getBoundingClientRect().top,
          touch: Math.min(...[...bar.children].map((button) => Math.min(button.offsetWidth, button.offsetHeight))),
        };
      })()`);
      assert.equal(nav.bottom, viewport[1], `stable bottom navigation at ${width}px`);
      assert.ok(nav.footer <= nav.navTop && nav.touch >= 44, `uncovered content and touch targets at ${width}px`);
    }
  }

  await resize(viewports[3]);
  await visit("home", ".home-launch");
  await tap("[data-theme-toggle]");
  assert.equal(await evaluate("document.documentElement.dataset.theme"), "light");
  await tap("[data-theme-toggle]");
  assert.equal(await evaluate("document.documentElement.dataset.themePreference"), "dark");
  await call("Page.reload");
  await waitForElement(".home-launch");
  assert.equal(await evaluate("document.documentElement.dataset.theme"), "dark");
  await tap("[data-theme-toggle]");
  await call("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await waitFor(() => evaluate("document.documentElement.dataset.theme === 'light'"), "system follows the device theme");
  await tap(mobileNav("library"));
  await waitFor(() => evaluate("document.querySelectorAll('.book-card').length === 55"), "all 55 library summaries load on demand");
  await call("Emulation.setEmulatedMedia", { features: [] });
  await call("Emulation.setTouchEmulationEnabled", { enabled: false });
  console.log("Mobile Chromium regression passed: 320, 360, 375, 390, 393, 414, 430, 768 and 1440 px; touch, themes, PWA criteria and offline resume.");
}
