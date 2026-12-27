import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findDuplicatePrompts, normalizePrompt, PRACTICE_POOL_SIZE, validateQuestion } from "../site/core.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = path.join(root, "site/data/manifest.json");
const today = new Date().toISOString().slice(0, 10);
const usage = `MEJE · жергілікті сұрақ редакторы (сайт жинағына кірмейді)

  npm run admin -- list [subjectId]
  npm run admin -- show <questionId>
  npm run admin -- add <subjectId> <question.json>
  npm run admin -- edit <questionId> <question.json>
  npm run admin -- status <questionId> <draft|auto-validated|reviewed|approved|rejected> [reviewer-id] [review-note]
  npm run admin -- import <subjectId> <{questions:[...]}.json>
  npm run admin -- export <output.json>
  npm run admin -- duplicates [subjectId]
  npm run admin -- history

Жаңа сұрақты draft күйінде енгіз. Мақұлдау үшін тексерілген автор, дереккөз, лицензия, reviewer-id және review-note қажет. Жеке байланыс мәліметін reviewer-id ретінде қолданба.`;

async function json(file) { return JSON.parse(await readFile(file, "utf8")); }
let manifest = await json(manifestPath);
const specificationIndex = await json(path.join(root, "site/data/subject-specifications.json"));
const specificationsById = new Map(specificationIndex.subjects.map((item) => [item.id, item]));
const banks = new Map();
for (const subject of manifest.subjects) banks.set(subject.id, await json(path.join(root, "site/data", subject.file.replace(/^\.\//, ""))));
const allQuestions = () => [...banks.values()].flatMap((bank) => bank.topics.flatMap((topic) => topic.questions));
const findQuestion = (id) => allQuestions().find((question) => question.id === id);
function assignPracticeSlot(question, subjectId, previous = null, occupied = null) {
  if (!Number.isInteger(question.practiceVariant)) {
    delete question.practiceSlot;
    return;
  }
  const variant = question.practiceVariant;
  const used = occupied || new Set(allQuestions()
    .filter((item) => item.subjectId === subjectId && item.id !== question.id && item.practiceVariant === variant && Number.isInteger(item.practiceSlot))
    .map((item) => item.practiceSlot));
  const previousSlot = previous?.practiceVariant === variant ? previous.practiceSlot : null;
  let slot = Number.isInteger(previousSlot) && previousSlot >= 0 && previousSlot < PRACTICE_POOL_SIZE && !used.has(previousSlot)
    ? previousSlot : -1;
  if (slot === -1) {
    for (let index = 0; index < PRACTICE_POOL_SIZE; index += 1) {
      if (!used.has(index)) { slot = index; break; }
    }
  }
  if (slot === -1) throw new Error(`Бұл нұсқада ${PRACTICE_POOL_SIZE} слот түгел толған.`);
  question.practiceSlot = slot;
  if (occupied) occupied.add(slot);
}

function validate(question, subjectId) {
  const bank = banks.get(subjectId);
  if (!bank) throw new Error(`Белгісіз пән: ${subjectId}`);
  const errors = validateQuestion(question, subjectId, new Set(bank.topics.map((topic) => topic.id)));
  if (errors.length) throw new Error(errors.join("\n"));
  const prompt = normalizePrompt(question.prompt);
  const duplicate = allQuestions().find((item) => item.id !== question.id && normalizePrompt(item.prompt) === prompt);
  if (duplicate) throw new Error(`Қайталанатын сұрақ мәтіні: ${duplicate.id}`);
}
async function save() {
  for (const [id, bank] of banks) {
    const subject = manifest.subjects.find((item) => item.id === id);
    for (const topic of bank.topics) {
      const record = subject.topics.find((item) => item.id === topic.id);
      if (record) record.questionCount = topic.questions.length;
    }
    subject.questionCount = bank.topics.reduce((sum, topic) => sum + topic.questions.length, 0);
    const records = bank.topics.flatMap((topic) => topic.questions);
    const approved = records.filter((question) => question.reviewStatus === "approved");
    subject.approvedQuestionCount = approved.length;
    subject.approvedBreakdown = {
      difficulty: Object.fromEntries(["easy", "medium", "hard"].map((level) => [level, approved.filter((question) => question.difficulty === level).length])),
      questionTypes: Object.fromEntries(["single-choice", "context-single-choice", "multiple-select", "matching"].map((type) => [type, approved.filter((question) => question.questionType === type).length])),
      contextGroups: {},
    };
    const contextGroups = new Map();
    for (const question of approved.filter((item) => item.contextId)) {
      const key = `${question.questionType}:${question.contextId}`;
      contextGroups.set(key, [...(contextGroups.get(key) || []), question]);
    }
    for (const group of contextGroups.values()) {
      if (group.length < 2 || !group.every((question) => question.reviewStatus === "approved" && question.context === group[0].context)) continue;
      const byType = subject.approvedBreakdown.contextGroups[group[0].questionType] ||= {};
      byType[group.length] = (byType[group.length] || 0) + 1;
    }
    subject.availableQuestionCount = records.filter((question) => question.reviewStatus !== "rejected").length;
    await writeFile(path.join(root, "site/data", subject.file.replace(/^\.\//, "")), `${JSON.stringify(bank, null, 2)}\n`);
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}
async function record(action, questionId, details = {}) {
  const historyPath = path.join(root, "admin/history.json");
  await mkdir(path.dirname(historyPath), { recursive: true });
  let history = [];
  try { history = await json(historyPath); } catch (error) { if (error.code !== "ENOENT") throw error; }
  history.push({ at: new Date().toISOString(), action, questionId, ...details });
  await writeFile(historyPath, `${JSON.stringify(history.slice(-1000), null, 2)}\n`);
}
function assertApprovable(question) {
  if (question.source?.type === "unverified-demo" || !question.source?.reference || !question.author || /анықталмаған|unknown|unspecified/i.test(question.author)) throw new Error("Мақұлдау тоқтатылды: тексерілген автор мен дереккөз қажет.");
  if (!question.license || question.license === "unresolved") throw new Error("Мақұлдау тоқтатылды: қолдануға рұқсат/лицензия анықталмаған.");
}

const [command, ...args] = process.argv.slice(2);
if (!command || command === "help" || command === "--help") { console.log(usage); process.exit(0); }
if (command === "list") {
  const questions = allQuestions().filter((question) => !args[0] || question.subjectId === args[0]);
  for (const question of questions) console.log(`${question.reviewStatus.padEnd(9)} ${question.id} · ${question.prompt.slice(0, 100)}`);
  console.log(`Барлығы: ${questions.length}`);
} else if (command === "show") {
  const question = findQuestion(args[0]);
  if (!question) throw new Error("Сұрақ ID табылмады.");
  console.log(JSON.stringify(question, null, 2));
} else if (command === "duplicates") {
  const questions = allQuestions().filter((question) => !args[0] || question.subjectId === args[0]);
  const duplicates = findDuplicatePrompts(questions);
  console.log(duplicates.length ? JSON.stringify(duplicates, null, 2) : "Қайталанатын сұрақ мәтіні табылмады.");
} else if (command === "add" || command === "edit") {
  const subjectId = command === "add" ? args[0] : findQuestion(args[0])?.subjectId;
  const questionId = command === "add" ? null : args[0];
  const inputPath = command === "add" ? args[1] : args[1];
  if (!subjectId || !inputPath) throw new Error("Пән/сұрақ ID немесе JSON файлы көрсетілмеді.");
  const incoming = await json(path.resolve(inputPath));
  if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) throw new Error("Файлда бір сұрақ JSON объектісі болуы керек.");
  const bank = banks.get(subjectId);
  const previous = questionId ? findQuestion(questionId) : null;
  if (command === "edit" && !previous) throw new Error("Сұрақ табылмады.");
  const question = { ...incoming, id: questionId || incoming.id, subjectId, version: previous ? previous.version + 1 : Math.max(1, Number(incoming.version) || 1), updatedAt: today, reviewStatus: "draft" };
  delete question.reviewerId; delete question.reviewNote; delete question.reviewedAt; delete question.autoValidatedAt; delete question.autoValidationVersion;
  if (previous) {
    const index = bank.topics.find((topic) => topic.id === previous.topicId).questions.findIndex((item) => item.id === previous.id);
    const topic = bank.topics.find((item) => item.id === previous.topicId);
    if (question.topicId !== previous.topicId) throw new Error("Тақырыпты ауыстыруға бұл команда рұқсат бермейді; жаңа сұрақ ретінде енгіз.");
    assignPracticeSlot(question, subjectId, previous);
    validate(question, subjectId); topic.questions[index] = question;
  } else {
    if (findQuestion(question.id)) throw new Error(`Бұл ID бұрыннан бар: ${question.id}`);
    assignPracticeSlot(question, subjectId);
    validate(question, subjectId);
    const topic = bank.topics.find((item) => item.id === question.topicId);
    if (!topic) throw new Error(`Тақырып табылмады: ${question.topicId}`);
    topic.questions.push(question);
  }
  await save(); await record(command, question.id, { status: question.reviewStatus, version: question.version });
  console.log(`${question.id} ${command === "add" ? "қосылды" : "өзгертілді"}; күйі draft.`);
} else if (command === "status") {
  const question = findQuestion(args[0]);
  const status = args[1];
  if (!question || !["draft", "auto-validated", "reviewed", "approved", "rejected"].includes(status)) throw new Error("Сұрақ немесе reviewStatus қате.");
  if (status === "approved") assertApprovable(question);
  if (status === "draft") { delete question.reviewerId; delete question.reviewNote; delete question.reviewedAt; delete question.autoValidatedAt; delete question.autoValidationVersion; }
  else if (status === "auto-validated") {
    question.reviewStatus = status; question.autoValidatedAt = today; question.autoValidationVersion = 1;
    validate(question, question.subjectId);
  } else {
    const reviewerId = args[2] || "";
    const reviewNote = args.slice(3).join(" ").trim();
    if (!/^[a-z0-9][a-z0-9-]{2,60}$/.test(reviewerId) || reviewNote.length < 10 || reviewNote.length > 1000) throw new Error("Reviewed/approved/rejected үшін reviewer-id және кемінде 10 таңбалы review-note қажет.");
    question.reviewerId = reviewerId; question.reviewNote = reviewNote; question.reviewedAt = today; delete question.autoValidatedAt; delete question.autoValidationVersion;
  }
  question.reviewStatus = status; question.version += 1; question.updatedAt = today;
  const subject = manifest.subjects.find((item) => item.id === question.subjectId);
  const validationErrors = validateQuestion(question, question.subjectId, new Set(subject?.topics.map((topic) => topic.id) || []));
  if (validationErrors.length) throw new Error(validationErrors.join("\n"));
  if (["auto-validated", "reviewed", "approved"].includes(status) && !specificationsById.get(question.subjectId)?.officialSections.includes(question.officialSection)) {
    throw new Error("Тексеру мәртебесіне өту үшін officialSection пәннің 2026 ҰТО спецификациясындағы бөліммен дәл сәйкес болуы керек.");
  }
  await save(); await record("status", question.id, { status, version: question.version });
  console.log(`${question.id}: reviewStatus=${status}, version=${question.version}`);
} else if (command === "import") {
  const subjectId = args[0];
  const incoming = await json(path.resolve(args[1] || ""));
  const questions = Array.isArray(incoming) ? incoming : incoming.questions;
  if (!banks.has(subjectId) || !Array.isArray(questions) || questions.length > 5000) throw new Error("Импорт файлы {questions:[...]} түрінде және дұрыс пәнмен берілуі керек (ең көбі 5000).");
  const staged = questions.map((item) => {
    const question = { ...item, subjectId, reviewStatus: "draft", updatedAt: today, version: Math.max(1, Number(item.version) || 1) };
    delete question.reviewerId; delete question.reviewNote; delete question.reviewedAt; delete question.autoValidatedAt; delete question.autoValidationVersion;
    return question;
  });
  const ids = new Set(allQuestions().map((question) => question.id));
  const occupiedByVariant = new Map();
  for (const question of staged) {
    if (ids.has(question.id)) throw new Error(`ID қайталанды: ${question.id}`);
    ids.add(question.id);
    if (Number.isInteger(question.practiceVariant) && !occupiedByVariant.has(question.practiceVariant)) {
      occupiedByVariant.set(question.practiceVariant, new Set(allQuestions()
        .filter((item) => item.subjectId === subjectId && item.practiceVariant === question.practiceVariant && Number.isInteger(item.practiceSlot))
        .map((item) => item.practiceSlot)));
    }
    assignPracticeSlot(question, subjectId, null, occupiedByVariant.get(question.practiceVariant));
    validate(question, subjectId);
  }
  const duplicates = findDuplicatePrompts([...allQuestions(), ...staged]);
  if (duplicates.length) throw new Error(`Импорттағы сұрақ мәтіні қайталанады: ${duplicates.map((item) => item.duplicateId).join(", ")}`);
  const bank = banks.get(subjectId);
  for (const question of staged) {
    const topic = bank.topics.find((item) => item.id === question.topicId);
    if (!topic) throw new Error(`Тақырып табылмады: ${question.topicId}`);
    topic.questions.push(question);
  }
  await save(); await record("import", `${staged.length} questions`, { subjectId });
  console.log(`${staged.length} сұрақ draft күйінде импортталды.`);
} else if (command === "export") {
  if (!args[0]) throw new Error("Экспорт файлының жолын көрсет: npm run admin -- export my-questions.json");
  await writeFile(path.resolve(args[0]), `${JSON.stringify({ schemaVersion: 1, exportedAt: new Date().toISOString(), questions: allQuestions() }, null, 2)}\n`);
  console.log(`Экспортталды: ${path.resolve(args[0])}`);
} else if (command === "history") {
  try { console.log(await readFile(path.join(root, "admin/history.json"), "utf8")); }
  catch (error) { if (error.code === "ENOENT") console.log("Өзгеріс тарихы әлі бос."); else throw error; }
} else throw new Error(`Белгісіз команда: ${command}\n\n${usage}`);
