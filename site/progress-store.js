import { MAX_PRACTICE_VARIANT, PRACTICE_POOL_SIZE, getMatchingOptions, scoreTest } from "./core.js?v=20";

const DATABASE = "daiyn-ubt-progress";
const DATABASE_VERSION = 1;
const STORE_NAME = "records";
const STATE_KEY = "student-state";
const LEGACY_KEY = "daiyn-ubt-progress-v1";
const MAX_IMPORT_BYTES = 5_000_000;
const MAX_TASKS = 200;
const MAX_REVIEW_ITEMS = 100;
const MAX_FAVORITE_QUESTIONS = 200;
const MAX_PRACTICE_SEEN_POOLS = 400;
const TEST_MODES = new Set(["combo", "single", "single-demo", "subject-practice", "full-exam", "review", "diagnostic", "personal-practice", "quick", "favorites"]);
const REPORT_ERROR_TYPES = new Set(["answer-key", "question-wording", "answer-options", "explanation", "other"]);
let lastSaveRevision = 0;

export function emptyProgress() {
  return { schemaVersion: 3, attempts: [], checks: {}, tasks: [], minutesByDate: {}, readMaterials: [], reports: [], reviewItems: [], favoriteQuestions: [], practiceSeen: {}, dailyGoalMinutes: 30, studyProfile: { targetScore: null, profileSubjectIds: [] }, activeTest: null, latestResult: null };
}

export function normalizeProgress(value) { return cleanProgress(value); }

export function isValidWeeklyMinutes(minutes) {
  return Array.isArray(minutes) && minutes.length === 7 && minutes.every((value) =>
    value === null || (Number.isInteger(value) && value >= 0 && value <= 240 && value % 5 === 0));
}

function cleanProgress(value) {
  const empty = emptyProgress();
  if (!value || typeof value !== "object" || Array.isArray(value)) return empty;
  const attempts = Array.isArray(value.attempts) ? value.attempts.filter(isValidAttempt).map((item) => ({ id: item.id, mode: TEST_MODES.has(item.mode) ? item.mode : undefined, title: item.title, date: item.date, correct: item.correct, partial: item.partial || 0, points: item.points || 0, maxPoints: item.maxPoints || item.total, percent: item.percent, total: item.total, elapsedMinutes: item.elapsedMinutes || 0, bySubject: cleanStats(item.bySubject), byTopic: cleanStats(item.byTopic) })) : [];
  const tasks = Array.isArray(value.tasks) ? value.tasks.slice(0, MAX_TASKS).filter(isValidTask).map((item) => ({ id: item.id, date: item.date, subject: item.subject, minutes: item.minutes, done: item.done })) : [];
  const checks = isRecord(value.checks) ? Object.fromEntries(Object.entries(value.checks).slice(0, 500).filter(([, flag]) => typeof flag === "boolean")) : {};
  const minutesByDate = isRecord(value.minutesByDate) ? Object.fromEntries(Object.entries(value.minutesByDate).slice(0, 400).filter(([date, minutes]) => isDateKey(date) && Number.isFinite(minutes) && minutes >= 0 && minutes <= 1440)) : {};
  const readMaterials = Array.isArray(value.readMaterials) ? [...new Set(value.readMaterials.filter((item) => typeof item === "string" && item.length <= 100))].slice(0, 200) : [];
  const reports = Array.isArray(value.reports) ? value.reports.filter((item) => isRecord(item) && typeof item.id === "string" && item.id.length <= 120 && typeof item.type === "string" && item.type.length <= 60 && typeof item.reportedAt === "string").slice(-500).map((item) => ({ id: item.id, type: item.type, reportedAt: item.reportedAt.slice(0, 40), questionId: typeof item.questionId === "string" ? item.questionId.slice(0, 120) : undefined, version: Number.isInteger(item.version) && item.version > 0 ? item.version : undefined, topicId: typeof item.topicId === "string" ? item.topicId.slice(0, 120) : undefined, errorType: REPORT_ERROR_TYPES.has(item.errorType) ? item.errorType : undefined, description: typeof item.description === "string" ? item.description.slice(0, 500) : undefined })) : [];
  const reviewItems = cleanReviewItems(value.reviewItems);
  const favoriteQuestions = cleanFavoriteQuestions(value.favoriteQuestions);
  const practiceSeen = cleanPracticeSeen(value.practiceSeen);
  const dailyGoalMinutes = Number.isInteger(value.dailyGoalMinutes) && value.dailyGoalMinutes >= 10 && value.dailyGoalMinutes <= 240 && value.dailyGoalMinutes % 5 === 0 ? value.dailyGoalMinutes : 30;
  const profile = isRecord(value.studyProfile) ? value.studyProfile : empty.studyProfile;
  const targetScore = Number.isInteger(profile.targetScore) && profile.targetScore > 0 && profile.targetScore <= 140 ? profile.targetScore : null;
  const pair = profile.profileSubjectIds;
  const profileSubjectIds = Array.isArray(pair) && pair.length === 2 && pair.every(isSafeId) && pair[0] !== pair[1] ? [...pair] : [];
  const studyProfile = { targetScore, profileSubjectIds };
  if (Object.hasOwn(profile, "examDate")) studyProfile.examDate = isDateKey(profile.examDate) ? profile.examDate : null;
  if (isValidWeeklyMinutes(profile.weeklyMinutes)) studyProfile.weeklyMinutes = [...profile.weeklyMinutes];
  const activeTest = sanitizeTest(value.activeTest, false);
  const latestResult = sanitizeTest(value.latestResult, true);
  return { schemaVersion: 3, attempts, checks, tasks, minutesByDate, readMaterials, reports, reviewItems, favoriteQuestions, practiceSeen, dailyGoalMinutes, studyProfile, activeTest, latestResult };
}

