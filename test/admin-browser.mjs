import assert from "node:assert/strict";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const modulePath = process.env.DAIYN_PLAYWRIGHT_MODULE;
if (!modulePath) throw new Error("Set DAIYN_PLAYWRIGHT_MODULE to a locally installed playwright/index.mjs.");
const endpoint = new URL(process.env.DAIYN_ADMIN_URL || "http://127.0.0.1:4174/");
assert.ok(["127.0.0.1", "localhost"].includes(endpoint.hostname), "The smoke test uses the local admin workspace.");
const { firefox } = await import(pathToFileURL(path.resolve(modulePath)));
const browser = await firefox.launch();
try {
  const page = await browser.newPage({ acceptDownloads: true, viewport: { width: 390, height: 844 } });
  const errors = [];
  const confirmations = [];
  let dismissNextConfirmation = false;
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", async (dialog) => {
    confirmations.push({ type: dialog.type, message: dialog.message });
    if (dismissNextConfirmation) {
      dismissNextConfirmation = false;
      await dialog.dismiss();
    } else await dialog.accept();
  });
  const initial = await page.goto(endpoint.href);
  assert.equal(initial.headers()["x-robots-tag"], "noindex, nofollow");
  assert.match(initial.headers()["content-security-policy"], /default-src 'none'/);
  await page.locator("#workspace").waitFor();
  const originalStats = await page.locator("#stats").textContent();
  const workspace = JSON.parse(await readFile("dist-admin/questions.json", "utf8"));
  const bankSize = workspace.questions.length;
  assert.ok(originalStats.startsWith(`Қорда ${bankSize} жазба.`));
  const subjects = await page.locator("#subject option").evaluateAll((options) =>
    options.map((option) => ({ id: option.value, name: option.textContent })));
  assert.equal(subjects.length, 16, "the local panel lists every subject");
  assert.equal(await page.locator("#status-filter option").count(), 7, "the panel exposes all review statuses plus the unfiltered choice");
  for (const subject of subjects) {
    await page.locator("#subject").selectOption(subject.id);
    assert.match(await page.locator("#variants").textContent(), /1-нұсқа:/);
    assert.match(await page.locator("#variants").textContent(), /20-нұсқа:/);
    assert.match(await page.locator("#variants").textContent(), /20-нұсқа: \d+\/250/);
    assert.match(await page.locator("#expert-queue-summary").textContent(), /жазба/);
    assert.match(await page.locator("#similarity-summary").textContent(), /Dice trigram/);
  }
  const firstSubject = subjects[0].id;
  await page.locator("#subject").selectOption(firstSubject);
  await page.locator("#status-filter").selectOption("source-verified");
  assert.ok(await page.locator("#question option").count() > 0, "review status filters the subject bank");
  await page.locator("#status-filter").selectOption("");
  const sourceQuestion = workspace.questions.find((record) =>
    record.subjectId === firstSubject && record.practiceVariant === 1
      && record.questionType === "single-choice" && /\d/.test(record.prompt));
  assert.ok(sourceQuestion, "the temporary duplicate fixture is based on a real draft-independent item");
  const draft = structuredClone(sourceQuestion);
  draft.id = "admin-test-item";
  draft.prompt = draft.prompt.replace(/\d+/u, (number) => String(Number(number) + 1));
  draft.explanation = "Уақытша жұмыс көшірмесіне арналған сынақ түсіндірмесі.";
  draft.author = "Disposable admin test fixture";
  draft.source = { type: "original", reference: "Disposable local smoke-test data", url: null };
  draft.reviewStatus = "approved";
  const question = page.locator("#question-json");
  const save = () => page.locator("#editor button[type=submit]").click();
  await question.fill(JSON.stringify(draft));
  await save();
  let record = JSON.parse(await question.inputValue());
  assert.equal(record.reviewStatus, "draft", "editor never grants expert approval");
  assert.notEqual(record.practiceSlot, sourceQuestion.practiceSlot, "a new slot is assigned inside the selected variant pool");
  const expectedVersion = record.version + 3;
  assert.match(await page.locator("#similarity-summary").textContent(), /кандидаттары/);
  assert.ok((await page.locator("#similar-questions").textContent()).includes(draft.id),
    "number-masked near duplicates are surfaced for human review");
  const editedCorrectIndex = (record.correctIndex + 1) % record.answers.length;
  const editedSource = { ...record.source, reference: "Updated disposable source note" };
  await question.fill(JSON.stringify({
    ...record,
    correctIndex: editedCorrectIndex,
    explanation: "Түзетілген уақытша түсіндірме.",
    source: editedSource,
  }));
  await save();
  record = JSON.parse(await question.inputValue());
  assert.equal(record.correctIndex, editedCorrectIndex, "the answer key is editable");
  assert.equal(record.explanation, "Түзетілген уақытша түсіндірме.");
  assert.equal(record.source.reference, editedSource.reference, "source details are editable");
  await page.locator("#variant").selectOption("20");
  await question.fill(JSON.stringify({ ...record, explanation: "Үш саны — осы есептің дұрыс жауабы." }));
  await save();
  record = JSON.parse(await question.inputValue());
  assert.equal(record.practiceVariant, 20);
  assert.equal(Number.isInteger(record.practiceSlot) && record.practiceSlot >= 0 && record.practiceSlot < 250, true);
  await save();
  assert.equal(JSON.parse(await question.inputValue()).practiceSlot, record.practiceSlot, "editing keeps the assigned slot stable");
  dismissNextConfirmation = true;
  await page.locator("#delete-question").click();
  assert.equal(JSON.parse(await question.inputValue()).id, draft.id, "canceling deletion keeps the disposable record");
  assert.match(confirmations.at(-1).message, /жойылсын ба/);
  await page.locator("#delete-question").click();
  assert.equal(await page.locator("#stats").textContent(), originalStats);
  await page.locator("#undo").click();
  assert.equal(JSON.parse(await question.inputValue()).id, draft.id);
  await page.locator("#report-text").fill("ID: admin-test-item\nНұсқа: 2\nҚате түрі: Сұрақ түсініксіз\nТүсіндірме: сақталмайтын сынақ.");
  await page.locator("#report-form button[type=submit]").click();
  assert.match(await page.locator("#reports").textContent(), /admin-test-item/);
  assert.match(await page.locator("#reports").textContent(), /сақталмайтын сынақ/);
  await page.locator("#reports").getByRole("button", { name: "Сұрақты ашу" }).click();
  assert.equal(JSON.parse(await question.inputValue()).id, draft.id);
  await page.locator("#reports").getByRole("button", { name: "Қаралды деп белгілеу" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#export").click()]);
  const backupFile = await download.path();
  const backup = JSON.parse(await readFile(backupFile, "utf8"));
  assert.equal(backup.reports.length, 1);
  assert.equal(backup.reports[0].handled, true);
  assert.equal(Object.hasOwn(backup.reports[0], "description"), false, "student free text is not retained");
  await page.locator("#delete-question").click();
  await page.locator("#import").setInputFiles(backupFile);
  assert.match(confirmations.at(-1).message, /резервпен ауыстырасың ба/);
  await page.getByText("Жұмыс көшірмесі қалпына келтірілді.", { exact: true }).waitFor();
  await page.locator("#question").selectOption(draft.id);
  assert.equal(JSON.parse(await question.inputValue()).version, expectedVersion);
  assert.equal(confirmations.length, 4, "delete and restore each require a confirmation dialog");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
  console.log("Admin preview: 16 subjects, variants, statuses, expert/similarity candidates, edit, cancel/confirm delete and disposable restore passed.");
} finally {
  await browser.close();
}
