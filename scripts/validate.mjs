import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MAX_PRACTICE_VARIANT, PRACTICE_POOL_SIZE, PRACTICE_POOL_COMPOSITION, difficultyQuotas, validateQuestion, findDuplicatePrompts, findAnswerPositionImbalances } from "../site/core.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = async (name) => JSON.parse(await readFile(path.join(root, name), "utf8"));
const manifest = await readJson("site/data/manifest.json");
const blueprint = await readJson("site/data/exam-config.json");
const specificationIndex = await readJson("site/data/subject-specifications.json");
const errors = [];
const warnings = [];
const all = [];
const questionIds = new Set();
const manifestIds = new Set(manifest.subjects.map((subject) => subject.id));
const specificationIds = new Set(specificationIndex.subjects.map((subject) => subject.id));
const specificationById = new Map(specificationIndex.subjects.map((subject) => [subject.id, subject]));
let total = 0;
let approved = 0;
let practiceEligibleTotal = 0;
let readyVariants = 0;
let completePools = 0;

function countBy(items, key) {
  return Object.fromEntries(items.map((name) => [name, 0]));
}
function breakdown(questions) {
  const approvedQuestions = questions.filter((question) => question.reviewStatus === "approved");
  const result = {
    difficulty: countBy(["easy", "medium", "hard"]),
    questionTypes: countBy(["single-choice", "context-single-choice", "multiple-select", "matching"]),
    contextGroups: countBy(["single-choice", "context-single-choice", "multiple-select", "matching"]),
  };
  const groups = new Map();
  for (const question of approvedQuestions) {
    if (Object.hasOwn(result.difficulty, question.difficulty)) result.difficulty[question.difficulty] += 1;
    if (Object.hasOwn(result.questionTypes, question.questionType)) result.questionTypes[question.questionType] += 1;
    if (question.contextId) {
      const key = `${question.questionType}:${question.contextId}`;
      groups.set(key, [...(groups.get(key) || []), question]);
    }
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    if (group.length > 5 || !group.every((question) => question.context === group[0].context)) {
      errors.push(`${group[0].subjectId}/${group[0].contextId}: мақұлданған мәнмәтін тобы 2–5 сұрақтан тұрып, ортақ мәтіні бірдей болуы керек`);
      continue;
    }
    const typeGroups = result.contextGroups[group[0].questionType] ||= {};
    typeGroups[group.length] = (typeGroups[group.length] || 0) + 1;
  }
  return result;
}

if (specificationIndex.checkedOn !== blueprint.checkedOn) errors.push("Specification source dates do not match the exam blueprint check date.");
if (!/^\d{4}-\d{2}-\d{2}$/.test(blueprint.formatPageCheckedOn || "")
  || blueprint.formatPageCheckedOn < blueprint.checkedOn) {
  errors.push("Official exam format page needs a current, dated verification separate from the subject specification set.");
}
try {
  const noticeSource = new URL(blueprint.applicantNoticeSource);
  if (noticeSource.protocol !== "https:" || noticeSource.hostname !== "testcenter.kz") {
    errors.push("The current applicant format notice must link to the official HTTPS NTC site.");
  }
} catch { errors.push("The current applicant format notice needs an official source URL."); }
if (manifest.subjects.length !== 16) errors.push(`Expected 16 subject banks; found ${manifest.subjects.length}.`);
if (specificationIds.size !== manifestIds.size || [...manifestIds].some((id) => !specificationIds.has(id))) errors.push("Official specification index must contain exactly one entry for each manifest subject.");
for (const specification of specificationIndex.subjects) {
  if (!manifestIds.has(specification.id)) errors.push(`Unknown specification subject: ${specification.id}`);
  if (!Array.isArray(specification.officialSections) || !specification.officialSections.length || specification.officialSections.some((section) => typeof section !== "string" || !section.trim())) errors.push(`${specification.id}: official section headings must be present`);
  if (specification.topicCoverageStatus !== "section-headings-extracted-from-official-2026-pdf") errors.push(`${specification.id}: official section extraction status must be explicit`);
  if (specification.starterQuestionMappingStatus !== "not-reviewed") errors.push(`${specification.id}: starter question mapping review status must be explicit`);
  try {
    const url = new URL(specification.specificationUrl);
    if (url.protocol !== "https:" || !/testcenter\.kz$/.test(url.hostname)) errors.push(`${specification.id}: specification must link to an official HTTPS NTC host`);
  } catch { errors.push(`${specification.id}: invalid official specification URL`); }
}

