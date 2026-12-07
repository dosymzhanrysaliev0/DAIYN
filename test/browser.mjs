import assert from "node:assert/strict";
import { spawn } from "node:child_process";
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
  run(process.env.CHROMIUM || "chromium", [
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
  assert.equal(await count(selector("single-choice")), 16);
  assert.equal(banks.length, 0, "subject banks are loaded only when needed");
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
      await click('[data-view="tests"]');
      await click(mode);
      verified += 1;
      matches += 1;
    }
    console.log(`${subject.name}: card checked, ${matches} ready variants completed and retaken`);
  }
  await call("Emulation.setDeviceMetricsOverride", { width: 375, height: 750, deviceScaleFactor: 1, mobile: true });
  assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
  await click("[data-theme-toggle]");
  const theme = await evaluate("document.documentElement.dataset.theme");
  await call("Page.reload");
  await waitForElement(mode);
  assert.equal(await evaluate("document.documentElement.dataset.theme"), theme);
  await click(selector("test-mode") + '[data-mode="combo"]');
  assert.equal(await count(selector("start-full-exam") + ":enabled"), 0);
  await click(selector("start-combo"));
  await waitForElement(prompt);
  assert.equal(await count(selector("go-question")), 15);
  const firstComboQuestion = await value(prompt);
  await click(selector("answer"));
  const subjectNav = selector("go-subject");
  const firstSubject = await evaluate(`document.querySelector('${subjectNav}[aria-pressed="true"]').dataset.subject`);
  await click(subjectNav + '[aria-pressed="false"]');
  assert.notEqual(await value(prompt), firstComboQuestion);
  await click(subjectNav + `[data-subject="${firstSubject}"]`);
  assert.equal(await value(prompt), firstComboQuestion);
  assert.equal(await count(selector("answer") + '[aria-pressed="true"]'), 1);
  await call("Page.navigate", { url: production + "/?view=tests" });
  await waitFor(() => evaluate(`location.origin === ${JSON.stringify(production)} && !!document.querySelector(${JSON.stringify(mode)})`), "production");
  await click(mode);
  assert.equal(await count(selector("practice-variant") + ":enabled"), manifest.subjects[0].practice.approved.length);
  assert.deepEqual(errors, []);
  console.log(`Browser checks passed: 16 subject cards, ${verified} completed variants, reload/timer, mobile width and public status gate.`);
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