function cleanPracticeSeen(value) {
  if (!isRecord(value)) return {};
  const result = {};
  for (const [key, indexes] of Object.entries(value).slice(0, MAX_PRACTICE_SEEN_POOLS)) {
    const parts = key.split(":");
    if (parts.length !== 2 || !isSafeId(parts[0]) || !/^(?:[1-9]|1[0-9]|20)$/.test(parts[1]) || !Array.isArray(indexes)) continue;
    const variant = Number(parts[1]);
    if (variant < 1 || variant > MAX_PRACTICE_VARIANT) continue;
    const clean = [...new Set(indexes.filter((index) => Number.isInteger(index) && index >= 0 && index < PRACTICE_POOL_SIZE))].sort((a, b) => a - b);
    if (clean.length) result[key] = clean.slice(0, PRACTICE_POOL_SIZE);
  }
  return result;
}

function cleanReviewItems(value) {
  if (!Array.isArray(value)) return [];
  const items = [];
  for (const item of value.slice(-MAX_REVIEW_ITEMS)) {
    if (!isRecord(item) || !isSafeId(item.id) || !isDateKey(item.dueAt) || !isDateKey(item.lastReviewedAt)
      || !Number.isInteger(item.repetitions) || item.repetitions < 0 || item.repetitions > 10
      || !Number.isInteger(item.intervalDays) || item.intervalDays < 1 || item.intervalDays > 365
      || !["correct", "incorrect"].includes(item.lastOutcome)) continue;
    const safeTest = sanitizeTest({
      mode: "review", title: "Қайталау", startedAt: 0, endsAt: 0, questions: [item.question], answers: {},
    }, false);
    const question = safeTest?.questions[0];
    if (!question || question.id !== item.id) continue;
    items.push({
      id: item.id,
      question,
      dueAt: item.dueAt,
      lastReviewedAt: item.lastReviewedAt,
      repetitions: item.repetitions,
      intervalDays: item.intervalDays,
      lastOutcome: item.lastOutcome,
    });
  }
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

function cleanFavoriteQuestions(value) {
  if (!Array.isArray(value)) return [];
  const items = [];
  for (const item of value.slice(0, MAX_FAVORITE_QUESTIONS)) {
    if (!isRecord(item) || !isRecord(item.question)) continue;
    const safeTest = sanitizeTest({
      mode: "review", title: "Таңдаулы", startedAt: 0, endsAt: 0, questions: [item.question], answers: {},
    }, false);
    const question = safeTest?.questions[0];
    if (!question || question.id !== item.question.id) continue;
    items.push({ id: question.id, question, addedAt: isDateKey(item.addedAt) ? item.addedAt : "2026-01-01" });
  }
  return [...new Map(items.map((item) => [item.id, item])).values()].slice(0, MAX_FAVORITE_QUESTIONS);
}

function isRecord(value) { return Boolean(value) && typeof value === "object" && !Array.isArray(value); }
export function isDateKey(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
function isSafeId(value) { return typeof value === "string" && value.length <= 120 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value); }
function isValidAttempt(item) { return isRecord(item) && isSafeId(item.id) && typeof item.title === "string" && item.title.length <= 200 && isDateKey(item.date) && Number.isInteger(item.correct) && item.correct >= 0 && Number.isInteger(item.total) && item.total > 0 && item.total <= 120 && Number.isFinite(item.percent) && item.percent >= 0 && item.percent <= 100; }
function isValidTask(item) { return isRecord(item) && isSafeId(item.id) && isDateKey(item.date) && typeof item.subject === "string" && item.subject.length <= 160 && Number.isInteger(item.minutes) && item.minutes > 0 && item.minutes <= 360 && typeof item.done === "boolean"; }
function cleanStats(items) { return Array.isArray(items) ? items.filter((item) => isRecord(item) && typeof item.subject === "string" && item.subject.length <= 160 && Number.isFinite(item.points) && Number.isFinite(item.maxPoints) && item.maxPoints > 0).slice(0, 120).map((item) => ({ subject: item.subject, subjectId: typeof item.subjectId === "string" ? item.subjectId.slice(0, 120) : "", topic: typeof item.topic === "string" ? item.topic.slice(0, 200) : "", topicId: typeof item.topicId === "string" ? item.topicId.slice(0, 120) : "", points: item.points, maxPoints: item.maxPoints, correct: Number(item.correct) || 0, partial: Number(item.partial) || 0, incorrect: Number(item.incorrect) || 0, unanswered: Number(item.unanswered) || 0, total: Number(item.total) || 0 })) : []; }
function sanitizeTest(test, requireFinished) {
  if (!isRecord(test) || !Array.isArray(test.questions) || !test.questions.length || test.questions.length > 120) return null;
  if (typeof test.title !== "string" || test.title.length > 200 || !Number.isFinite(test.startedAt) || !Number.isFinite(test.endsAt) || Math.abs(test.startedAt) > 8.64e15 || Math.abs(test.endsAt) > 8.64e15 || !TEST_MODES.has(test.mode) || (requireFinished && test.finished !== true)) return null;
  const allowedTypes = new Set(["single-choice", "context-single-choice", "multiple-select", "matching"]);
  const questions = [];
  for (const input of test.questions) {
    if (!isRecord(input) || !isSafeId(input.id) || typeof input.prompt !== "string" || input.prompt.length > 5000 || !allowedTypes.has(input.questionType) || !isSafeId(input.subjectId) || typeof input.subject !== "string" || input.subject.length > 160) return null;
    const question = { id: input.id, subjectId: input.subjectId, subject: input.subject, topicId: typeof input.topicId === "string" ? input.topicId.slice(0, 120) : "untagged", topicTitle: typeof input.topicTitle === "string" ? input.topicTitle.slice(0, 200) : "Тақырып", difficulty: ["easy", "medium", "hard"].includes(input.difficulty) ? input.difficulty : "medium", questionType: input.questionType, prompt: input.prompt, maxPoints: Number.isInteger(input.maxPoints) && input.maxPoints >= 1 && input.maxPoints <= 10 ? input.maxPoints : 1 };
    if (Number.isSafeInteger(input.version) && input.version > 0) question.version = input.version;
    if (Number.isInteger(input.practiceVariant) && input.practiceVariant >= 1 && input.practiceVariant <= MAX_PRACTICE_VARIANT) question.practiceVariant = input.practiceVariant;
    if (Number.isInteger(input.practiceSlot) && input.practiceSlot >= 0 && input.practiceSlot < PRACTICE_POOL_SIZE) question.practiceSlot = input.practiceSlot;
    if (typeof input.context === "string") question.context = input.context.slice(0, 12000);
    if (isSafeId(input.contextId)) question.contextId = input.contextId;
    if (["draft", "auto-validated", "source-verified", "reviewed", "approved", "rejected"].includes(input.reviewStatus)) question.reviewStatus = input.reviewStatus;
    if (typeof input.explanation === "string") question.explanation = input.explanation.slice(0, 5000);
    if (input.media && typeof input.media.src === "string" && /^\.\/media\/[a-zA-Z0-9_./-]+\.(svg|png|webp|avif)$/.test(input.media.src) && typeof input.media.alt === "string") question.media = { src: input.media.src, alt: input.media.alt.slice(0, 500) };
    if (["single-choice", "context-single-choice", "multiple-select"].includes(input.questionType)) {
      if (!Array.isArray(input.answers) || input.answers.length < 2 || input.answers.length > 12 || input.answers.some((answer) => typeof answer !== "string" || answer.length > 1000)) return null;
      question.answers = input.answers;
    }
    if (["single-choice", "context-single-choice"].includes(input.questionType)) {
      if (!Number.isInteger(input.correctIndex) || input.correctIndex < 0 || input.correctIndex >= question.answers.length) return null;
      question.correctIndex = input.correctIndex;
    }
    if (input.questionType === "multiple-select") {
      if (!Array.isArray(input.correctIndices) || !input.correctIndices.length || input.correctIndices.some((index) => !Number.isInteger(index) || index < 0 || index >= question.answers.length)) return null;
      question.correctIndices = input.correctIndices;
    }
    if (input.questionType === "matching") {
      if (!Array.isArray(input.pairs) || input.pairs.length < 1 || input.pairs.length > 12 || input.pairs.some((pair) => !isRecord(pair) || !isSafeId(pair.leftId) || !isSafeId(pair.rightId) || typeof pair.left !== "string" || typeof pair.right !== "string")) return null;
      question.pairs = input.pairs.map((pair) => ({ leftId: pair.leftId, rightId: pair.rightId, left: pair.left.slice(0, 1000), right: pair.right.slice(0, 1000) }));
      const options = Array.isArray(input.matchOptions) ? input.matchOptions.filter((item) => isRecord(item) && isSafeId(item.id) && typeof item.text === "string").slice(0, 12).map((item) => ({ id: item.id, text: item.text.slice(0, 1000) })) : [];
      const optionById = new Map(options.map(({ id, text }) => [id, text]));
      if (optionById.size === options.length && question.pairs.every((pair) => optionById.get(pair.rightId) === pair.right)) question.matchOptions = options;
      else question.matchOptions = getMatchingOptions(question);
    }
    questions.push(question);
  }
  const answers = {};
  if (isRecord(test.answers)) {
    for (const [key, response] of Object.entries(test.answers).slice(0, questions.length)) {
      const index = Number(key);
      if (!Number.isInteger(index) || index < 0 || index >= questions.length) continue;
      const question = questions[index];
      if (["single-choice", "context-single-choice"].includes(question.questionType) && Number.isInteger(response) && response >= 0 && response < question.answers.length) answers[index] = response;
      else if (question.questionType === "multiple-select" && Array.isArray(response) && response.every((choice) => Number.isInteger(choice) && choice >= 0 && choice < question.answers.length)) answers[index] = [...new Set(response)];
      else if (question.questionType === "matching" && isRecord(response)) {
        const pairIds = new Set(question.pairs.map((pair) => pair.leftId));
        const optionIds = new Set(question.matchOptions.map((option) => option.id));
        answers[index] = Object.fromEntries(Object.entries(response).filter(([left, right]) => pairIds.has(left) && optionIds.has(right)));
      }
    }
  }
  const finished = test.finished === true;
  const scoring = finished ? scoreTest(questions, answers) : null;
  if (requireFinished && !scoring) return null;
  const safe = { mode: test.mode, title: test.title, subjectIds: [...new Set(questions.map((question) => question.subjectId))], subjects: [...new Set(questions.map((question) => question.subject))], profileSubjectIds: Array.isArray(test.profileSubjectIds) ? test.profileSubjectIds.filter((id) => typeof id === "string").slice(0, 2) : [], questions, answers, lastBySubject: isRecord(test.lastBySubject) ? Object.fromEntries(Object.entries(test.lastBySubject).filter(([id, index]) => questions.some((question) => question.subjectId === id) && Number.isInteger(index) && index >= 0 && index < questions.length)) : {}, index: Number.isInteger(test.index) && test.index >= 0 && test.index < questions.length ? test.index : 0, startedAt: test.startedAt, endsAt: test.endsAt, finished };
  if (test.mode === "subject-practice" && Number.isInteger(test.practiceVariant) && test.practiceVariant >= 1 && test.practiceVariant <= MAX_PRACTICE_VARIANT) {
    safe.practiceVariant = test.practiceVariant;
  }
  if (finished) Object.assign(safe, { scoring, correct: scoring.correct, partial: scoring.partial, points: scoring.points, maxPoints: scoring.maxPoints, percent: scoring.percent, total: questions.length, date: isDateKey(test.date) ? test.date : new Date(test.startedAt).toISOString().slice(0, 10), elapsedMinutes: Number.isInteger(test.elapsedMinutes) && test.elapsedMinutes >= 0 && test.elapsedMinutes < 100000 ? test.elapsedMinutes : 0, bySubject: scoring.bySubject, byTopic: scoring.byTopic });
  return safe;
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed"));
  });
}

