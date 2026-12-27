import assert from "node:assert/strict";
import { checkMobileBrowser } from "./mobile-browser.mjs";
import { spawn, spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

async function waitFor(check, label, timeout = 6000) {
  const deadline = Date.now() + timeout;
  do {
    const result = await check();
    if (result) return result;
    await delay(30);
  } while (Date.now() < deadline);
  throw new Error(`Timed out: ${label}`);
}

async function freePort() {
  const socket = createServer();
  await new Promise((resolve, reject) => socket.listen(0, "127.0.0.1", resolve).once("error", reject));
  const { port } = socket.address();
  await new Promise((resolve) => socket.close(resolve));
  return port;
}

const chromiumCandidates = [
  process.env.CHROMIUM,
  "chromium",
  "chromium-browser",
  "google-chrome",
  "google-chrome-stable",
  ...(process.platform === "darwin" ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Chromium.app/Contents/MacOS/Chromium"] : []),
].filter(Boolean);
const chromium = chromiumCandidates.find((candidate) => {
  const result = spawnSync(candidate, ["--version"], { stdio: "ignore" });
  return result.status === 0;
});
if (!chromium) throw new Error("Chromium/Chrome not found; install Chromium or set CHROMIUM to its executable path.");

const [previewPort, productionPort] = await Promise.all([freePort(), freePort()]);
const profile = await mkdtemp(join(tmpdir(), "daiyn-browser-"));
const children = [];
function run(command, args, env = process.env) {
  const child = spawn(command, args, { env, stdio: ["ignore", "ignore", process.env.BROWSER_DEBUG ? "inherit" : "ignore"] });
  child.on("error", (error) => console.error(error.message));
  children.push(child);
  return child;
}
const preview = `http://127.0.0.1:${previewPort}`;
const production = `http://127.0.0.1:${productionPort}`;
async function startServer(folder, port) {
  const server = run(process.execPath, ["scripts/serve.mjs", folder], { ...process.env, PORT: String(port) });
  await waitFor(() => fetch(`http://127.0.0.1:${port}/`).then((r) => r.ok, () => false), folder);
  return server;
}
let ws;
try {
  const previewServer = await startServer("dist-preview", previewPort);
  await startServer("dist", productionPort);
  run(chromium, [
    "--headless", ...(process.env.CHROMIUM_OUTER_SANDBOX === "1" ? ["--no-sandbox"] : []), "--no-proxy-server", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "about:blank",
  ]);
  const info = await waitFor(() => readFile(join(profile, "DevToolsActivePort"), "utf8").catch(() => null), "Chromium DevTools", 20_000);
  const targetsUrl = `http://127.0.0.1:${info.split("\n")[0]}/json/list`;
  const page = await waitFor(async () => {
    const targets = await fetch(targetsUrl).then((response) => response.json(), () => []);
    return targets.find((target) => target.type === "page" && target.webSocketDebuggerUrl);
  }, "Chromium page target");
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  const errors = [];
  const banks = [];
  ws.addEventListener("message", ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    if (msg.method === "Network.requestWillBeSent" && msg.params.request.url.includes("/data/questions/")) banks.push(msg.params.request.url);
    if (!pending.has(msg.id)) return;
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  });
  function call(method, params = {}) {
    return new Promise((resolve, reject) => {
      pending.set(++id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async function evaluate(expression) {
    const response = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (response.exceptionDetails) throw new Error(response.result.description);
    return response.result.value;
  }
  const selector = (action) => `[data-action="${action}"]`;
  const count = (name) => evaluate(`document.querySelectorAll(${JSON.stringify(name)}).length`);
  const value = (name) => evaluate(`document.querySelector(${JSON.stringify(name)})?.textContent`);
  const waitForElement = (name) => waitFor(() => count(name), name);
  const readIndexedDBRecord = () => evaluate(`new Promise((resolve, reject) => {
    const opening = indexedDB.open("daiyn-ubt-progress", 1);
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const request = db.transaction("records", "readonly").objectStore("records").get("student-state");
      request.onsuccess = () => { resolve(request.result || null); db.close(); };
      request.onerror = () => { reject(request.error); db.close(); };
    };
  })`);
  const readIndexedDBProgress = async () => (await readIndexedDBRecord())?.value || null;
  const writeIndexedDBRecord = (record) => evaluate(`new Promise((resolve, reject) => {
    const opening = indexedDB.open("daiyn-ubt-progress", 1);
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const tx = db.transaction("records", "readwrite");
      tx.objectStore("records").put(${JSON.stringify(record)});
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = () => { db.close(); reject(tx.error); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  })`);
  const readStorageSummary = async () => {
    const [record, mirror] = await Promise.all([
      readIndexedDBRecord(),
      evaluate(`(() => {
        const value = JSON.parse(localStorage.getItem("daiyn-ubt-progress-v1") || "null");
        return { goal: value?.dailyGoalMinutes, revision: value?._savedAt, activeTest: Boolean(value?.activeTest), reviewItems: value?.reviewItems?.length };
      })()`),
    ]);
    return {
      mirror,
      saved: { goal: record?.value?.dailyGoalMinutes, revision: record?.revision, activeTest: Boolean(record?.value?.activeTest), reviewItems: record?.value?.reviewItems?.length },
    };
  };
  const waitForSavedProgress = (check, label) => waitFor(async () => check(await readIndexedDBProgress()), label);
  async function click(name) {
    assert.equal(await evaluate(`(() => {
      const node = document.querySelector(${JSON.stringify(name)});
      if (!node || node.disabled) return false;
      node.click();
      return true;
    })()`), true, name);
  }
  const mode = selector("test-mode") + '[data-mode="subject-practice"]';
  const start = selector("start-subject-practice");
  const prompt = ".question-prompt";
  await Promise.all([call("Runtime.enable"), call("Page.enable"), call("Network.enable")]);
  const manifest = JSON.parse(await readFile("dist-preview/data/manifest.json", "utf8"));
  const examConfig = JSON.parse(await readFile("dist-preview/data/exam-config.json", "utf8"));
  await call("Page.navigate", { url: preview + "/?view=home" });
  await waitForElement(".home-launch");
  assert.equal(await evaluate("document.title"), "MEJE — ҰБТ дайындығы");
  assert.equal((await value(".home-launch h1")).trim(), "Мақсатыңа бір қадам жақын");
  assert.equal((await value(".home-launch-lead")).trim(), "ҰБТ-ға тегін дайындал");
  assert.equal(await evaluate("[...document.querySelectorAll('.home-launch-actions .home-launch-button')].map((item) => item.textContent.trim()).join('|')"), "Толық ҰБТ→|Пәндік тест→");
  assert.equal(await evaluate("[...document.querySelectorAll('.home-launch-links .home-launch-link')].map((item) => item.textContent.trim()).join('|')"), "Кітапхана|Оқу жоспары");
  assert.equal(await count(".home-launch-resume"), 0, "resume appears only when a test is unfinished");
  assert.equal(await count(".home-dashboard, .home-hero, .home-subject-catalog, #today-progress-label"), 0, "home contains only the launcher and no older dashboard blocks");
  await click(selector("choose-combo"));
  await waitForElement(selector("test-mode") + '[data-mode="combo"][aria-pressed="true"]');
  assert.equal(await count(selector("combo-choice")), examConfig.profileCombos.length);
  await call("Page.navigate", { url: preview + "/?view=home" });
  await waitForElement(".home-launch");
  await click(selector("choose-single"));
  await waitForElement(mode);
  assert.equal(await evaluate("document.querySelector(" + JSON.stringify(mode) + ").getAttribute('aria-pressed')"), "true", "the home subject-test button opens subject practice");
  assert.equal(await count(selector("single-choice")), 16);
  assert.ok(await evaluate("[...document.querySelectorAll('[data-action=\"single-choice\"]')].every((card) => card.textContent.includes('20 сұрақ') && card.querySelectorAll('small').length === 1)"), "all 16 subjects keep their 20-question label");
  await call("Page.navigate", { url: preview + "/?view=tests" });
  await waitForElement(mode);
  for (const [key, code, windowsVirtualKeyCode] of [["Tab", "Tab", 9], ["Enter", "Enter", 13]]) {
    for (const type of ["keyDown", "keyUp"]) {
      await call("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode });
    }
    assert.equal(await evaluate("document.activeElement.matches(" + JSON.stringify(key === "Tab" ? ".skip-link" : "#app") + ")"), true,
      `keyboard bypass after ${key}`);
  }
  await click(mode);
  assert.equal(manifest.privatePreview, true);
  assert.equal(manifest.buildMode, "private-preview");
  assert.equal(await count(selector("single-choice")), 16);
  assert.equal(banks.length, 0, "subject banks are loaded only when needed");
  await click(selector("test-mode") + '[data-mode="combo"]');
  assert.equal(await count(selector("combo-choice")), examConfig.profileCombos.length);
  for (let index = 0; index < examConfig.profileCombos.length; index += 1) {
    await click(selector("combo-choice") + `[data-index="${index}"]`);
    assert.equal(await count(selector("combo-choice") + '[aria-pressed="true"]'), 1);
    assert.equal(await count(selector("start-full-exam") + ":enabled"), 1, "Private Preview offers a complete checked exam for every combination");
  }
  await click(mode);
  let verified = 0;
  for (const subject of manifest.subjects) {
    const card = selector("single-choice") + `[data-subject="${subject.id}"]`;
    await click(card);
    assert.equal(await count(selector("practice-variant")), 20);
    assert.equal(await count(selector("practice-variant") + ":enabled"), subject.practice.checked.length);
    assert.equal(await count(start + ":enabled"), Number(subject.practice.checked.length > 0));
    const bank = JSON.parse(await readFile(new URL(subject.file, new URL("../dist-preview/data/", import.meta.url)), "utf8"));
    const sourceQuestions = bank.topics.flatMap((topic) => topic.questions);
    let matches = 0;
    for (const { variant } of subject.practice.checked) {
      await click(selector("practice-variant") + `[data-variant="${variant}"]`);
      await click(start);
      await waitForElement(prompt);
      const poolFile = subject.practice.checked.find((entry) => entry.variant === variant)?.file;
      assert.ok(poolFile && banks.some((url) => url.includes(`/questions/${subject.id}-variant-${variant}.json`)), "subject practice loads only its selected variant pool");
      assert.equal(banks.some((url) => new URL(url).pathname.endsWith(`/data/questions/${subject.id}.json`)), false, "subject practice does not load the full subject bank");
      const first = await value(prompt);
      const question = sourceQuestions.find((item) => item.prompt === first);
      assert.ok(question);
      const correct = question.answers[question.correctIndex];
      const answerIndex = await evaluate(`[...document.querySelectorAll('.answer-choice')].findIndex((button) =>
        button.textContent.slice(button.querySelector('.answer-key').textContent.length) === ${JSON.stringify(correct)})`);
      assert.ok(answerIndex >= 0);
      await click(selector("answer") + `[data-index="${answerIndex}"]`);
      await click(selector("next"));
      await click(selector("previous"));
      assert.equal(await value(prompt), first);
      assert.equal(await count(selector("answer") + '[aria-pressed="true"]'), 1);
      if (!verified) {
        const before = await value("#timer-value");
        await delay(1100);
        await call("Page.reload");
        await waitForElement(prompt);
        assert.equal(await value(prompt), first);
        assert.equal(await count(selector("answer") + '[aria-pressed="true"]'), 1);
        assert.ok(await value("#timer-value") < before, "timer keeps counting across reload");
      }
      const questions = new Set();
      assert.equal(await count(selector("go-question")), 20);
      for (let index = 0; index < 20; index += 1) {
        await click(selector("go-question") + `[data-index="${index}"]`);
        questions.add(await value(prompt));
      }
      assert.equal(questions.size, 20);
      if (!verified) {
        await click(selector("finish-now"));
        await waitForElement(".finish-dialog");
        await waitFor(() => evaluate("document.activeElement.closest('.finish-dialog') !== null"), "dialog receives focus");
        await evaluate("document.querySelector('.finish-dialog button:last-of-type').focus()");
        await call("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
        assert.equal(await evaluate("document.activeElement === document.querySelector('.finish-dialog button:first-of-type')"), true, "Tab wraps within the dialog");
        await call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
        await call("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
        await waitFor(async () => (await count(".finish-dialog")) === 0, "dialog Escape close");
        assert.equal(await evaluate("document.activeElement?.dataset.action === 'finish-now'"), true, "focus returns to the dialog trigger");
      }
      await click(selector("finish-now"));
      await click(selector("confirm-finish"));
      await waitForElement(".result-hero");
      assert.match(await value(".result-copy p"), /1\/20 оқу ұпайы/);
      await click(selector("retry-test"));
      await waitForElement(prompt).catch(async (error) => {
        throw new Error(`${error.message}; retry ${subject.id}/${variant}; ${await value("#toast")}; ${errors.join("; ")}`);
      });
      assert.equal(await count(selector("go-question")), 20);
      await click(selector("finish-now"));
      await click(selector("confirm-finish"));
      await waitForElement(".result-hero");
      await click('[data-view="tests"]');
      await click(mode);
      verified += 1;
      matches += 1;
    }
    console.log(`${subject.name}: card checked, ${matches} ready variants completed and retaken`);
  }
  await click('[data-view="progress"]');
  await waitForElement(".progress-chart-card");
  assert.equal(await count(".trend-column"), 7, "weekly chart shows seven days");
  await click(selector("progress-range") + '[data-range="month"]');
  assert.equal(await count(".trend-column"), 6, "monthly chart groups 30 days into five-day intervals");
  await click(selector("progress-range") + '[data-range="week"]');
  assert.match(await value("#history-comparison"), /пайыздық тармақ/);
  assert.ok(await count(".review-queue-item") > 0, "completed test mistakes are collected");
  assert.equal(await evaluate("JSON.parse(localStorage.getItem('daiyn-ubt-progress-v1')).reviewItems.length"), 100, "review collection remains within its documented bound");
  assert.equal(await count(".review-limit-note"), 1, "review collection limit is explained to the student");
  assert.ok(await count(".weak-topic-row") > 0, "weak topics are derived from attempt results");
  assert.ok(await count("[data-action='plan-topic']") > 0, "personal recommendations use measured weak topics");
  assert.equal(await count("[data-action='review-all']"), 1, "saved mistakes can be retried");
  const progressDate = await evaluate("new Date().toLocaleDateString('en-CA')");
  await click('[data-action="progress-metric"][data-metric="minutes"]');
  await click(`[data-action="select-progress-date"][data-date="${progressDate}"]`);
  assert.equal(await count('[data-action="progress-metric"][data-metric="minutes"][aria-pressed="true"]'), 1);
  await evaluate("document.querySelector('#progress-daily-goal').value='45'; document.querySelector('[data-daily-goal-form] button').click(); true");
  await waitFor(() => evaluate("JSON.parse(localStorage.getItem('daiyn-ubt-progress-v1')||'{}').dailyGoalMinutes===45"), "daily goal save");
  await waitForSavedProgress((progress) => progress?.dailyGoalMinutes === 45, "daily goal IndexedDB commit");
  const topicPlan = await evaluate(`(() => { const button=document.querySelector('[data-action="plan-topic"]'); return {label:button.closest('.recommendation-card').querySelector('strong').textContent}; })()`);
  await click("[data-action='plan-topic']");
  await waitForElement("#add-task-form");
  assert.ok((await value(".day-task")).includes(topicPlan.label), "weak-topic recommendation creates a real schedule task");
  const minutesBeforeTask = await evaluate(`JSON.parse(localStorage.getItem('daiyn-ubt-progress-v1')).minutesByDate['${progressDate}']||0`);
  await click('[data-action="toggle-task"]');
  const minutesAfterTask = await evaluate(`JSON.parse(localStorage.getItem('daiyn-ubt-progress-v1')).minutesByDate['${progressDate}']||0`);
  assert.equal(minutesAfterTask - minutesBeforeTask, 15, "completed recommendation updates recorded study minutes");
  await waitForSavedProgress((progress) => (progress?.minutesByDate?.[progressDate] || 0) >= minutesAfterTask, "completed task IndexedDB commit");
  await click('[data-view="progress"]');
  await waitForElement(".review-queue-card");
  await click('[data-action="review-all"]');
  await waitForElement(prompt);
  const reviewPrompt = await value(prompt);
  const reviewSubjectName = (await value(".question-subject")).split(" · ")[0];
  const reviewSubject = manifest.subjects.find((subject)=>subject.name===reviewSubjectName);
  assert.ok(reviewSubject, "review question subject exists in the manifest");
  const reviewBank = await Promise.all(manifest.subjects.map((subject) => readFile(new URL(subject.file, new URL("../dist-preview/data/", import.meta.url)), "utf8").then(JSON.parse)));
  const reviewQuestion = reviewBank.find((bank)=>bank.subjectId===reviewSubject.id).topics.flatMap((topic)=>topic.questions).find((question)=>question.prompt===reviewPrompt);
  assert.ok(reviewQuestion, "review uses a saved question rather than generated placeholder content");
  const correctReviewIndex = await evaluate(`[...document.querySelectorAll('.answer-choice')].findIndex((button) => button.textContent.slice(button.querySelector('.answer-key').textContent.length) === ${JSON.stringify(reviewQuestion.answers[reviewQuestion.correctIndex])})`);
  assert.ok(correctReviewIndex >= 0);
  await click(`${selector("answer")}[data-index="${correctReviewIndex}"]`);
  await click(selector("finish-now"));
  await click(selector("confirm-finish"));
  await waitForElement(".result-hero");
  await waitForSavedProgress((progress) => progress?.activeTest === null
    && progress.latestResult?.mode === "review"
    && progress.reviewItems.some((item) => item.id === reviewQuestion.id && item.repetitions === 1 && item.intervalDays === 3),
  "review result IndexedDB commit");
  await click('[data-view="progress"]');
  await waitForElement(".review-queue-card");
  const spacedState = await evaluate(`JSON.parse(localStorage.getItem('daiyn-ubt-progress-v1')).reviewItems.find((item)=>item.id===${JSON.stringify(reviewQuestion.id)})`);
  assert.equal(spacedState.repetitions, 1, "a correct review advances the spacing schedule");
  assert.equal(spacedState.intervalDays, 3);
  await click('[data-view="profile"]');
  await waitForElement("#today-progress-label");
  assert.match(await value("#today-progress-label"), /\d+ \/ 45 мин/, "cabinet progress updates after returning from another view");
  const mirror = await evaluate(`JSON.parse(localStorage.getItem("daiyn-ubt-progress-v1"))`);
  const staleProgress = await readIndexedDBProgress();
  staleProgress.dailyGoalMinutes = 30;
  staleProgress.activeTest = staleProgress.latestResult;
  staleProgress.reviewItems = [];
  const staleRevision = Math.max(Date.now() + 1000, mirror._savedAt + 1);
  await evaluate(`(() => {
    const value = JSON.parse(localStorage.getItem("daiyn-ubt-progress-v1"));
    value._savedAt = ${staleRevision};
    localStorage.setItem("daiyn-ubt-progress-v1", JSON.stringify(value));
  })()`);
  await writeIndexedDBRecord({ id: "student-state", value: staleProgress, revision: staleRevision - 1 });
  await call("Page.reload");
  await waitForElement(mode)
    .catch(async (error) => { throw new Error(`${error.message}; app ${await evaluate("document.querySelector('#app')?.innerText")}; browser ${errors.join("; ")}`); });
  await click('[data-view="progress"]');
  await waitForElement(".review-queue-card")
    .catch(async (error) => {
      const ui = await evaluate(`({
        url: location.href,
        title: document.querySelector("#app")?.innerText.slice(-500),
        progressButtons: document.querySelectorAll('[data-view="progress"]').length,
        activeNav: document.querySelector(".mobile-nav .active")?.dataset.view,
      })`);
      throw new Error(`${error.message}; storage ${JSON.stringify(await readStorageSummary())}; ui ${JSON.stringify(ui)}`);
    });
  assert.equal(await evaluate("document.querySelector('#progress-daily-goal').value"), "45", `daily goal persists after reload: ${JSON.stringify(await readStorageSummary())}`);
  assert.ok(await count(".review-queue-item") > 0, "mistake collection persists after reload");
  await waitForSavedProgress((progress) => progress.dailyGoalMinutes === 45
    && progress.activeTest === null
    && progress.reviewItems.length > 0,
  "newer local mirror recovers interrupted IndexedDB write");
  await click('[data-view="library"]');
  await waitFor(async () => (await count(".book-card")) === 55, "library contains 55 lessons across all 16 subjects");
  await evaluate(`(() => {
    const subject = document.querySelector('[data-action="library-subject"]');
    subject.value = 'Физика';
    subject.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  assert.equal(await count(".book-card"), 4);
  assert.match(await value(".book-card h3"), /Қозғалыс/);
  await evaluate(`(() => {
    const search = document.querySelector('[data-action="library-search"]');
    search.value = 'Бұндай материал жоқ';
    search.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  assert.equal(await count(".book-card"), 0);
  assert.match(await value("#library-books"), /Материал табылмады/);
  await evaluate(`(() => {
    const search = document.querySelector('[data-action="library-search"]');
    const subject = document.querySelector('[data-action="library-subject"]');
    search.value = '';
    subject.value = '';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    subject.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  assert.equal(await count(".book-card"), 55);
  await evaluate(`(() => {
    const search = document.querySelector('[data-action="library-search"]');
    search.value = 'нигер жайылмасындағы';
    search.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  assert.equal(await count(".book-card"), 1, "search includes lesson body text");
  assert.match(await value(".book-card h3"), /Сонгай/);
  await evaluate(`(() => {
    const search = document.querySelector('[data-action="library-search"]');
    search.value = '';
    search.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await click('[data-action="read-material"][data-id="quadratics"]');
  assert.match(await value(".reader-card"), /Дискриминант/);
  assert.equal(await count('.reader-card a[href^="https://openstax.org/"]'), 1);
  await click(selector("close-reader"));
  await waitForElement('[data-action="library-tab"][data-tab="history"]');
  await click('[data-action="library-tab"][data-tab="history"]');
  await waitForElement(".history-library");
  assert.equal(await count(".history-event-card"), 30, "history library shows searchable event cards");
  await click(selector("history-more"));
  assert.equal(await count(".history-event-card"), 60, "earlier cards do not hide the rest of the history catalog");
  await click('[data-action="history-region"][data-region="world"]');
  await waitForElement(".history-flashcard");
  await evaluate(`(() => {
    const filter = document.querySelector('${selector("history-century")}');
    filter.value = "ancient";
    filter.dispatchEvent(new Event("change", { bubbles: true }));
  })()`);
  assert.equal(await count(".history-event-card"), 6, "the BCE filter includes events spanning both eras");
  assert.doesNotMatch(await value(".history-flashcard"), /IV мыңжылдық/);
  await click('[data-action="history-flash-reveal"]');
  assert.ok(await count(".history-flashcard.revealed") === 1, "history flashcard reveals its explanation");
  assert.match(await value(".history-flashcard"), /IV мыңжылдық/);
  const history = JSON.parse(await readFile("dist-preview/data/history-events.json", "utf8"));
  const singleEvent = history.find((event) => event.region === "world");
  await evaluate(`(() => {
    const search = document.querySelector('[data-action="history-search"]');
    search.value = ${JSON.stringify(singleEvent.title)};
    search.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await waitForElement(".history-event-card");
  assert.equal(await count(".history-event-card"), 1, "history search filters the catalog");
  assert.equal(await count(".history-flashcard.revealed"), 0, "filters hide the previously revealed answer");
  const expectedDate = singleEvent.date;
  const matchingAnswer = await evaluate(`Array.from(document.querySelectorAll('${selector("history-test-answer")}')).find(
    (button) => button.textContent.slice(1) === ${JSON.stringify(expectedDate)}
  )?.dataset.index`);
  assert.ok(matchingAnswer !== undefined);
  await click(`${selector("history-test-answer")}[data-index="${matchingAnswer}"]`);
  await click(selector("history-test-next"));
  assert.match(await value(".history-test"), /Тест қорытындысы.*1\/1/s);
  await click(selector("history-test-reset"));
  assert.equal(await count(selector("history-test-answer")), 4, "completed history test can be restarted");
  await click('[data-action="library-tab"][data-tab="flashcards"]');
  await waitForElement('[data-action="topic-flash-reveal"]');
  await click('[data-action="topic-flash-reveal"]');
  assert.ok(await count(".history-flashcard.revealed") === 1, "topic flashcards reveal their answers");
  await evaluate(`(() => {
    const filter = document.querySelector('[data-action="topic-flash-subject"]');
    filter.value = "Дүниежүзі тарихы";
    filter.dispatchEvent(new Event("change", { bubbles: true }));
  })()`);
  assert.equal(await count(".history-flashcard.revealed"), 0, "changing the card subject hides the previous answer");
  assert.match(await value(".history-flashcard"), /Сонгай/);
  await click('[data-action="topic-flash-reveal"]');
  assert.match(await value(".history-flashcard"), /Сунни Әли/);

  await call("Page.navigate", { url: preview + "/?view=tests" });
  await waitForElement(mode);
  const requestedCombo = examConfig.profileCombos.findIndex((pair) =>
    pair[0] === "english" && pair[1] === "world-history");
  assert.notEqual(requestedCombo, -1, "World History + English is in the official profile-combination list");
  await click(selector("test-mode") + '[data-mode="combo"]');
  await click(selector("combo-choice") + `[data-index="${requestedCombo}"]`);
  assert.equal(await count(selector("combo-choice") + '[aria-pressed="true"]'), 1);
  assert.match(await value("#full-exam-eligibility"), /сарапшы мақұлдауы емес/);
  assert.match(await value("#full-exam-eligibility"), /ресми ҰБТ нәтижесі саналмайды/);
  await click(selector("start-full-exam"));
  await waitForElement(prompt);
  assert.match(await value(".question-number"), /Сұрақ 1 \/ 120/);
  assert.equal(await count(selector("go-question")), 120, "full exam renders the complete question map");
  assert.equal(await count(selector("go-subject")), 5, "students can jump between all five subjects");
  const initialPrompt = await value(prompt);
  const initialTimer = await value("#timer-value");
  await waitForSavedProgress((progress) => progress?.activeTest?.mode === "full-exam", "full exam session persisted");
  const exam = (await readIndexedDBProgress()).activeTest;
  assert.deepEqual(exam.profileSubjectIds, ["english", "world-history"]);
  assert.equal(exam.endsAt - exam.startedAt, examConfig.durationSeconds * 1000);
  assert.equal(new Set(exam.questions.map((question) => question.id)).size, 120);
  assert.equal(exam.questions.filter((question) => question.subjectId === "english").length, 40);
  assert.equal(exam.questions.filter((question) => question.subjectId === "world-history").length, 40);
  assert.deepEqual(Object.fromEntries(Object.keys(examConfig.answerOptionCounts).map((type) =>
    [type, exam.questions.filter((question) => question.questionType === type).length])), {
    "single-choice": 70, "context-single-choice": 30, matching: 10, "multiple-select": 10,
  });
  assert.equal(exam.questions.reduce((sum, question) => sum + question.maxPoints, 0), 140);
  assert.ok(exam.questions.every((question) => ["source-verified", "approved"].includes(question.reviewStatus)));
  assert.match(await value(".question-number"), /Дереккөзбен салыстырылған|Сарапшы мақұлдаған/);

  const goTo = (index) => click(`${selector("go-question")}[data-index="${index}"]`);
  const answer = (index) => click(`${selector("answer")}[data-index="${index}"]`);
  const first = exam.questions[0];
  await answer(first.correctIndex);
  await click(selector("next"));
  await click(selector("previous"));
  assert.equal(await value(prompt), initialPrompt);
  const contextIndex = exam.questions.findIndex((question) => question.contextId);
  await goTo(contextIndex);
  assert.match(await value(".question-context summary"), /1\/[235]/);
  await click(selector("next"));
  assert.match(await value(".question-context summary"), /2\/[235]/);

  const multipleIndex = exam.questions.findIndex((question) => question.questionType === "multiple-select");
  const matchingIndex = exam.questions.findIndex((question) => question.questionType === "matching");
  assert.ok(multipleIndex >= 0 && matchingIndex >= 0);
  await goTo(multipleIndex);
  assert.match(await value(".question-number"), /бірнеше дұрыс жауап/);
  assert.equal(await count(selector("answer")), 6);
  const multiple = exam.questions[multipleIndex];
  for (const index of multiple.correctIndices) await answer(index);
  assert.equal(await count(selector("answer") + '[aria-pressed="true"]'), multiple.correctIndices.length);

  await goTo(matchingIndex);
  assert.match(await value(".question-number"), /Сәйкестік/);
  const matching = exam.questions[matchingIndex];
  const [firstPair, secondPair] = matching.pairs;
  const distractor = matching.matchOptions.find((choice) => !matching.pairs.some((pair) => pair.rightId === choice.id));
  const setMatch = (leftId, optionId) => evaluate(`(() => {
    const select = document.querySelector('.matching-row select[data-left="' + ${JSON.stringify(leftId)} + '"]');
    select.value = ${JSON.stringify(optionId)};
    select.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  assert.equal(await count(".matching-row select option"), 10, "each row has four shared choices plus a blank");
  await setMatch(firstPair.leftId, distractor.id);
  await setMatch(secondPair.leftId, secondPair.rightId);
  await waitForSavedProgress((progress) => progress?.activeTest?.answers[matchingIndex]?.[firstPair.leftId] === distractor.id, "matching distractor autosave");

  await waitFor(() => evaluate("Boolean(navigator.serviceWorker.controller)"), "Private Preview offline controller");
  const previewStopped = new Promise((resolve) => previewServer.once("exit", resolve));
  previewServer.kill();
  await previewStopped;
  await assert.rejects(fetch(preview), "Private Preview is unreachable outside the offline browser cache");
  await delay(1100);
  const previousDocument = await evaluate("performance.timeOrigin");
  await call("Page.reload");
  await waitFor(() => evaluate(`performance.timeOrigin !== ${previousDocument} && !!document.querySelector(${JSON.stringify(prompt)})`),
    "full exam resumes in an offline document");
  assert.equal(await evaluate("document.querySelector('.matching-row select').value"), distractor.id, "wrong matching selection survives reload");
  await goTo(0);
  assert.equal(await value(prompt), initialPrompt, "full exam returns to the saved question map");
  assert.equal(await count(selector("answer") + '[aria-pressed="true"]'), 1, "single-choice response survives reload");
  await goTo(multipleIndex);
  assert.equal(await count(selector("answer") + '[aria-pressed="true"]'), multiple.correctIndices.length, "multiple-select responses survive reload");
  assert.ok(await value("#timer-value") < initialTimer, "full exam timer continues after reload");
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await call("Emulation.setDeviceMetricsOverride", { ...viewport, deviceScaleFactor: 1, mobile: viewport.width < 821 });
    await goTo(matchingIndex);
    const layout = await evaluate(`(() => {
      const previous = document.querySelector('[data-action="previous"]').getBoundingClientRect();
      const next = document.querySelector('[data-action="next"]').getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth > innerWidth, sameRow: previous.top === next.top, equal: Math.abs(previous.width - next.width) < 1 };
    })()`);
    assert.deepEqual(layout, { overflow: false, sameRow: true, equal: true }, `matching test layout at ${viewport.width}px`);
  }
  await click(`${selector("go-subject")}[data-subject="${matching.subjectId}"]`);
  assert.match(await value(".question-subject"), new RegExp(matching.subject));
  await click(selector("finish-now"));
  await click(selector("confirm-finish"));
  await waitForElement(".result-hero");
  assert.match(await value(".result-copy p"), /4\/140 оқу ұпайы/);
  assert.equal(await count(".review-item"), 120, "full exam result reviews all 120 live questions");
  const review = `.review-item:nth-child(${matchingIndex + 1})`;
  assert.match(await value(`${review} .eyebrow`), /1\/2/);
  assert.ok((await value(`${review} p`)).includes(distractor.text), "results display the actual incorrect selected option");
  await waitForSavedProgress((progress) => !progress?.activeTest
    && progress?.latestResult?.mode === "full-exam"
    && progress.attempts[0]?.title === exam.title
    && progress.attempts[0].points === 4, "completed offline exam was saved");

  await startServer("dist-preview", previewPort);
  console.log("Offline regression passed: full exam resumed from a stopped server, graded, and saved.");
  await click('[data-view="tests"]');
  await click(selector("combo-choice") + `[data-index="${requestedCombo}"]`);
  await click(selector("start-full-exam"));
  await waitForElement(prompt);
  await waitForSavedProgress((progress) => progress?.activeTest?.mode === "full-exam", "new attempt saved");
  const { value: progress, revision } = await readIndexedDBRecord();
  progress.activeTest.endsAt = Date.now() - 1000;
  const expiryRevision = revision + 1;
  await writeIndexedDBRecord({ id: "student-state", value: progress, revision: expiryRevision });
  await evaluate(`localStorage.setItem("daiyn-ubt-progress-v1", JSON.stringify({ ...${JSON.stringify(progress)}, _savedAt: ${expiryRevision} }))`);
  await call("Page.reload");
  await waitForElement(".result-hero");
  assert.match(await value(".result-copy p"), /0\/140 оқу ұпайы/);
  assert.match(await value(".result-copy p"), /120 жауапсыз/);
  await waitForSavedProgress((current) => !current?.activeTest && current?.latestResult?.finished, "expired exam result persisted");

  await call("Page.navigate", { url: preview + "/?view=profile" });
  await waitForElement("#preview-account");
  const guestProgress = await readIndexedDBProgress();
  assert.match(await value("#preview-account"), /қонақ режимі/i);
  await click('[data-view="auth"]');
  await waitForElement("#auth-page");
  assert.equal(await count("#auth-page input[type=\"password\"]"), 0, "the local auth prototype never asks for a password");
  await click('[data-action="auth-mode"][data-mode="reset"]');
  await waitForElement("#auth-email");
  await evaluate(`(() => {
    const form = document.querySelector('#auth-form');
    form.elements.email.value = "student@example.test";
    form.requestSubmit();
  })()`);
  await waitForElement("#auth-page [role='status']");
  assert.match(await value("#auth-page"), /Хат жіберілмейді, email сақталмайды/);
  assert.equal(await evaluate('sessionStorage.getItem("daiyn-preview-account")'), null);
  assert.equal((await readIndexedDBProgress()).attempts.length, guestProgress.attempts.length);
  assert.doesNotMatch(await evaluate("localStorage.getItem('daiyn-ubt-progress-v1') || ''"), /student@example\.test/);
  await click('[data-action="auth-guest"]');
  assert.equal(await evaluate('sessionStorage.getItem("daiyn-preview-account")'), null);

  await click('[data-view="profile"]');
  await click('[data-view="auth"]');
  await click('[data-action="auth-mode"][data-mode="register"]');
  await evaluate(`(() => {
    const form = document.querySelector('#auth-form');
    form.elements.email.value = "student@example.test";
    form.requestSubmit();
  })()`);
  await call("Page.reload");
  await waitForElement(selector("preview-account-sign-out"));
  assert.match(await value("#preview-account"), /электрондық пошта/);
  assert.equal(await evaluate('sessionStorage.getItem("daiyn-preview-account")'), "email");
  assert.doesNotMatch(JSON.stringify(await readIndexedDBProgress()), /student@example\.test/);
  await click(selector("preview-account-sign-out"));
  await click('[data-view="auth"]');
  await click('[data-action="auth-google"]');
  await waitForElement(selector("preview-account-sign-out"));
  assert.equal(await evaluate('sessionStorage.getItem("daiyn-preview-account")'), "google");
  await call("Page.reload");
  await waitForElement(selector("preview-account-sign-out"));
  await click(selector("preview-account-delete-confirm"));
  await click(selector("preview-account-cancel"));
  assert.equal(await count(selector("preview-account-sign-out")), 1, "cancel keeps an active demo account");
  await click(selector("preview-account-delete-confirm"));
  await click(selector("preview-account-delete"));
  assert.equal(await evaluate('sessionStorage.getItem("daiyn-preview-account")'), null);
  assert.deepEqual(await readIndexedDBProgress(), guestProgress, "demo account actions preserve guest progress");
  await evaluate(`(() => {
    const form = document.querySelector('#study-profile-form');
    form.elements.targetScore.value = "115";
    form.elements.profileCombo.value = ${requestedCombo};
    const exam = new Date();
    exam.setDate(exam.getDate() + 21);
    form.elements.examDate.value = exam.toLocaleDateString("en-CA");
    form.requestSubmit();
  })()`);
  await waitForSavedProgress((saved) => saved?.studyProfile?.targetScore === 115, "study profile target persisted");
  assert.deepEqual((await readIndexedDBProgress()).studyProfile.profileSubjectIds, examConfig.profileCombos[requestedCombo]);
  await call("Page.reload");
  await waitForElement(selector("profile-start-combo"));
  assert.equal(await evaluate("document.querySelector('#study-profile-form select').value"), String(requestedCombo));
  assert.equal(await count("#profile-goal-progress meter"), 2, "the goal panel uses only the comparable full attempts");
  assert.match(await value("#profile-goal-progress"), /-4 балл/);
  assert.equal(await evaluate("document.querySelector('#profile-target-score').value"), "115");
  assert.ok((await readIndexedDBProgress()).studyProfile.examDate, "exam date persists after reload");
  assert.equal(await count("#profile-summary-grid .progress-card"), 6, "the cabinet summarizes tests, accuracy, study time, streak, today's study, and exam countdown");
  assert.equal(await count("#profile-activity .home-week-day"), 7, "the cabinet shows the last seven study days");
  assert.equal(await evaluate("document.querySelector('#profile-daily-goal').value"), "45", "the cabinet reuses the saved daily goal");
  assert.ok(await count("#profile-history .history-row") > 0, "the cabinet shows completed test history");
  await click('[data-view="schedule"]');
  await waitForElement("#add-task-form");
  assert.match(await value("#adaptive-study-plan"), /Емтиханға 21 күн/);
  const plannedSubject = await evaluate("document.querySelector('#add-task-form').elements.subject.options[0].value");
  await evaluate(`(() => {
    const form = document.querySelector('#add-task-form');
    form.elements.date.value = new Date().toLocaleDateString("en-CA");
    form.elements.subject.value = ${JSON.stringify(plannedSubject)};
    form.elements.minutes.value = "20";
    form.requestSubmit();
  })()`);
  await waitFor(() => evaluate(`JSON.parse(localStorage.getItem('daiyn-ubt-progress-v1')||'{}').tasks?.some((task) => task.subject === ${JSON.stringify(plannedSubject)} && !task.done)`), "profile dashboard task saved locally");
  await waitForSavedProgress((saved) => saved?.tasks.some((task) => task.subject === plannedSubject && !task.done), "profile dashboard plan persisted");
  await click('[data-view="profile"]');
  await waitForElement("#profile-plan .profile-task");
  assert.ok((await value("#profile-plan")).includes(plannedSubject), "the cabinet shows a saved upcoming study task");
  await click(selector("profile-start-combo"));
  await waitForElement(selector("combo-choice") + `[data-index="${requestedCombo}"][aria-pressed="true"]`);

  await click(mode);
  await click('#personal-practice-form button[value="diagnostic"]');
  await waitForElement(prompt);
  assert.equal(await count(selector("go-question")), 12);
  await click(selector("answer"));
  await waitForSavedProgress((saved) => saved?.activeTest?.mode === "diagnostic" && Object.hasOwn(saved.activeTest.answers, "0"), "diagnostic answer saved");
  await click('[data-view="home"]');
  await waitForElement(selector("resume-test"));
  await click(selector("resume-test"));
  assert.equal(await count(selector("answer") + '[aria-pressed="true"]'), 1);
  await call("Page.reload");
  await waitForElement(prompt);
  assert.equal(await count(selector("answer") + '[aria-pressed="true"]'), 1);
  await click(selector("finish-now"));
  await click(selector("confirm-finish"));
  await waitForElement(".result-hero");
  assert.match(await value(".result-copy h2"), /жауап аз/);
  await click('[data-view="tests"]');
  await click(mode);
  await evaluate(`(() => {
    const subject = document.querySelector('#personal-practice-form [name="subject"]');
    subject.value = "math-literacy";
    subject.dispatchEvent(new Event("change", { bubbles: true }));
    const form = document.querySelector('#personal-practice-form');
    form.elements.topic.value = "percent-discounts";
    form.elements.difficulty.value = "easy";
    form.querySelector('button[value="personal-practice"]').click();
  })()`);
  await waitForElement(prompt);
  const focusAttempt = await waitForSavedProgress((saved) => saved?.activeTest?.mode === "personal-practice" && saved.activeTest, "filtered practice saved");
  assert.ok(focusAttempt.questions.every((item) => item.difficulty === "easy" && item.topicId === "percent-discounts"));
  await click('[data-view="progress"]');
  await click(selector("review-all"));
  assert.match(await value("#toast"), /ашық тестті/);
  await click('[data-view="home"]');
  await waitForElement(selector("resume-test"));
  await click(selector("resume-test"));
  await click(selector("finish-now"));
  await click(selector("confirm-finish"));
  await waitForElement(".result-hero");
  await click('[data-view="progress"]');
  const weak = await evaluate(`(() => {
    const button = document.querySelector('[data-action="start-weak-topic"]');
    return { subject: button.dataset.subject, topic: button.dataset.topic };
  })()`);
  await click(selector("start-weak-topic"));
  await waitForElement(prompt);
  const weakAttempt = await waitForSavedProgress((saved) => saved?.activeTest?.mode === "personal-practice" && saved.activeTest, "weak-topic practice saved");
  assert.ok(weakAttempt.questions.every((item) => item.subjectId === weak.subject && item.topicId === weak.topic));
  await click(selector("finish-now"));
  await click(selector("confirm-finish"));
  await waitForElement(".result-hero");

  await click('[data-view="tests"]');
  await click(selector("start-quick") + '[data-count="5"]');
  await waitForElement(prompt);
  assert.equal(await count(selector("go-question")), 5, "quick practice builds a five-question set");
  assert.equal(await count(selector("toggle-favorite")), 1, "quick practice exposes a favorite control");
  await click(selector("toggle-favorite"));
  await waitForSavedProgress((saved) => saved?.favoriteQuestions?.length === 1, "favorite question saved locally");
  await click(selector("finish-now"));
  await click(selector("confirm-finish"));
  await waitForElement(".result-hero");
  await call("Page.reload");
  await waitForElement("#profile-summary-grid");
  await waitForSavedProgress((saved) => saved?.favoriteQuestions?.length === 1, "favorites survive reload");
  await call("Page.navigate", { url: preview + "/?view=tests" });
  await waitForElement(selector("start-quick"));
  await click('[data-view="library"]');
  await click(selector("library-tab") + '[data-tab="favorites"]');
  await waitForElement(".favorite-card");
  assert.match(await value(".favorite-card"), /Дұрыс жауап/);
  await click(selector("start-favorites-review"));
  await waitForElement(prompt);
  assert.equal(await count(selector("go-question")), 1, "favorite review opens the saved question set");
  await click(selector("finish-now"));
  await click(selector("confirm-finish"));
  await waitForElement(".result-hero");

  await checkMobileBrowser({ call, evaluate, preview, click, waitFor, waitForElement });
  await call("Page.navigate", { url: production + "/?view=tests" });
  await waitForElement(mode);
  await click(selector("test-mode") + '[data-mode="combo"]');
  assert.equal(await count(selector("start-full-exam") + ":enabled"), 0);
  assert.equal(await count(selector("start-combo") + ":enabled"), 0, "public combo remains unavailable without approved questions");
  await call("Page.navigate", { url: production + "/?view=tests" });
  await waitFor(() => evaluate(`location.origin === ${JSON.stringify(production)} && !!document.querySelector(${JSON.stringify(mode)})`), "production");
  await click(mode);
  const publicManifest = JSON.parse(await readFile("dist/data/manifest.json", "utf8"));
  assert.equal(publicManifest.privatePreview, false);
  assert.equal(publicManifest.buildMode, "public");
  assert.equal(await count(selector("practice-variant") + ":enabled"), publicManifest.subjects[0].practice.approved.length);
  if (publicManifest.subjects[0].approvedQuestionCount === 0) {
    assert.equal(await count("#personal-practice-form button:enabled"), 0);
  }
  for (const subject of publicManifest.subjects) {
    const status = await evaluate(`fetch(${JSON.stringify(`./data/${subject.file}`)}).then((response) => response.status)`);
    assert.equal(status, subject.approvedQuestionCount ? 200 : 404, `${subject.id} public JSON route`);
  }
  await click(".profile-button");
  await waitForElement('.main-content [data-view="progress"]');
  assert.equal(await count("#preview-account"), 0, "the public profile remains a guest view");
  assert.deepEqual(errors, []);
  console.log(`Browser checks passed: 16 subject cards, ${verified} completed variants, 12 combo choices, live 120-question resume/timer/scoring, mobile width and public status gate.`);
} finally {
  ws?.close();
  for (const child of children.reverse()) {
    if (child.exitCode === null && child.signalCode === null && child.pid) {
      const closed = new Promise((resolve) => child.once("exit", resolve));
      child.kill();
      await closed;
    }
  }
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