for (const subject of manifest.subjects) {
  const bank = await readJson(`site/data/${subject.file.replace(/^\.\//, "")}`);
  if (bank.subjectId !== subject.id) errors.push(`${subject.id}: subjectId mismatch`);
  const topicIds = new Set(subject.topics.map((topic) => topic.id));
  for (const topic of bank.topics) {
    const expected = subject.topics.find((item) => item.id === topic.id)?.questionCount;
    if (expected !== topic.questions.length) errors.push(`${subject.id}/${topic.id}: manifest topic count ${expected} vs ${topic.questions.length}`);
  }
  const questions = bank.topics.flatMap((topic) => topic.questions);
  if (questions.length !== subject.questionCount) errors.push(`${subject.id}: manifest count ${subject.questionCount} vs ${questions.length}`);
  const approvedCount = questions.filter((question) => question.reviewStatus === "approved").length;
  if (approvedCount !== subject.approvedQuestionCount) errors.push(`${subject.id}: approved count ${subject.approvedQuestionCount} vs ${approvedCount}`);
  const availableCount = questions.filter((question) => question.reviewStatus !== "rejected").length;
  if (subject.availableQuestionCount !== undefined && availableCount !== subject.availableQuestionCount) errors.push(`${subject.id}: available count ${subject.availableQuestionCount} vs ${availableCount}`);
  const actualBreakdown = breakdown(questions);
  for (const key of ["difficulty", "questionTypes"]) {
    for (const [name, value] of Object.entries(actualBreakdown[key])) {
      if ((subject.approvedBreakdown?.[key]?.[name] || 0) !== value) errors.push(`${subject.id}: approvedBreakdown.${key}.${name} is stale (expected ${value})`);
    }
  }
  for (const type of Object.keys(actualBreakdown.contextGroups)) {
    const actual = actualBreakdown.contextGroups[type] || {};
    const declared = subject.approvedBreakdown?.contextGroups?.[type] || {};
    if (JSON.stringify(Object.entries(actual).sort()) !== JSON.stringify(Object.entries(declared).filter(([, n]) => n).sort())) errors.push(`${subject.id}: approvedBreakdown.contextGroups.${type} is stale`);
  }
  total += questions.length;
  approved += approvedCount;
  all.push(...questions);
  const officialSections = new Set(specificationById.get(subject.id)?.officialSections || []);
  for (const question of questions) {
    errors.push(...validateQuestion(question, subject.id, topicIds));
    if (questionIds.has(question.id)) errors.push(`Duplicate question ID: ${question.id}`);
    questionIds.add(question.id);
    if (["auto-validated", "source-verified", "reviewed", "approved"].includes(question.reviewStatus) && !officialSections.has(question.officialSection)) errors.push(`${question.id}: officialSection осы пәннің 2026 спецификациясындағы бөліммен дәл сәйкес болуы керек`);
  }
  const localCandidates = questions.filter((question) => ["source-verified", "approved"].includes(question.reviewStatus) && Number.isInteger(question.practiceVariant));
  const templates = new Map();
  for (const question of localCandidates) {
    // Match near-identical wording even when punctuation, numbers or word order change.
    const tokens = question.prompt.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
    if (tokens.length < 6) continue;
    const key = tokens.map((token) => /^\p{N}+$/u.test(token) ? "#" : token).sort().join(" ");
    const previous = templates.get(key);
    if (previous) warnings.push(`${subject.id}: мәтіні ұқсас тапсырмаларды салыстыр: ${previous} және ${question.id}.`);
    else templates.set(key, question.id);
  }
  practiceEligibleTotal += localCandidates.length;
  for (let variant = 1; variant <= MAX_PRACTICE_VARIANT; variant += 1) {
    const group = localCandidates.filter((question) => question.practiceVariant === variant);
    if (!group.length) continue;
    const slotQuestions = questions.filter((question) => question.practiceVariant === variant && Number.isInteger(question.practiceSlot));
    const slots = slotQuestions.map((question) => question.practiceSlot);
    if (new Set(slots).size !== slots.length) errors.push(`${subject.id}: ${variant}-нұсқада practiceSlot қайталанады`);
    if (group.some((question) => !Number.isInteger(question.practiceSlot))) errors.push(`${subject.id}: ${variant}-нұсқадағы әр сұраққа practiceSlot берілуі керек`);
    const levels = Object.fromEntries(["easy", "medium", "hard"].map((level) => [level, group.filter((question) => question.difficulty === level).length]));
    if (group.length > PRACTICE_POOL_SIZE) errors.push(`${subject.id}: ${variant}-нұсқада ${PRACTICE_POOL_SIZE}-ден артық сұрақ бар`);
    if (group.length < 20) errors.push(`${subject.id}: ${variant}-нұсқада кемінде 20 бірегей сұрақ болуы керек`);
    if (new Set(group.map((question) => question.id)).size !== group.length || findDuplicatePrompts(group).length) errors.push(`${subject.id}: ${variant}-нұсқада сұрақтар қайталанбауы керек`);
    const minimum = difficultyQuotas(20);
    if (group.length === 20 && Object.entries(minimum).some(([level, amount]) => levels[level] !== amount)) errors.push(`${subject.id}: ${variant}-нұсқаның 20 сұрақтық A/B/C үлесі 10/6/4 болуы керек`);
    if (Object.entries(minimum).some(([level, amount]) => levels[level] < amount)) errors.push(`${subject.id}: ${variant}-нұсқада кемінде 10/6/4 жеңіл/орташа/күрделі сұрақ болуы керек`);
    if (group.length === PRACTICE_POOL_SIZE && Object.entries(PRACTICE_POOL_COMPOSITION).some(([level, amount]) => levels[level] !== amount)) errors.push(`${subject.id}: ${variant}-толық пулының A/B/C үлесі 125/75/50 болуы керек`);
    if (group.length >= 20 && new Set(group.map((question) => question.id)).size === group.length && !findDuplicatePrompts(group).length
      && Object.entries(minimum).every(([level, amount]) => levels[level] >= amount)) readyVariants += 1;
    if (group.length === PRACTICE_POOL_SIZE && Object.entries(PRACTICE_POOL_COMPOSITION).every(([level, amount]) => levels[level] === amount)) completePools += 1;
  }
}