function validRevision(value) { return Number.isSafeInteger(value) && value > 0; }

function nextSaveRevision() {
  let mirrorRevision = 0;
  try {
    const mirror = JSON.parse(localStorage.getItem(LEGACY_KEY) || "null");
    if (validRevision(mirror?._savedAt)) mirrorRevision = mirror._savedAt;
  } catch { /* The IndexedDB write remains available if the mirror cannot be read. */ }
  lastSaveRevision = Math.max(Date.now(), lastSaveRevision + 1, mirrorRevision + 1);
  return lastSaveRevision;
}

function readMirror() {
  try {
    const text = localStorage.getItem(LEGACY_KEY);
    if (!text) return null;
    const value = JSON.parse(text);
    return {
      progress: cleanProgress(value),
      revision: validRevision(value?._savedAt) ? value._savedAt : 0,
    };
  } catch { return null; }
}

function writeMirror(value, revision = 0) {
  const record = cleanProgress(value);
  if (validRevision(revision)) record._savedAt = revision;
  localStorage.setItem(LEGACY_KEY, JSON.stringify(record));
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error("IndexedDB unavailable"));
    const request = indexedDB.open(DATABASE, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB open failed"));
  });
}

async function idbRead() {
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORE_NAME, "readonly");
    const record = await requestResult(tx.objectStore(STORE_NAME).get(STATE_KEY));
    return record?.value ? {
      progress: cleanProgress(record.value),
      revision: validRevision(record.revision) ? record.revision : 0,
    } : null;
  } finally { db.close(); }
}

