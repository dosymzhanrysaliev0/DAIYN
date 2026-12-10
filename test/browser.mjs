import assert from "node:assert/strict";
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

function syntheticFullExam(manifest, config, profileSubjectIds) {
  const subjectIds = [...config.mandatorySubjectIds, ...profileSubjectIds];
  const subjects = new Map(manifest.subjects.map((subject) => [subject.id, subject]));
  const questions = [];
  for (const subjectId of subjectIds) {
    const subject = subjects.get(subjectId);
    const plan = config.subjectBlueprints[subjectId] || config.profileSubject;
    const difficultyPool = Object.entries(plan.difficulty).flatMap(([level, amount]) => Array(amount).fill(level));
    const remainingTypes = { ...plan.questionTypes };
    let number = 0;
    const add = (questionType, contextId) => {
      const id = `fixture-${subjectId}-${String(++number).padStart(2, "0")}`;
      const question = {
        id,
        subjectId,
        subject: subject.name,
        topicId: "fixture-topic",
        topicTitle: "Синтетикалық браузер сынағы",
        difficulty: difficultyPool.shift(),
        questionType,
        prompt: `Синтетикалық емтихан сынағы · ${subject.name} · ${number}`,
        maxPoints: plan.pointValues?.[questionType] || (["matching", "multiple-select"].includes(questionType) ? 2 : 1),
        explanation: "Бұл — браузерлік регрессияға арналған уақытша синтетикалық fixture.",
      };
      if (["single-choice", "context-single-choice", "multiple-select"].includes(questionType)) {
        question.answers = ["Дұрыс жауап", "Қате жауап 1", "Қате жауап 2", "Қате жауап 3"];
      }
      if (["single-choice", "context-single-choice"].includes(questionType)) question.correctIndex = 0;
      if (questionType === "context-single-choice") {
        question.contextId = contextId;
        question.context = `Уақытша ортақ мәнмәтін: ${contextId}.`;
      }
      if (questionType === "multiple-select") {
        question.correctIndices = [0, 1];
        question.scoringRule = "ntc-rule-18-2024";
      }
      if (questionType === "matching") {
        question.pairs = [
          { leftId: `${id}-l1`, left: "Бірінші", rightId: `${id}-r1`, right: "А" },
          { leftId: `${id}-l2`, left: "Екінші", rightId: `${id}-r2`, right: "Ә" },
        ];
        question.matchOptions = [
          { id: `${id}-r1`, text: "А" },
          { id: `${id}-r2`, text: "Ә" },
        ];
      }
      questions.push(question);
    };
    for (const [groupIndex, group] of (plan.contextGroups || []).entries()) {
      remainingTypes[group.questionType] -= group.size * group.sets;
      for (let set = 0; set < group.sets; set += 1) {
        const contextId = `${subjectId}-fixture-context-${groupIndex + 1}-${set + 1}`;
        for (let index = 0; index < group.size; index += 1) add(group.questionType, contextId);
      }
    }
    for (const [questionType, amount] of Object.entries(remainingTypes)) {
      for (let index = 0; index < amount; index += 1) add(questionType);
    }
    assert.equal(difficultyPool.length, 0, `${subjectId} fixture uses all difficulty slots`);
  }
  assert.equal(questions.length, 120);
  assert.equal(questions.reduce((sum, question) => sum + question.maxPoints, 0), 140);
  const firstQuestionBySubject = Object.fromEntries(subjectIds.map((id) => [
    id,
    questions.findIndex((question) => question.subjectId === id),
  ]));
  const now = Date.now();
  return {
    mode: "full-exam",
    title: `Синтетикалық ҰБТ UI сынағы · ${profileSubjectIds.join(" + ")}`,
    startedAt: now,
    endsAt: now + config.durationSeconds * 1000,
    profileSubjectIds,
    questions,
    answers: {},
    lastBySubject: firstQuestionBySubject,
    index: 0,
  };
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
const production = `http://daiyn.test:${productionPort}`;
let ws;
try {
  for (const [folder, port] of [["dist-preview", previewPort], ["dist", productionPort]]) {
    run(process.execPath, ["scripts/serve.mjs", folder], { ...process.env, PORT: String(port) });
    await waitFor(() => fetch(`http://127.0.0.1:${port}/`).then((r) => r.ok, () => false), folder);
  }
  run(chromium, [
    "--headless", ...(process.env.CHROMIUM_OUTER_SANDBOX === "1" ? ["--no-sandbox"] : []), "--no-proxy-server", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--host-resolver-rules=MAP daiyn.test 127.0.0.1", "about:blank",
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
  await call("Page.navigate", { url: preview + "/?view=tests" });
  await waitForElement(mode);
  await click(mode);
  const manifest = JSON.parse(await readFile("dist-preview/data/manifest.json", "utf8"));
  const examConfig = JSON.parse(await readFile("dist-preview/data/exam-config.json", "utf8"));
  assert.equal(manifest.privatePreview, true);
  assert.equal(manifest.buildMode, "private-preview");
  assert.equal(await count(selector("single-choice")), 16);
  assert.equal(banks.length, 0, "subject banks are loaded only when needed");
  await click(selector("test-mode") + '[data-mode="combo"]');
  assert.equal(await count(selector("combo-choice")), examConfig.profileCombos.length);
  for (let index = 0; index < examConfig.profileCombos.length; index += 1) {
    await click(selector("combo-choice") + `[data-index="${index}"]`);
    assert.equal(await count(selector("combo-choice") + '[aria-pressed="true"]'), 1);
    assert.equal(await count(selector("start-full-exam") + ":enabled"), 0, "Private Preview cannot bypass approved-only full-exam access");
  }
  await click(mode);
  let verified = 0;
  for (const subject of manifest.subjects) {
    const card = selector("single-choice") + `[data-subject="${subject.id}"]`;
    await click(card);
    assert.equal(await count(selector("practice-variant")), 5 + subject.practice.checked.filter(({ variant }) => variant > 5).length);
    assert.equal(await count(selector("practice-variant") + ":enabled"), subject.practice.checked.length);
    assert.equal(await count(start + ":enabled"), Number(subject.practice.checked.length > 0));
    const bank = JSON.parse(await readFile(new URL(subject.file, new URL("../dist-preview/data/", import.meta.url)), "utf8"));
    const sourceQuestions = bank.topics.flatMap((topic) => topic.questions);
    let matches = 0;
    for (const { variant } of subject.practice.checked) {
      await click(selector("practice-variant") + `[data-variant="${variant}"]`);
      await click(start);
      await waitForElement(prompt);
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
  assert.equal(await count(".trend-column"), 14, "interactive chart covers the last 14 days");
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
  await click('[data-view="home"]');
  await waitForElement("#today-progress-label");
  assert.match(await value("#today-progress-label"), /\d+ \/ 45 мин/, "home progress updates after returning from another view");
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
  await waitForElement('[data-action="library-tab"][data-tab="history"]');
  await click('[data-action="library-tab"][data-tab="history"]');
  await waitForElement(".history-library");
  assert.equal(await count(".history-event-card"), 30, "history library shows searchable event cards");
  await click('[data-action="history-region"][data-region="world"]');
  await waitForElement(".history-flashcard");
  await click('[data-action="history-flash-reveal"]');
  assert.ok(await count(".history-flashcard.revealed") === 1, "history flashcard reveals its explanation");
  await evaluate("document.querySelector('[data-action=\"history-search\"]').value='олимп'; document.querySelector('[data-action=\"history-search\"]').dispatchEvent(new Event('input',{bubbles:true}))");
  await waitForElement(".history-event-card");
  assert.ok(await count(".history-event-card") > 0, "history search filters real event data");
  await click('[data-action="library-tab"][data-tab="flashcards"]');
  await waitForElement('[data-action="topic-flash-reveal"]');
  await click('[data-action="topic-flash-reveal"]');
  assert.ok(await count(".history-flashcard.revealed") === 1, "topic flashcards reveal their answers");

  await call("Page.navigate", { url: preview + "/?view=tests" });
  await waitForElement(mode);
  const fullExamFixture = syntheticFullExam(manifest, examConfig, examConfig.profileCombos[0]);
  const savedProgress = {
    schemaVersion: 3,
    attempts: [],
    checks: {},
    tasks: [],
    minutesByDate: {},
    readMaterials: [],
    reports: [],
    reviewItems: [],
    dailyGoalMinutes: 30,
    activeTest: fullExamFixture,
    latestResult: null,
  };
  const fixtureRevision = Date.now() + 1000;
  await evaluate(`localStorage.setItem("daiyn-ubt-progress-v1", JSON.stringify({ ...${JSON.stringify(savedProgress)}, _savedAt: ${fixtureRevision} }))`);
  await writeIndexedDBRecord({ id: "student-state", value: savedProgress, revision: fixtureRevision });
  await call("Page.reload");
  await waitForElement(prompt);
  assert.ok((await value(".question-number")).includes("Сұрақ 1 / 120"));
  assert.equal(await count(selector("go-question")), 120, "full-exam fixture renders the complete question map");
  assert.equal(await count('[data-action="go-subject"]'), 5, "students can jump between all five subjects");
  const initialPrompt = await value(prompt);
  const initialTimer = await value("#timer-value");
  await click(selector("answer") + '[data-index="0"]');
  await waitFor(() => evaluate("JSON.parse(localStorage.getItem('daiyn-ubt-progress-v1')).activeTest.answers[0]===0"), "full exam answer autosave");
  const multipleIndex = fullExamFixture.questions.findIndex((question) => question.questionType === "multiple-select");
  const matchingIndex = fullExamFixture.questions.findIndex((question) => question.questionType === "matching");
  assert.ok(multipleIndex >= 0 && matchingIndex >= 0, "profile fixtures contain both NTC multi-answer formats");
  await click(`${selector("go-question")}[data-index="${multipleIndex}"]`);
  assert.match(await value(".question-number"), /Бірнеше жауап/);
  await click(selector("answer") + '[data-index="0"]');
  await click(selector("answer") + '[data-index="1"]');
  assert.equal(await count(selector("answer") + '[aria-pressed="true"]'), 2);
  await click(`${selector("go-question")}[data-index="${matchingIndex}"]`);
  assert.match(await value(".question-number"), /Сәйкестік/);
  await evaluate("const select=document.querySelector('.matching-row select'); select.value=select.options[1].value; select.dispatchEvent(new Event('change',{bubbles:true})); true");
  await waitFor(() => evaluate(`Object.keys(JSON.parse(localStorage.getItem('daiyn-ubt-progress-v1')).activeTest.answers[${matchingIndex}]||{}).length===1`), "matching answer autosave");
  await delay(1100);
  await call("Page.reload");
  await waitForElement(prompt);
  await click(`${selector("go-question")}[data-index="0"]`);
  assert.equal(await value(prompt), initialPrompt, "full exam returns to the saved question map");
  assert.equal(await count(selector("answer") + '[aria-pressed="true"]'), 1, "single-choice response survives reload");
  await click(`${selector("go-question")}[data-index="${multipleIndex}"]`);
  assert.equal(await count(selector("answer") + '[aria-pressed="true"]'), 2, "multiple-select responses survive reload");
  await click(`${selector("go-question")}[data-index="${matchingIndex}"]`);
  assert.equal(await count(".matching-row select"), 2, "matching rows are restored after reload");
  assert.notEqual(await evaluate("document.querySelector('.matching-row select').value"), "", "matching response survives reload");
  assert.ok(await value("#timer-value") < initialTimer, "full exam timer continues after reload");
  await click(selector("go-subject") + '[data-subject="physics"]');
  assert.match(await value(".question-subject"), /Физика/);
  await click(selector("finish-now"));
  await click(selector("confirm-finish"));
  await waitForElement(".result-hero");
  assert.ok((await value(".result-copy p")).includes("4/140 оқу ұпайы"));
  assert.equal(await count(".review-item"), 120, "full exam result reviews all 120 fixture questions");

  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    await call("Emulation.setDeviceMetricsOverride", { width: viewport.width, height: viewport.height, deviceScaleFactor: 1, mobile: viewport.width < 821 });
    await call("Page.navigate", { url: preview + "/?view=progress" });
    await waitForElement(".progress-chart-card");
    assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true, `progress horizontal overflow at ${viewport.width}px`);
    await call("Page.navigate", { url: preview + "/?view=schedule" });
    await waitForElement("#add-task-form");
    assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true, `schedule horizontal overflow at ${viewport.width}px`);
    await call("Page.navigate", { url: production + "/?view=tests" });
    await waitForElement(mode);
    assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true, `horizontal overflow at ${viewport.width}px`);
  }
  await click("[data-theme-toggle]");
  const theme = await evaluate("document.documentElement.dataset.theme");
  await call("Page.reload");
  await waitForElement(mode);
  assert.equal(await evaluate("document.documentElement.dataset.theme"), theme);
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
  for (const subject of publicManifest.subjects) {
    const status = await evaluate(`fetch(${JSON.stringify(`./data/${subject.file}`)}).then((response) => response.status)`);
    assert.equal(status, subject.approvedQuestionCount ? 200 : 404, `${subject.id} public JSON route`);
  }
  assert.deepEqual(errors, []);
  console.log(`Browser checks passed: 16 subject cards, ${verified} completed variants, 12 combo choices, synthetic 120-question resume/timer/scoring, mobile width and public status gate.`);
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