if (JSON.stringify(manifest.combos) !== JSON.stringify(blueprint.profileCombos)) errors.push("Manifest profile combos differ from exam configuration.");
if (JSON.stringify(manifest.mandatorySubjectIds) !== JSON.stringify(blueprint.mandatorySubjectIds)) errors.push("Manifest mandatory subjects differ from exam configuration.");
if (blueprint.totalQuestions !== 120 || blueprint.maxPoints !== 140 || blueprint.durationSeconds !== 14400) errors.push("Official exam blueprint totals must remain 120 questions, 140 points and 240 minutes.");
if (blueprint.partialScoringStatus !== "verified-against-current-rule-18") errors.push("Current profile scoring reference has not been verified.");
if (!blueprint.formatSource || !blueprint.scoringRuleSource || !/^\d{4}-\d{2}-\d{2}$/.test(blueprint.checkedOn || "")) errors.push("Exam blueprint needs dated primary sources.");
if (!/^\d{4}-\d{2}-\d{2}$/.test(blueprint.scoringRuleCheckedOn || "")) errors.push("Rule 18 scoring reference needs a separate verification date.");
const mandatoryQuestionCount = blueprint.mandatory.reduce((sum, subject) => sum + subject.questions, 0);
const mandatoryPoints = blueprint.mandatory.reduce((sum, subject) => sum + subject.maxPoints, 0);
if (mandatoryQuestionCount !== 40 || mandatoryPoints !== 40) errors.push("Mandatory subject allocations must total 40 questions and 40 points.");
if (blueprint.mandatory.length !== 3 || blueprint.mandatory.some((item) => !blueprint.mandatorySubjectIds.includes(item.subjectId))) errors.push("Mandatory subject list does not match its subject blueprints.");
for (const item of [...blueprint.mandatory, { subjectId: "profile-subject", ...blueprint.profileSubject }]) {
  const plan = item.subjectId === "profile-subject" ? blueprint.profileSubject : blueprint.subjectBlueprints?.[item.subjectId];
  if (!plan) { errors.push(`${item.subjectId}: subject blueprint missing`); continue; }
  if (Object.values(plan.difficulty || {}).reduce((sum, n) => sum + n, 0) !== plan.questionCount) errors.push(`${item.subjectId}: difficulty quotas do not sum to question count`);
  else if (JSON.stringify(plan.difficulty) !== JSON.stringify(difficultyQuotas(plan.questionCount))) errors.push(`${item.subjectId}: difficulty quotas are not 50/30/20`);
  if (Object.values(plan.questionTypes || {}).reduce((sum, n) => sum + n, 0) !== plan.questionCount) errors.push(`${item.subjectId}: question-type quotas do not sum to question count`);
  for (const group of plan.contextGroups || []) if (!Number.isInteger(group.size) || group.size < 2 || !Number.isInteger(group.sets) || group.sets < 1 || (plan.questionTypes[group.questionType] || 0) < group.size * group.sets) errors.push(`${item.subjectId}: invalid context-group quota`);
}
if (blueprint.profileSubject.questionCount !== 40 || blueprint.profileSubject.maxPoints !== 50 || JSON.stringify(blueprint.profileSubject.questionTypes) !== JSON.stringify({ "single-choice": 25, "context-single-choice": 5, matching: 5, "multiple-select": 5 })) errors.push("Profile-subject task mix or scoring differs from verified NTC structure.");
for (const pair of blueprint.profileCombos) {
  if (!Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1] || pair.some((id) => !manifestIds.has(id))) errors.push(`Invalid profile combo: ${pair?.join("+")}`);
}