async function idbWrite(value, revision) {
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const committed = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("IndexedDB transaction failed"));
      tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
    });
    const request = tx.objectStore(STORE_NAME).put({ id: STATE_KEY, value: cleanProgress(value), revision });
    await Promise.all([requestResult(request), committed]);
    return true;
  } finally { db.close(); }
}

export async function loadSavedProgress() {
  try {
    const saved = await idbRead();
    const mirror = readMirror();
    if (saved) {
      if (mirror?.revision && mirror.revision > saved.revision) {
        try { await idbWrite(mirror.progress, mirror.revision); } catch { /* The newer local mirror remains the recovery copy. */ }
        return mirror.progress;
      }
      const mirrorGoal = mirror?.revision === 0 ? mirror.progress.dailyGoalMinutes : null;
      const hasNewLegacyGoal = mirrorGoal !== null && mirrorGoal !== saved.progress.dailyGoalMinutes;
      const merged = hasNewLegacyGoal ? { ...saved.progress, dailyGoalMinutes: mirrorGoal } : saved.progress;
      if (hasNewLegacyGoal) {
        const revision = nextSaveRevision();
        try { writeMirror(merged, revision); } catch { /* The IndexedDB record remains available if the mirror is unavailable. */ }
        try { await idbWrite(merged, revision); } catch { /* The newer local mirror remains the recovery copy. */ }
      } else {
        try { writeMirror(merged, saved.revision); } catch { /* Synchronous mirror is optional. */ }
      }
      return merged;
    }
    if (mirror) {
      const revision = mirror.revision || nextSaveRevision();
      try { await idbWrite(mirror.progress, revision); } catch { /* The local mirror remains readable if migration fails. */ }
      try { writeMirror(mirror.progress, revision); } catch { /* Synchronous mirror is optional. */ }
      return mirror.progress;
    }
    return emptyProgress();
  } catch {
    return readMirror()?.progress || emptyProgress();
  }
}

