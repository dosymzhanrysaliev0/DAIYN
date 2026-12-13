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
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => void dialog.accept());
  const initial = await page.goto(endpoint.href);
  assert.equal(initial.headers()["x-robots-tag"], "noindex, nofollow");
  assert.match(initial.headers()["content-security-policy"], /default-src 'none'/);
  await page.locator("#workspace").waitFor();
  const originalStats = await page.locator("#stats").textContent();
  const bankSize = JSON.parse(await readFile("dist-admin/questions.json", "utf8")).questions.length;
  assert.ok(originalStats.startsWith(`Қорда ${bankSize} жазба.`));
  const draft = {
    id: "admin-test-item", prompt: "Әкімшілік редактордың сынақ жазбасы. 1 + 2 қанша?",
    explanation: "Бір мен екінің қосындысы үшке тең.", answers: ["3", "2", "4", "5"],
    correctIndex: 0, difficulty: "easy", questionType: "single-choice", language: "kk",
    reviewStatus: "approved", author: "Тест", source: { type: "original", reference: "Тест жазбасы" },
    license: "unresolved", maxPoints: 1,
  };
  const question = page.locator("#question-json");
  const save = () => page.locator("#editor button[type=submit]").click();
  await question.fill(JSON.stringify(draft));
  await save();
  const record = JSON.parse(await question.inputValue());
  assert.equal(record.reviewStatus, "draft", "editor never grants expert approval");
  await page.locator("#variant").selectOption("10");
  await question.fill(JSON.stringify({ ...record, explanation: "Үш саны — осы есептің дұрыс жауабы." }));
  await save();
  assert.equal(JSON.parse(await question.inputValue()).practiceVariant, 10);
  await page.locator("#delete-question").click();
  assert.equal(await page.locator("#stats").textContent(), originalStats);
  await page.locator("#undo").click();
  assert.equal(JSON.parse(await question.inputValue()).id, draft.id);
  await page.locator("#report-text").fill("ID: admin-test-item\nНұсқа: 2\nҚате түрі: Сұрақ түсініксіз\nТүсіндірме: сақталмайтын сынақ.");
  await page.locator("#report-form button[type=submit]").click();
  assert.match(await page.locator("#reports").textContent(), /admin-test-item/);
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#export").click()]);
  const backupFile = await download.path();
  const backup = JSON.parse(await readFile(backupFile, "utf8"));
  assert.equal(backup.reports.length, 1);
  assert.equal(Object.hasOwn(backup.reports[0], "description"), false, "student free text is not retained");
  await page.locator("#delete-question").click();
  await page.locator("#import").setInputFiles(backupFile);
  await page.getByText("Жұмыс көшірмесі қалпына келтірілді.", { exact: true }).waitFor();
  await page.locator("#question").selectOption(draft.id);
  assert.equal(JSON.parse(await question.inputValue()).version, 2);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
  console.log("Admin preview: validate, add, edit, assign, delete, undo, report and restore passed.");
} finally {
  await browser.close();
}