const duplicates = findDuplicatePrompts(all);
if (duplicates.length) errors.push(`${duplicates.length} duplicate question prompt(s) detected: ${duplicates.map((item) => item.duplicateId).join(", ")}`);
const eligibleForKeyBalance = all.filter((question) => ["auto-validated", "source-verified", "reviewed", "approved"].includes(question.reviewStatus) && ["single-choice", "context-single-choice"].includes(question.questionType) && Array.isArray(question.answers));
const positionGroups = new Map();
for (const question of eligibleForKeyBalance) {
  const key = `${question.subjectId}:${question.questionType}:${question.answers.length}`;
  positionGroups.set(key, (positionGroups.get(key) || 0) + 1);
}
const checkedPositionGroups = [...positionGroups.values()].filter((size) => size >= 20).length;
for (const imbalance of findAnswerPositionImbalances(all)) warnings.push(`${imbalance.subjectId}/${imbalance.questionType}: ${imbalance.total} тексерілген тапсырмада дұрыс жауап орындарының таралуын қайта қара (${imbalance.counts.join("/")}; бір орынның үлесі ${(imbalance.maxShare * 100).toFixed(0)}%).`);
if (!checkedPositionGroups) warnings.push("Дұрыс жауап позициялары әзірге бағаланбады: әр пән/тапсырма түрі үшін кемінде 20 автоматты тексерілген не адам қараған тапсырма қажет.");
if (approved === 0) warnings.push("0 questions are expert-approved; official-format approved-pool modes remain unavailable.");
if (approved < blueprint.totalQuestions) warnings.push(`Approved pool is ${approved}/${blueprint.totalQuestions}; the public full-length exam remains unavailable.`);
if (practiceEligibleTotal < 80_000 || readyVariants < manifest.subjects.length * MAX_PRACTICE_VARIANT) warnings.push(`Practice pools: ${practiceEligibleTotal}/80000 unique eligible questions; ${readyVariants}/${manifest.subjects.length * MAX_PRACTICE_VARIANT} variants ready; ${completePools}/${manifest.subjects.length * MAX_PRACTICE_VARIANT} pools complete at 250.`);
if (errors.length) {
  console.error(`Validation failed with ${errors.length} issue(s):\n- ${errors.join("\n- ")}`);
  process.exitCode = 1;
} else {
  console.log(`Question data valid: ${manifest.subjects.length} subjects, ${total} questions, ${approved} approved.`);
  console.log(`Official blueprint metadata valid: ${blueprint.totalQuestions} questions, ${blueprint.maxPoints} points, ${blueprint.durationSeconds / 60} minutes.`);
  for (const warning of warnings) console.warn(`CONTENT STATUS: ${warning}`);
}