export async function saveSavedProgress(value) {
  const safe = cleanProgress(value);
  const revision = nextSaveRevision();
  try { writeMirror(safe, revision); } catch { /* Synchronous mirror is optional. */ }
  try { return await idbWrite(safe, revision); }
  catch {
    try { writeMirror(safe, revision); return true; }
    catch { return false; }
  }
}

export async function exportSavedProgress() {
  return { format: "daiyn-ubt-progress", schemaVersion: 3, exportedAt: new Date().toISOString(), data: cleanProgress(await loadSavedProgress()) };
}

export async function importSavedProgress(input) {
  let parsed = input;
  if (typeof input === "string") {
    if (new Blob([input]).size > MAX_IMPORT_BYTES) throw new RangeError("Файл 5 МБ-тан үлкен.");
    parsed = JSON.parse(input);
  }
  if (!isRecord(parsed) || parsed.format !== "daiyn-ubt-progress" || ![1, 2, 3].includes(parsed.schemaVersion) || !isRecord(parsed.data)) throw new TypeError("Бұл файл MEJE деректерінің танылатын көшірмесі емес.");
  const incoming = cleanProgress(parsed.data);
  const existing = await loadSavedProgress();
  const hasImportedDailyGoal = Number.isInteger(parsed.data.dailyGoalMinutes)
    && parsed.data.dailyGoalMinutes >= 10 && parsed.data.dailyGoalMinutes <= 240
    && parsed.data.dailyGoalMinutes % 5 === 0;
  const mergeById = (left, right) => [...new Map([...left, ...right].filter((item) => typeof item.id === "string").map((item) => [item.id, item])).values()];
  const merged = cleanProgress({
    ...existing,
    attempts: mergeById(existing.attempts, incoming.attempts),
    tasks: [...new Map([...existing.tasks, ...incoming.tasks].filter((item) => typeof item.id === "string").map((item) => [item.id, item])).values()].slice(0, MAX_TASKS),
    checks: { ...existing.checks, ...incoming.checks },
    minutesByDate: Object.fromEntries([...new Set([...Object.keys(existing.minutesByDate), ...Object.keys(incoming.minutesByDate)])].map((date) => [date, Math.max(existing.minutesByDate[date] || 0, incoming.minutesByDate[date] || 0)])),
    readMaterials: [...new Set([...existing.readMaterials, ...incoming.readMaterials])],
    reports: [...existing.reports, ...incoming.reports].slice(-500),
    reviewItems: [...new Map([...existing.reviewItems, ...incoming.reviewItems].map((item) => [item.id, item])).values()].slice(-MAX_REVIEW_ITEMS),
    favoriteQuestions: [...new Map([...incoming.favoriteQuestions, ...existing.favoriteQuestions].map((item) => [item.id, item])).values()].slice(0, MAX_FAVORITE_QUESTIONS),
    practiceSeen: Object.fromEntries([...new Set([...Object.keys(existing.practiceSeen), ...Object.keys(incoming.practiceSeen)])].map((key) => [key, [...new Set([...(existing.practiceSeen[key] || []), ...(incoming.practiceSeen[key] || [])])].sort((a, b) => a - b)])),
    dailyGoalMinutes: hasImportedDailyGoal ? incoming.dailyGoalMinutes : existing.dailyGoalMinutes,
    studyProfile: isRecord(parsed.data.studyProfile) ? { ...existing.studyProfile, ...incoming.studyProfile } : existing.studyProfile,
    activeTest: incoming.activeTest || existing.activeTest,
    latestResult: incoming.latestResult || existing.latestResult,
  });
  if (!await saveSavedProgress(merged)) throw new Error("Құрылғыға сақтау мүмкін болмады.");
  return merged;
}

export async function clearSavedProgress() {
  let fallbackCleared = false;
  try { localStorage.removeItem(LEGACY_KEY); fallbackCleared = true; } catch { /* storage may be disabled */ }
  try {
    const db = await openDatabase();
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(STATE_KEY);
      await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
    } finally { db.close(); }
    return true;
  } catch { return fallbackCleared; }
}
