import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { comparableFullExamAttempts, progressSeries, attemptComparisonKey, buildAdaptivePlan, preparePersonalQuestions, prepareQuickPracticeQuestions, diagnosticLevel, aggregateTopicPerformance, difficultyQuotas, findDuplicatePrompts, findAnswerPositionImbalances, fullExamSubjectReadiness, getPracticeVariantCounts, getWeakTopics, gradeQuestion, isPrivateExamPreview, isValidPracticeSelection, prepareFullExamQuestions, preparePracticeQuestions, prepareSubjectQuestions, prepareTestQuestions, resolvePracticeMode, scheduleSpacedReview, scoreTest, shuffle, validateExamConfiguration, validateQuestion } from "../site/core.js";
import { emptyProgress, importSavedProgress, loadSavedProgress, normalizeProgress, saveSavedProgress } from "../site/progress-store.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const json = async (name) => JSON.parse(await readFile(path.join(root, name), "utf8"));

test("service worker updates a cached test manifest online and reuses it offline", async () => {
  const origin = "http://localhost";
  const request = new Request(`${origin}/data/manifest.json`);
  let savedManifest = { revision: "old" };
  let online = true;
  let fetchManifest;
  runInNewContext(await readFile(path.join(root, "site/sw.js"), "utf8"), {
    self: {
      location: { origin },
      addEventListener(name, handler) { if (name === "fetch") fetchManifest = handler; },
    },
    URL,
    Response,
    fetch: async (resource, options) => {
      assert.equal(resource, request);
      assert.equal(options.cache, "no-cache");
      if (!online) throw new Error("Offline");
      return Response.json({ revision: "new" });
    },
    caches: {
      async match(resource) {
        assert.equal(resource, request);
        return Response.json(savedManifest);
      },
      async open() {
        return { put: async (resource, response) => {
          assert.equal(resource, request);
          savedManifest = await response.json();
        } };
      },
    },
  });
  const getManifest = () => new Promise((respondWith) => fetchManifest({ request, respondWith }));
  assert.deepEqual(await (await getManifest()).json(), { revision: "new" });
  online = false;
  assert.deepEqual(await (await getManifest()).json(), { revision: "new" });
});

test("build mode controls public, private preview and source preview practice access", () => {
  assert.equal(resolvePracticeMode({ buildMode: "public", privatePreview: false }), "public");
  assert.equal(resolvePracticeMode({ buildMode: "public", privatePreview: false }), "public");
  assert.equal(resolvePracticeMode({ buildMode: "private-preview", privatePreview: true }), "development");
  assert.equal(resolvePracticeMode({ buildMode: "source-preview", privatePreview: false }), "development");
  assert.equal(resolvePracticeMode({ privatePreview: true }), "development");
  assert.equal(resolvePracticeMode({ privatePreview: false }), "public");
});

test("shuffle leaves its input alone", () => {
  const source = [1, 2, 3];
  const result = shuffle(source, () => 0);
  assert.deepEqual(source, [1, 2, 3]);
  assert.deepEqual([...result].sort(), source);
});

test("question selection reorders choices and preserves the correct answer", () => {
  const subjects = [{ id: "demo", name: "Demo" }];
  const bank = { subjectId: "demo", topics: [{ id: "one", title: "One", questions: [{ id: "q1", prompt: "2+2", topicId: "one", questionType: "single-choice", answers: ["3", "4"], correctIndex: 1, maxPoints: 1 }] }] };
  const [picked] = prepareTestQuestions(subjects, [bank], 1, () => 0);
  assert.equal(picked.id, "q1");
  assert.equal(picked.answers[picked.correctIndex], "4");
});

test("single answer grading reports correct, incorrect and unanswered", () => {
  const question = { questionType: "single-choice", correctIndex: 0, maxPoints: 1 };
  assert.equal(gradeQuestion(question, 0).status, "correct");
  assert.equal(gradeQuestion(question, 1).status, "incorrect");
  assert.equal(gradeQuestion(question, undefined).status, "unanswered");
});

test("NTC multi-select scoring follows each one/two/three-answer Rule 18 case", () => {
  const score = (correctIndices, response) => gradeQuestion({ questionType: "multiple-select", correctIndices, maxPoints: 2 }, response).points;
  assert.deepEqual([score([0], [0]), score([0], [0, 1]), score([0], [0, 1, 2]), score([0], [1])], [2, 1, 0, 0]);
  assert.deepEqual([score([0, 1], [0, 1]), score([0, 1], [0]), score([0, 1], [0, 1, 2]), score([0, 1], [0, 2]), score([0, 1], [2]), score([0, 1], [0, 1, 2, 3])], [2, 1, 1, 1, 0, 0]);
  assert.deepEqual([score([0, 1, 2], [0, 1, 2]), score([0, 1, 2], [0, 1]), score([0, 1, 2], [0, 1, 3]), score([0, 1, 2], [0, 1, 2, 3]), score([0, 1, 2], [0]), score([0, 1, 2], [0, 3, 4])], [2, 1, 1, 1, 0, 0]);
});

test("difficulty quotas use the 50/30/20 A/B/C mix", () => {
  assert.deepEqual(difficultyQuotas(10), { easy: 5, medium: 3, hard: 2 });
  assert.deepEqual(difficultyQuotas(20), { easy: 10, medium: 6, hard: 4 });
  assert.deepEqual(difficultyQuotas(40), { easy: 20, medium: 12, hard: 8 });
});

function syntheticApprovedBank(subject, plan) {
  const questions = [];
  const difficultyPool = Object.entries(plan.difficulty).flatMap(([level, count]) => Array(count).fill(level));
  const types = { ...plan.questionTypes };
  let sequence = 0;
  const addQuestion = (questionType, contextId) => {
    const id = `${subject.id}-approved-${String(++sequence).padStart(3, "0")}`;
    const question = {
      id, subjectId: subject.id, topicId: "topic-one", difficulty: difficultyPool.shift(), language: "kk",
      subtopic: "Үлгі ішкі тақырып", learningObjective: "Нақты білім мен дағдыны тексеру", officialSection: "Ресми бөлімнің синтетикалық тест атауы",
      prompt: `${subject.id} ${sequence}: Сұрақтың мәтіні қандай?`, answers: ["Бірінші", "Екінші", "Үшінші", "Төртінші"], correctIndex: 0,
      questionType, maxPoints: plan.pointValues?.[questionType] || (questionType === "multiple-select" || questionType === "matching" ? 2 : 1),
      explanation: "Жауап ресми дерекпен тексеріледі.", author: "Оқу материалы редакторы", source: { type: "original", reference: "Тәуелсіз тестке арналған синтетикалық fixture" },
      reviewStatus: "approved", reviewerId: "reviewer-one", reviewNote: "Құрылымдық тест мысалы; пәндік мақұлдау емес.", reviewedAt: "2026-12-06", version: 1, updatedAt: "2026-12-06", license: "CC-BY-4.0",
    };
    if (contextId) { question.contextId = contextId; question.context = `Тестке арналған ${contextId} оқу мәтіні.`; }
    if (questionType === "multiple-select") { question.answers.push("Бесінші", "Алтыншы"); question.correctIndices = [0, 1]; question.scoringRule = "ntc-rule-18-2024"; delete question.correctIndex; }
    if (questionType === "matching") { question.pairs = [{ leftId: `${id}-l1`, left: "А", rightId: `${id}-r1`, right: "1" }, { leftId: `${id}-l2`, left: "Б", rightId: `${id}-r2`, right: "2" }]; question.matchOptions = [1, 2, 3, 4].map((value) => ({ id: `${id}-r${value}`, text: String(value) })); question.scoringRule = "matching-each-pair"; delete question.answers; delete question.correctIndex; }
    questions.push(question);
  };
  for (const [groupIndex, groupPlan] of (plan.contextGroups || []).entries()) {
    const amount = groupPlan.size * groupPlan.sets;
    types[groupPlan.questionType] -= amount;
    for (let set = 0; set < groupPlan.sets; set += 1) {
      const contextId = `${subject.id}-passage-${groupIndex + 1}-${set + 1}`;
      for (let index = 0; index < groupPlan.size; index += 1) addQuestion(groupPlan.questionType, contextId);
    }
  }
  for (const [questionType, count] of Object.entries(types)) for (let index = 0; index < count; index += 1) addQuestion(questionType);
  assert.equal(difficultyPool.length, 0, `${subject.id} fixture must use every difficulty slot`);
  return { subjectId: subject.id, topics: [{ id: "topic-one", title: "Үлгі тақырып", questions }] };
}

test("approved subject selection honors difficulty, type, context and score quotas", async () => {
  const config = await json("site/data/exam-config.json");
  const plan = config.profileSubject;
  const subject = { id: "mathematics", name: "Математика" };
  const bank = syntheticApprovedBank(subject, plan);
  const selected = prepareSubjectQuestions(subject, bank, plan, () => 0.42);
  assert.equal(selected.length, 40);
  assert.equal(new Set(selected.map((question) => question.id)).size, 40);
  assert.deepEqual(Object.fromEntries(["easy", "medium", "hard"].map((level) => [level, selected.filter((question) => question.difficulty === level).length])), plan.difficulty);
  assert.equal(selected.reduce((sum, question) => sum + question.maxPoints, 0), 50);
  assert.deepEqual(Object.fromEntries(Object.keys(plan.questionTypes).map((type) => [type, selected.filter((question) => question.questionType === type).length])), plan.questionTypes);
  assert.equal(selected.filter((question) => question.contextId).length, 5);
});

test("one-subject practice uses 20 approved unique questions with the 10/6/4 difficulty split", () => {
  const subject = { id: "history", name: "Қазақстан тарихы" };
  const levels = [...Array(10).fill("easy"), ...Array(6).fill("medium"), ...Array(4).fill("hard")];
  const questions = levels.map((difficulty, index) => ({
    id: `approved-${index + 1}`,
    topicId: "topic-one",
    reviewStatus: "approved",
    difficulty,
    questionType: "single-choice",
    prompt: `Бірегей сұрақ ${index + 1}?`,
    answers: ["A", "B", "C", "D"],
    correctIndex: 0,
    maxPoints: 1,
  }));
  const bank = { subjectId: subject.id, topics: [{ id: "topic-one", title: "Үлгі тақырып", questions }] };
  const selected = preparePracticeQuestions(subject, bank, 20, () => 0.42);
  assert.equal(selected.length, 20);
  assert.equal(new Set(selected.map((question) => question.id)).size, 20);
  assert.equal(findDuplicatePrompts(selected).length, 0);
  assert.equal(selected.every((question) => question.reviewStatus === "approved"), true);
  assert.deepEqual(Object.fromEntries(["easy", "medium", "hard"].map((level) => [level, selected.filter((question) => question.difficulty === level).length])), { easy: 10, medium: 6, hard: 4 });
  assert.equal(isValidPracticeSelection(subject, bank, selected), true);
  assert.equal(isValidPracticeSelection(subject, bank, selected.map(({ reviewStatus, ...question }) => question)), true);
  assert.equal(isValidPracticeSelection(subject, bank, [...selected.slice(1), selected[1]]), false);
});

test("one-subject practice does not repeat drafts or duplicate prompts to reach 20", () => {
  const subject = { id: "history", name: "Қазақстан тарихы" };
  const questions = Array.from({ length: 20 }, (_, index) => ({
    id: `question-${index + 1}`, topicId: "topic-one", reviewStatus: index < 19 ? "approved" : "draft",
    difficulty: index < 10 ? "easy" : index < 16 ? "medium" : "hard", questionType: "single-choice",
    prompt: `Бірегей сұрақ ${index + 1}?`, answers: ["A", "B", "C", "D"], correctIndex: 0, maxPoints: 1,
  }));
  const bank = { subjectId: subject.id, topics: [{ id: "topic-one", title: "Үлгі тақырып", questions }] };
  assert.throws(() => preparePracticeQuestions(subject, bank, 20, () => 0.42), /20 бірегей, жарамды/);
  questions[19].reviewStatus = "approved";
  questions[19].prompt = questions[0].prompt;
  assert.throws(() => preparePracticeQuestions(subject, bank, 20, () => 0.42), /20 бірегей, жарамды/);
  assert.throws(() => preparePracticeQuestions(subject, bank, 19, () => 0.42), /дәл 20 сұрақтан/);
});

test("twenty local practice variants start with 20 selected questions and complete at a 250-question pool", () => {
  const subject = { id: "math-literacy", name: "Математикалық сауаттылық" };
  const questions = [];
  for (let variant = 1; variant <= 20; variant += 1) {
    for (let index = 0; index < 20; index += 1) {
      questions.push({
        id: `variant-${variant}-question-${index + 1}`, practiceVariant: variant, topicId: "topic-one",
        reviewStatus: "source-verified",
        difficulty: index < 10 ? "easy" : index < 16 ? "medium" : "hard", questionType: "single-choice",
        prompt: `Нұсқа ${variant}, дербес есеп ${index + 1}?`, answers: ["A", "B", "C", "D"], correctIndex: index % 4, maxPoints: 1,
      });
    }
  }
  const bank = { subjectId: subject.id, topics: [{ id: "topic-one", title: "Үлгі тақырып", questions }] };
  const variants = getPracticeVariantCounts(bank, { includeDevelopmentContent: true });
  assert.equal(variants.length, 20);
  assert.deepEqual(variants.map((item) => item.ready), Array(20).fill(true));
  assert.deepEqual(variants.map((item) => item.complete), Array(20).fill(false));
  assert.equal(variants[0].targetPoolSize, 250);
  assert.equal(getPracticeVariantCounts(bank).filter((item) => item.ready).length, 0);
  const selected = preparePracticeQuestions(subject, bank, 20, () => 0.42, { includeDevelopmentContent: true, variant: 20 });
  assert.equal(selected.length, 20);
  assert.equal(selected.every((item) => item.practiceVariant === 20), true);
  assert.equal(isValidPracticeSelection(subject, bank, selected, { includeDevelopmentContent: true, variant: 20 }), true);
  assert.throws(() => preparePracticeQuestions(subject, bank, 20, () => 0.42, { variant: 20 }), /20 бірегей/);
  questions.find((item) => item.practiceVariant === 20).reviewStatus = "auto-validated";
  assert.equal(getPracticeVariantCounts(bank, { includeDevelopmentContent: true })[19].ready, false);
  const completeQuestions = [];
  for (let index = 0; index < 250; index += 1) {
    completeQuestions.push({
      id: `pool-${index + 1}`, practiceVariant: 1, topicId: "topic-one", reviewStatus: "source-verified",
      difficulty: index < 125 ? "easy" : index < 200 ? "medium" : "hard", questionType: "single-choice",
      prompt: `Толық пул сұрағы ${index + 1}?`, answers: ["A", "B", "C", "D"], correctIndex: index % 4, maxPoints: 1,
    });
  }
  const completeBank = { subjectId: subject.id, topics: [{ id: "topic-one", title: "Үлгі тақырып", questions: completeQuestions }] };
  const complete = getPracticeVariantCounts(completeBank, { includeDevelopmentContent: true });
  assert.equal(complete[0].complete, true);
  assert.equal(complete[0].remaining, 0);
  assert.equal(complete[1].questionCount, 0);
});

test("practice selection prefers unseen questions and fills gaps from remembered ones", () => {
  const subject = { id: "history", name: "Қазақстан тарихы" };
  const make = (level, index) => ({
    id: `${level}-${index + 1}`, practiceVariant: 1, topicId: "topic-one", reviewStatus: "approved", difficulty: level,
    questionType: "single-choice", prompt: `${level} бірегей сұрақ ${index + 1}?`, answers: ["A", "B", "C", "D"], correctIndex: 0, maxPoints: 1,
  });
  const easy = Array.from({ length: 15 }, (_, index) => make("easy", index));
  const medium = Array.from({ length: 8 }, (_, index) => make("medium", index));
  const hard = Array.from({ length: 5 }, (_, index) => make("hard", index));
  const bank = { subjectId: subject.id, topics: [{ id: "topic-one", title: "Үлгі тақырып", questions: [...easy, ...medium, ...hard] }] };
  const seenQuestionIds = new Set([...easy.slice(0, 10), ...medium].map((question) => question.id));
  const selected = preparePracticeQuestions(subject, bank, 20, () => 0.37, { variant: 1, seenQuestionIds });
  const selectedIds = new Set(selected.map((question) => question.id));
  for (const question of easy.slice(10)) assert.equal(selectedIds.has(question.id), true);
  assert.equal(selected.filter((question) => question.difficulty === "easy").length, 10);
  const firstRound = preparePracticeQuestions(subject, bank, 20, () => 0.37, { variant: 1, seenQuestionIds: new Set() });
  assert.equal(new Set(firstRound.map((question) => question.id)).size, 20);
});

test("full exam builder assembles a 120 question, 140 point combo", async () => {
  const manifest = await json("site/data/manifest.json");
  const config = await json("site/data/exam-config.json");
  assert.equal(config.formatYear, 2026);
  assert.equal(config.checkedOn, "2026-12-06");
  assert.equal(config.formatPageCheckedOn, "2026-12-12");
  assert.match(config.applicantNoticeSource, /^https:\/\/testcenter\.kz\//);
  assert.equal(config.scoringRuleCheckedOn, "2026-12-10");
  assert.deepEqual(validateExamConfiguration(config, manifest.subjects), []);
  assert.deepEqual(config.profileCombos, manifest.combos);
  assert.equal(config.profileCombos.length, 12);
  assert.deepEqual(config.subjectBlueprints["reading-literacy"].questionTypes, { "context-single-choice": 10 });
  assert.equal(config.subjectBlueprints["reading-literacy"].contextGroups.reduce((sum, group) => sum + group.size * group.sets, 0), 10);

  for (const pair of config.profileCombos) {
    const ids = [...config.mandatorySubjectIds, ...pair];
    const banks = Object.fromEntries(ids.map((id) => {
      const subject = manifest.subjects.find((item) => item.id === id);
      return [id, syntheticApprovedBank(subject, config.subjectBlueprints[id] || config.profileSubject)];
    }));
    const questions = prepareFullExamQuestions(manifest.subjects, banks, config, pair, () => 0.37);
    assert.equal(questions.length, 120, pair.join("+"));
    assert.equal(questions.reduce((sum, question) => sum + question.maxPoints, 0), 140, pair.join("+"));
    assert.equal(new Set(questions.map((question) => question.id)).size, 120, pair.join("+"));
    assert.deepEqual([...new Set(questions.map((question) => question.subjectId))], ids);
    for (const id of ids) {
      const plan = config.subjectBlueprints[id] || config.profileSubject;
      const selected = questions.filter((question) => question.subjectId === id);
      assert.equal(selected.length, plan.questionCount, `${pair.join("+")}: ${id} count`);
      assert.deepEqual(Object.fromEntries(Object.keys(plan.difficulty).map((level) => [
        level,
        selected.filter((question) => question.difficulty === level).length,
      ])), plan.difficulty, `${pair.join("+")}: ${id} difficulty`);
      for (const [type, count] of Object.entries(plan.questionTypes)) {
        assert.equal(selected.filter((question) => question.questionType === type).length, count, `${pair.join("+")}: ${id} ${type}`);
      }
      for (const contextId of new Set(selected.map((question) => question.contextId).filter(Boolean))) {
        const indices = selected.flatMap((question, index) => question.contextId === contextId ? [index] : []);
        assert.equal(indices.at(-1) - indices[0] + 1, indices.length, `${id}: context remains contiguous`);
      }
    }
    assert.equal(scoreTest(questions, {}).maxPoints, 140);
  }
  const pair = config.profileCombos[0];
  const ids = [...config.mandatorySubjectIds, ...pair];
  const banks = Object.fromEntries(ids.map((id) => {
    const subject = manifest.subjects.find((item) => item.id === id);
    return [id, syntheticApprovedBank(subject, config.subjectBlueprints[id] || config.profileSubject)];
  }));
  const unapproved = structuredClone(banks);
  for (const bank of Object.values(unapproved)) {
    for (const topic of bank.topics) for (const question of topic.questions) question.reviewStatus = "source-verified";
  }
  assert.throws(() => prepareFullExamQuestions(manifest.subjects, unapproved, config, pair), /мақұлданған сұрақ керек/);
  assert.equal(isPrivateExamPreview({ privatePreview: true, buildMode: "private-preview" }), true);
  for (const buildMode of ["source-preview", "public", undefined]) assert.equal(isPrivateExamPreview({ privatePreview: true, buildMode }), false);
  const checked = prepareFullExamQuestions(manifest.subjects, unapproved, config, pair, () => 0.37, { includeSourceVerified: true });
  assert.equal(checked.length, 120);
  assert.ok(checked.every((question) => question.reviewStatus === "source-verified"));
  const multi = checked.find((question) => question.questionType === "multiple-select");
  assert.deepEqual(multi.correctIndices.map((index) => multi.answers[index]).sort(), ["Бірінші", "Екінші"].sort());
  const match = checked.find((question) => question.questionType === "matching");
  assert.equal(match.matchOptions.length, 4);
  const removed = Object.values(unapproved)[0].topics[0].questions[0];
  for (const status of ["auto-validated", "draft", "reviewed", "rejected"]) {
    removed.reviewStatus = status;
    assert.throws(() => prepareFullExamQuestions(manifest.subjects, unapproved, config, pair, () => 0.37, { includeSourceVerified: true }), /сұрақ керек/);
  }
  assert.throws(() => prepareFullExamQuestions(manifest.subjects, banks, config, ["physics", "mathematics"]), /ресми тізімнен/);
  assert.ok(validateExamConfiguration({ ...config, maxPoints: 141 }, manifest.subjects).some((error) => error.includes("140 балл")));
  assert.ok(validateExamConfiguration({ ...config, profileCombos: [...config.profileCombos, config.profileCombos[0]] }, manifest.subjects).some((error) => error.includes("қайталанады")));
});

test("full exam readiness requires feasible joint context and difficulty quotas", () => {
  const subject = { id: "test-subject", name: "Сынақ пәні" };
  const plan = {
    questionCount: 4,
    maxPoints: 4,
    questionTypes: { "single-choice": 2, "context-single-choice": 2 },
    contextGroups: [{ questionType: "context-single-choice", size: 2, sets: 1 }],
    difficulty: { easy: 2, medium: 2, hard: 0 },
  };
  const sample = (id, difficulty, contextId) => ({
    id, difficulty, contextId, context: contextId, topicId: "topic-one",
    questionType: contextId ? "context-single-choice" : "single-choice",
    reviewStatus: "source-verified", maxPoints: 1, answers: ["A", "B", "C", "D"], correctIndex: 0,
  });
  const questions = [
    sample("a1", "easy", "a"), sample("a2", "easy", "a"),
    sample("b1", "medium", "b"), sample("b2", "medium", "b"),
    sample("c1", "easy"), sample("c2", "medium"),
  ];
  const bank = { topics: [{ id: "topic-one", title: "Үлгі тақырып", questions }] };
  const options = { includeSourceVerified: true };
  assert.equal(fullExamSubjectReadiness(subject, bank, plan, options).ready, false);
  questions[1].difficulty = "medium";
  assert.equal(fullExamSubjectReadiness(subject, bank, plan, options).ready, true);
});

test("matching awards points by matched pair", () => {
  const question = { questionType: "matching", maxPoints: 2, pairs: [{ leftId: "a", rightId: "x" }, { leftId: "b", rightId: "y" }] };
  assert.deepEqual(gradeQuestion(question, { a: "x" }), { status: "partial", points: 1, maxPoints: 2 });
});

test("score aggregates result types by subject and topic", () => {
  const questions = [
    { id: "1", subjectId: "s", subject: "S", topicId: "t", topicTitle: "T", questionType: "single-choice", correctIndex: 0, maxPoints: 1 },
    { id: "2", subjectId: "s", subject: "S", topicId: "t", topicTitle: "T", questionType: "single-choice", correctIndex: 1, maxPoints: 1 },
  ];
  const result = scoreTest(questions, { 0: 0, 1: 0 });
  assert.equal(result.correct, 1);
  assert.equal(result.incorrect, 1);
  assert.equal(result.points, 1);
  assert.equal(result.byTopic[0].total, 2);
});

test("duplicate prompts ignore punctuation and case", () => {
  const duplicates = findDuplicatePrompts([{ id: "a", prompt: "Қанша?" }, { id: "b", prompt: "қанша" }]);
  assert.equal(duplicates.length, 1);
  assert.equal(duplicates[0].duplicateId, "b");
});

test("answer-key position checks require a meaningful candidate sample and catch strong imbalance", () => {
  const questions = Array.from({ length: 20 }, (_, index) => ({
    reviewStatus: "reviewed", subjectId: "mathematics", questionType: "single-choice", answers: ["A", "B", "C", "D"], correctIndex: index < 12 ? 0 : index % 4,
  }));
  const imbalance = findAnswerPositionImbalances(questions);
  assert.equal(imbalance.length, 1);
  assert.equal(imbalance[0].counts[0], 14);
  assert.equal(findAnswerPositionImbalances(questions.slice(0, 19)).length, 0);
  assert.equal(findAnswerPositionImbalances(questions.map((question) => ({ ...question, reviewStatus: "draft" }))).length, 0);
});

test("malformed question records report issues instead of crashing validation", () => {
  const errors = validateQuestion({ id: "bad", questionType: "matching", pairs: [null] }, "s", new Set());
  assert.ok(errors.length >= 1);
});

test("quality validation catches repeated answer choices", () => {
  const question = { id: "q", subjectId: "s", topicId: "t", difficulty: "easy", questionType: "single-choice", language: "kk", prompt: "Сұрақ", author: "Автор", source: { type: "original", reference: "Дерек" }, reviewStatus: "draft", version: 1, updatedAt: "2026-12-06", license: "unresolved", maxPoints: 1, answers: ["Астана", " астана "], correctIndex: 0 };
  assert.ok(validateQuestion(question, "s", new Set(["t"])).some((message) => message.includes("қайталанатын жауап")));
});

test("candidate review status requires objective, subtopic, explanation and official section", () => {
  const question = { id: "q", subjectId: "s", topicId: "t", difficulty: "medium", questionType: "single-choice", language: "kk", prompt: "Сұрақ", answers: ["А", "Б"], correctIndex: 0, explanation: "Дәлелді түсіндірме.", author: "Автор", source: { type: "original", reference: "Дереккөз" }, reviewStatus: "auto-validated", autoValidatedAt: "2026-12-06", autoValidationVersion: 1, version: 1, updatedAt: "2026-12-06", license: "CC-BY-4.0", maxPoints: 1 };
  const errors = validateQuestion(question, "s", new Set(["t"]));
  assert.ok(errors.some((message) => message.includes("subtopic")));
  assert.ok(errors.some((message) => message.includes("learningObjective")));
  assert.ok(errors.some((message) => message.includes("officialSection")));
  Object.assign(question, { subtopic: "Ішкі тақырып", learningObjective: "Оқу мақсаты", officialSection: "Ресми бөлім" });
  assert.deepEqual(validateQuestion(question, "s", new Set(["t"])), []);
});

test("source-verified status records the exact check without inventing a human reviewer", () => {
  const question = { id: "q", subjectId: "s", topicId: "t", difficulty: "easy", questionType: "single-choice", language: "kk", prompt: "Сұрақ?", answers: ["Дұрыс", "Қате"], correctIndex: 0, explanation: "Есеппен тексерілді.", author: "Daiyn оқу материалы", source: { type: "original", reference: "OpenStax Algebra, 1.2", url: "https://openstax.org/books/algebra-and-trigonometry-2e/pages/1-2-exponents-and-scientific-notation" }, sourceVerification: { checkedAt: "2026-12-07", method: "calculation-and-source-comparison", checkedClaim: "Дәреже қасиеті мен есептелген мән дереккөздегі ережемен салыстырылды." }, reviewStatus: "source-verified", subtopic: "Дәреже", learningObjective: "Дәреже қасиетін қолдану", officialSection: "Сандар", practiceVariant: 1, version: 1, updatedAt: "2026-12-07", license: "Internal original item; rights review pending", maxPoints: 1 };
  const errors = validateQuestion(question, "s", new Set(["t"]));
  assert.deepEqual(errors, []);
  assert.deepEqual(validateQuestion({ ...question, practiceVariant: 20, practiceSlot: 249 }, "s", new Set(["t"])), []);
  assert.ok(validateQuestion({ ...question, practiceVariant: 21 }, "s", new Set(["t"]))
    .some((message) => message.includes("practiceVariant 1–20")));
  assert.ok(validateQuestion({ ...question, practiceSlot: 250 }, "s", new Set(["t"]))
    .some((message) => message.includes("practiceSlot 0–249")));
  assert.equal("reviewerId" in question, false);
  assert.ok(validateQuestion({ ...question, sourceVerification: undefined }, "s", new Set(["t"])).some((message) => message.includes("source-verified мәртебесіне")));
});

test("history library contains 100 dated events for each history subject", async () => {
  const events = await json("site/data/history-events.json");
  assert.equal(events.length, 200);
  assert.equal(events.filter((event) => event.region === "kazakhstan").length, 100);
  assert.equal(events.filter((event) => event.region === "world").length, 100);
  assert.equal(new Set(events.map((event) => event.id)).size, 200);
  const datesByKind = new Map();
  for (const event of events) {
    assert.ok(Number.isInteger(event.year));
    assert.ok(Number.isInteger(event.endYear));
    assert.ok(event.year !== 0 && event.endYear !== 0 && event.year <= event.endYear);
    assert.ok(event.title && event.date && !event.title.includes(event.date));
    assert.match(event.source, /ҰТО .*№\d+/u);
    assert.match(event.sourceUrl, /^https:\/\/testcenter\.kz\/.*\.pdf#page=[1-3]$/);
    if (!datesByKind.has(event.dateKind)) datesByKind.set(event.dateKind, new Set());
    datesByKind.get(event.dateKind).add(event.date);
  }
  assert.deepEqual([...datesByKind.keys()].sort(), ["day", "month", "period", "range", "year"]);
  assert.ok([...datesByKind.values()].every((dates) => dates.size >= 4));
  assert.equal(events.find((event) => event.id === "ntc-kazakhstan-24").date, "1465 жыл");
  assert.equal(events.find((event) => event.id === "ntc-world-63").date, "1914–1918 жылдар");
});

test("all manifest question banks validate and preserve their real review statuses", async () => {
  const manifest = await json("site/data/manifest.json");
  const config = await json("site/data/exam-config.json");
  const specifications = await json("site/data/subject-specifications.json");
  const banks = {};
  let count = 0;
  let drafts = 0;
  let sourceVerified = 0;
  let practiceQuestions = 0;
  const balancedDraftRound = [];
  const balancedDraftTopicIds = new Map();
  const allQuestions = [];
  let mathBank;
  for (const subject of manifest.subjects) {
    const bank = await json(`site/data/${subject.file.replace(/^\.\//, "")}`);
    banks[subject.id] = bank;
    const questions = bank.topics.flatMap((topic) => topic.questions);
    allQuestions.push(...questions);
    if (subject.id === "math-literacy") mathBank = bank;
    count += questions.length;
    drafts += questions.filter((question) => question.reviewStatus === "draft").length;
    for (const topic of bank.topics) {
      for (const question of topic.questions) {
        if (question.id.startsWith("draft-round-one-")) {
          balancedDraftRound.push(question);
          balancedDraftTopicIds.set(question.id, topic.id);
        }
      }
    }
    sourceVerified += questions.filter((question) => question.reviewStatus === "source-verified").length;
    practiceQuestions += questions.filter((question) => question.practiceVariant && question.reviewStatus === "source-verified").length;
    assert.equal(subject.questionCount, questions.length);
    assert.equal(subject.approvedQuestionCount, 0);
    const checkedVariants = getPracticeVariantCounts(bank, { includeDevelopmentContent: true });
    const expectedVariantCount = {
      "math-literacy": 20, mathematics: 20, physics: 20, chemistry: 20, informatics: 20,
      biology: 20, geography: 20, english: 20, "kazakh-language": 20, "russian-language": 20,
      "reading-literacy": 20, "kazakhstan-history": 20, "world-history": 20, law: 20,
      "kazakh-literature": 20, "russian-literature": 20,
    }[subject.id];
    const expectedVariants = Array.from({ length: expectedVariantCount }, (_, index) => index + 1);
    assert.deepEqual(checkedVariants.filter((variant) => variant.ready).map((variant) => variant.variant), expectedVariants, subject.id);
    if (subject.id === "reading-literacy") {
      const variantEleven = questions.filter((question) => question.practiceVariant === 11 && question.practiceSlot < 20);
      assert.equal(variantEleven.length, 20);
      assert.deepEqual(variantEleven.reduce((counts, question) => {
        counts[question.difficulty] += 1;
        return counts;
      }, { easy: 0, medium: 0, hard: 0 }), { easy: 10, medium: 6, hard: 4 });
      assert.deepEqual(Object.values(variantEleven.reduce((groups, question) => {
        groups[question.contextId] = (groups[question.contextId] ?? 0) + 1;
        return groups;
      }, {})).sort((left, right) => left - right), [2, 2, 3, 3, 5, 5]);
    }
    if (subject.id === "physics") {
      const variantEleven = questions.filter((question) => question.practiceVariant === 11 && question.practiceSlot < 20);
      assert.equal(variantEleven.length, 20);
      assert.deepEqual(variantEleven.reduce((counts, question) => {
        counts[question.difficulty] += 1;
        return counts;
      }, { easy: 0, medium: 0, hard: 0 }), { easy: 10, medium: 6, hard: 4 });
      assert.deepEqual(variantEleven.reduce((counts, question) => {
        counts[question.officialSection] = (counts[question.officialSection] ?? 0) + 1;
        return counts;
      }, {}), {
        "Электр және магнетизм": 8,
        "Электромагниттік тербелістер": 6,
        "Электромагниттік толқындар": 6
      });
      assert.deepEqual(variantEleven.reduce((counts, question) => {
        counts[question.correctIndex] += 1;
        return counts;
      }, [0, 0, 0, 0]), [5, 5, 5, 5]);
      assert.ok(variantEleven.every((question) => question.questionType === "single-choice"
        && question.reviewStatus === "source-verified"
        && question.license === "unresolved"));
    }
    if (subject.id === "geography") {
      const variantEleven = questions.filter((question) => question.practiceVariant === 11 && question.practiceSlot < 20);
      assert.equal(variantEleven.length, 20);
      assert.deepEqual(variantEleven.reduce((counts, question) => {
        counts[question.difficulty] += 1;
        return counts;
      }, { easy: 0, medium: 0, hard: 0 }), { easy: 10, medium: 6, hard: 4 });
      assert.deepEqual(variantEleven.reduce((counts, question) => {
        counts[question.officialSection] = (counts[question.officialSection] ?? 0) + 1;
        return counts;
      }, {}), {
        "Физикалық география. Табиғатты пайдалану және геоэкология": 16,
        "Географиялық зерттеу әдістері": 3,
        "Экономикалық география. Геоэкономика": 1
      });
      const normalizePrompt = (prompt) => prompt.normalize("NFKC").toLocaleLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/gu, " ").trim();
      assert.equal(new Set(variantEleven.map((question) => normalizePrompt(question.prompt))).size, 20);
      assert.ok(variantEleven.every((question) => question.reviewStatus === "source-verified"
        && question.license === "unresolved"
        && question.sourceVerification?.checkedAt
        && question.source?.url?.startsWith("https://")));
    }
    if (subject.id === "chemistry") {
      const variantEleven = questions.filter((question) => question.practiceVariant === 11 && question.practiceSlot < 20);
      assert.equal(variantEleven.length, 20);
      assert.deepEqual(variantEleven.reduce((counts, question) => {
        counts[question.difficulty] += 1;
        return counts;
      }, { easy: 0, medium: 0, hard: 0 }), { easy: 10, medium: 6, hard: 4 });
      assert.deepEqual(variantEleven.reduce((counts, question) => {
        counts[question.officialSection] = (counts[question.officialSection] ?? 0) + 1;
        return counts;
      }, {}), {
        "Заттардың бөлшектері": 14,
        "Химия және өмір": 6
      });
      const normalizePrompt = (prompt) => prompt.normalize("NFKC").toLocaleLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/gu, " ").trim();
      assert.equal(new Set(variantEleven.map((question) => normalizePrompt(question.prompt))).size, 20);
      assert.ok(variantEleven.every((question) => question.questionType === "single-choice"
        && question.reviewStatus === "source-verified"
        && question.license === "unresolved"
        && question.sourceVerification?.checkedAt
        && question.source?.url?.startsWith("https://")));
    }
    if (subject.id === "biology") {
      const variantEleven = questions.filter((question) => question.practiceVariant === 11 && question.practiceSlot < 20);
      assert.equal(variantEleven.length, 20);
      assert.deepEqual(variantEleven.reduce((counts, question) => {
        counts[question.difficulty] += 1;
        return counts;
      }, { easy: 0, medium: 0, hard: 0 }), { easy: 10, medium: 6, hard: 4 });
      assert.ok(variantEleven.every((question) =>
        question.officialSection === "Тірі ағзалардың көптүрлілігі, құрылымы мен қызметтері. Ағза мен қоршаған орта"));
      const normalizePrompt = (prompt) => prompt.normalize("NFKC").toLocaleLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/gu, " ").trim();
      assert.equal(new Set(variantEleven.map((question) => normalizePrompt(question.prompt))).size, 20);
      assert.ok(variantEleven.every((question) => question.reviewStatus === "source-verified"
        && question.license === "unresolved"
        && question.sourceVerification?.checkedAt
        && question.source?.url === "https://openstax.org/books/biology-2e/pages/45-1-population-demography"));
    }
    if (subject.id === "mathematics") {
      const variantEleven = questions.filter((question) => question.practiceVariant === 11 && question.practiceSlot < 20);
      assert.equal(variantEleven.length, 20);
      assert.deepEqual(variantEleven.reduce((counts, question) => {
        counts[question.difficulty] += 1;
        return counts;
      }, { easy: 0, medium: 0, hard: 0 }), { easy: 10, medium: 6, hard: 4 });
      assert.ok(variantEleven.every((question) => question.officialSection === "Планиметрия"));
      const normalizePrompt = (prompt) => prompt.normalize("NFKC").toLocaleLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/gu, " ").trim();
      assert.equal(new Set(variantEleven.map((question) => normalizePrompt(question.prompt))).size, 20);
      assert.ok(variantEleven.every((question) => question.questionType === "single-choice"
        && question.reviewStatus === "source-verified"
        && question.license === "unresolved"
        && question.sourceVerification?.checkedAt === "2026-12-14"
        && ["https://openstax.org/books/precalculus-2e/pages/8-1-non-right-triangles-law-of-sines",
          "https://openstax.org/books/precalculus-2e/pages/8-2-non-right-triangles-law-of-cosines"].includes(question.source?.url)));
    }
    for (const question of questions) {
      assert.deepEqual(validateQuestion(question, subject.id, new Set(subject.topics.map((topic) => topic.id))), []);
      assert.ok(["draft", "auto-validated", "source-verified", "reviewed", "approved", "rejected"].includes(question.reviewStatus));
      if (question.reviewStatus === "source-verified") {
        const options = question.questionType === "matching" ? question.matchOptions.map(({ text }) => text) : question.answers;
        const expectedOptions = config.answerOptionCounts[question.questionType];
        assert.equal(options.length, expectedOptions, question.id);
        assert.equal(new Set(options.map((answer) => answer.trim().toLocaleLowerCase())).size, expectedOptions, question.id);
        assert.equal(question.source.type, "original");
      }
    }
  }
  assert.equal(count, manifest.subjects.reduce((sum, subject) => sum + subject.questionCount, 0));
  assert.equal(drafts, 51);
  assert.equal(balancedDraftRound.length, 16);
  assert.equal(new Set(balancedDraftRound.map((question) => question.subjectId)).size, 16);
  const normalizePrompt = (prompt) => prompt.normalize("NFKC").toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/gu, " ").trim();
  const normalizedSeedPrompts = balancedDraftRound.map((question) => normalizePrompt(question.prompt));
  const exactSeedPromptDuplicates = balancedDraftRound.filter((question) => {
    const prompt = normalizePrompt(question.prompt);
    return allQuestions.some((candidate) => candidate.id !== question.id
      && normalizePrompt(candidate.prompt) === prompt);
  }).map((question) => question.id);
  assert.equal(new Set(normalizedSeedPrompts).size, balancedDraftRound.length);
  assert.deepEqual(exactSeedPromptDuplicates, []);
  assert.equal(balancedDraftRound.filter((question) => question.reviewStatus === "source-verified").length, 15);
  assert.equal(balancedDraftRound.filter((question) => question.reviewStatus === "draft").length, 1);
  assert.ok(balancedDraftRound.every((question) => question.practiceVariant === undefined));
  assert.ok(balancedDraftRound.every((question) => balancedDraftTopicIds.get(question.id) === question.topicId));
  assert.ok(balancedDraftRound.every((question) => {
    const sections = specifications.subjects.find((subject) => subject.id === question.subjectId)?.officialSections ?? [];
    return sections.includes(question.officialSection) && question.subtopic && question.learningObjective;
  }));
  assert.equal(sourceVerified, count - drafts);
  assert.equal(practiceQuestions, 74500);
  for (const combo of config.profileCombos) {
    const exam = prepareFullExamQuestions(manifest.subjects, banks, config, combo, () => 0.43, { includeSourceVerified: true });
    assert.equal(exam.length, 120, combo.join(" + "));
    assert.equal(new Set(exam.map((question) => question.id)).size, 120);
    assert.deepEqual(Object.fromEntries(Object.keys(config.answerOptionCounts).map((type) => [type, exam.filter((question) => question.questionType === type).length])), {
      "single-choice": 70, "context-single-choice": 30, matching: 10, "multiple-select": 10,
    });
    assert.equal(exam.reduce((total, question) => total + question.maxPoints, 0), 140);
    assert.throws(() => prepareFullExamQuestions(manifest.subjects, banks, config, combo), RangeError);
  }
  const mathQuestions = mathBank.topics.flatMap((topic) => topic.questions);
  const bySubtopic = (name) => mathQuestions.filter((question) => question.subtopic === name && question.reviewStatus === "source-verified");
  assert.ok(bySubtopic("Деректер ауқымы").every((question) => question.topicId === "data-analysis"));
  assert.ok(bySubtopic("Тік төртбұрыш периметрі").every((question) => question.topicId === "geometry"));
  assert.ok(bySubtopic("Бірлік баға").every((question) => question.topicId === "unit-rates"));
  assert.ok(bySubtopic("Сызықтық тәуелділік").every((question) => question.topicId === "algebra" && question.answers.every((answer) => !/\d+\.\d+ кітап/.test(answer))));
  for (const name of ["Тең мүмкіндікті оқиғалар ықтималдығы", "Таңдаудың ықтималдығы", "Бөлшектерді қосу"]) {
    for (const question of bySubtopic(name)) {
      const answer = question.answers[question.correctIndex];
      const [numerator, denominator] = answer.split("/").map(Number);
      let a = numerator; let b = denominator;
      while (b) [a, b] = [b, a % b];
      assert.equal(a, 1, `${name} should use a reduced fraction: ${answer}`);
    }
  }
  const variants = getPracticeVariantCounts(mathBank, { includeDevelopmentContent: true });
  assert.equal(variants.length, 20);
  assert.equal(variants.filter((variant) => variant.ready).length, 20);
  assert.deepEqual(variants.map((variant) => variant.ready), Array(20).fill(true));
  assert.equal(variants.every((variant) => variant.complete === true), true);
  for (const variant of variants.filter((entry) => entry.ready)) {
    const prepared = preparePracticeQuestions({ id: "math-literacy", name: "Математикалық сауаттылық" }, mathBank, 20, () => 0.31, { includeDevelopmentContent: true, variant: variant.variant });
    assert.equal(prepared.length, 20);
    assert.ok(prepared.every((question) => question.practiceVariant === variant.variant && question.reviewStatus === "source-verified"));
  }
});

test("personal topic analysis uses saved attempt data and excludes sparse topics", () => {
  const attempts = [
    { byTopic: [
      { subjectId: "math", subject: "Математика", topicId: "algebra", topic: "Алгебра", points: 1, maxPoints: 4, total: 4 },
      { subjectId: "math", subject: "Математика", topicId: "sparse", topic: "Аз дерек", points: 0, maxPoints: 1, total: 1 },
    ] },
    { byTopic: [
      { subjectId: "math", subject: "Математика", topicId: "algebra", topic: "Алгебра", points: 2, maxPoints: 4, total: 4 },
    ] },
  ];
  assert.deepEqual(aggregateTopicPerformance(attempts).map(({ topicId, questions, percent }) => ({ topicId, questions, percent })), [
    { topicId: "algebra", questions: 8, percent: 38 },
    { topicId: "sparse", questions: 1, percent: 0 },
  ]);
  assert.deepEqual(getWeakTopics(attempts).map(({ topicId }) => topicId), ["algebra"]);
  assert.deepEqual(getWeakTopics([]), []);
});

test("spaced review advances intervals after correct answers and resets after mistakes", () => {
  const item = { id: "math-q-1", repetitions: 0, intervalDays: 1, dueAt: "2026-12-10", lastReviewedAt: "2026-12-09", lastOutcome: "incorrect" };
  const first = scheduleSpacedReview(item, true, "2026-12-10");
  assert.equal(first.repetitions, 1);
  assert.equal(first.intervalDays, 3);
  assert.equal(first.dueAt, "2026-12-13");
  const second = scheduleSpacedReview(first, true, "2026-12-13");
  assert.equal(second.intervalDays, 7);
  assert.equal(second.dueAt, "2026-12-20");
  const reset = scheduleSpacedReview(second, false, "2026-12-20");
  assert.equal(reset.repetitions, 0);
  assert.equal(reset.intervalDays, 1);
  assert.equal(reset.dueAt, "2026-12-21");
});

test("progress import rejects an unrecognized payload", async () => {
  await assert.rejects(() => importSavedProgress({ format: "nope", schemaVersion: 1, data: {} }), /танылатын көшірмесі/);
});

test("legacy progress import preserves newer daily goals and study profiles", async () => {
  const originalIndexedDB = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const studyProfile = { targetScore: 115, profileSubjectIds: ["biology", "chemistry"] };
  const values = new Map([["daiyn-ubt-progress-v1", JSON.stringify({ dailyGoalMinutes: 60, studyProfile, practiceSeen: { "math-literacy:1": [0, 2] } })]]);
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: undefined });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  } });
  try {
    const imported = await importSavedProgress({ format: "daiyn-ubt-progress", schemaVersion: 2, data: { practiceSeen: { "math-literacy:1": [2, 3] } } });
    assert.equal(imported.dailyGoalMinutes, 60);
    assert.deepEqual(imported.studyProfile, studyProfile);
    assert.deepEqual(imported.practiceSeen, { "math-literacy:1": [0, 2, 3] });
    const newProfile = { targetScore: 125, profileSubjectIds: ["mathematics", "physics"] };
    await importSavedProgress({ format: "daiyn-ubt-progress", schemaVersion: 3, data: { studyProfile: newProfile } });
    assert.deepEqual((await loadSavedProgress()).studyProfile, newProfile);
  } finally {
    if (originalIndexedDB) Object.defineProperty(globalThis, "indexedDB", originalIndexedDB);
    else delete globalThis.indexedDB;
    if (originalLocalStorage) Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
    else delete globalThis.localStorage;
  }
});

test("study profile stays local and rejects invalid score and subject ids", () => {
  assert.deepEqual(normalizeProgress({ studyProfile: { targetScore: 141, profileSubjectIds: ["law", "law"] } }).studyProfile,
    { targetScore: null, profileSubjectIds: [] });
  assert.deepEqual(normalizeProgress({ studyProfile: { targetScore: 140, profileSubjectIds: ["law", "<invalid>"] } }).studyProfile,
    { targetScore: 140, profileSubjectIds: [] });
});

test("progress schema upgrades saved v2 records without losing history or accepting invalid review data", () => {
  const question = { id: "math-q-1", subjectId: "mathematics", subject: "Математика", topicId: "algebra", topicTitle: "Алгебра", questionType: "single-choice", prompt: "1 + 1?", answers: ["2", "3"], correctIndex: 0, maxPoints: 1 };
  const migrated = normalizeProgress({
    schemaVersion: 2,
    attempts: [{ id: "attempt-1", title: "Бұрынғы тест", date: "2026-12-09", correct: 1, total: 1, percent: 100 }],
    tasks: [{ id: "task-1", date: "2026-12-09", subject: "Математика", minutes: 20, done: true }],
    minutesByDate: { "2026-12-09": 20 },
    reviewItems: [
      { id: "math-q-1", question, dueAt: "2026-12-10", lastReviewedAt: "2026-12-09", repetitions: 0, intervalDays: 1, lastOutcome: "incorrect" },
      { id: "<script>", question, dueAt: "2026-12-10", lastReviewedAt: "2026-12-09", repetitions: 0, intervalDays: 1, lastOutcome: "incorrect" },
    ],
    dailyGoalMinutes: 45,
  });
  assert.equal(migrated.schemaVersion, 3);
  assert.equal(migrated.attempts[0].title, "Бұрынғы тест");
  assert.equal(migrated.tasks[0].done, true);
  assert.equal(migrated.minutesByDate["2026-12-09"], 20);
  assert.equal(migrated.dailyGoalMinutes, 45);
  assert.equal(migrated.reviewItems.length, 1);
  assert.equal(migrated.reviewItems[0].question.prompt, "1 + 1?");
  assert.equal(normalizeProgress({ dailyGoalMinutes: 247 }).dailyGoalMinutes, 30);
});

test("quick practice builds unique 5, 10 and 20 question sets from eligible content", () => {
  const subject = { id: "mathematics", name: "Математика" };
  const questions = Array.from({ length: 24 }, (_, index) => ({
    id: `quick-${index}`, subjectId: "mathematics", topicId: `topic-${index % 4}`, difficulty: ["easy", "medium", "hard"][index % 3],
    questionType: "single-choice", prompt: `Есеп ${index}`, answers: ["1", "2", "3", "4"], correctIndex: index % 4,
    reviewStatus: index < 22 ? "source-verified" : "draft", maxPoints: 1,
  }));
  const bank = { subjectId: "mathematics", topics: [{ id: "topic-0", title: "Тақырып", questions }] };
  for (const count of [5, 10, 20]) {
    const prepared = prepareQuickPracticeQuestions(subject, bank, count, () => 0.37, { includeDevelopmentContent: true });
    assert.equal(prepared.length, count);
    assert.equal(new Set(prepared.map((question) => question.id)).size, count);
    assert.ok(prepared.every((question) => question.reviewStatus !== "draft"));
    assert.ok(prepared.every((question) => question.answers[question.correctIndex] === questions.find((item) => item.id === question.id).answers[questions.find((item) => item.id === question.id).correctIndex]));
  }
  assert.throws(() => prepareQuickPracticeQuestions(subject, bank, 20), RangeError);
  assert.throws(() => prepareQuickPracticeQuestions(subject, bank, 21, Math.random, { includeDevelopmentContent: true }), RangeError);
});

test("favorite questions are bounded, validated snapshots and survive progress normalization", () => {
  const question = { id: "math-q-1", subjectId: "mathematics", subject: "Математика", topicId: "algebra", topicTitle: "Алгебра", questionType: "single-choice", prompt: "1 + 1?", answers: ["2", "3"], correctIndex: 0, maxPoints: 1 };
  const favorites = Array.from({ length: 205 }, (_, index) => ({
    id: `math-q-${index}`, question: { ...question, id: `math-q-${index}`, prompt: `${index} + 1?` }, addedAt: "2026-12-18",
  }));
  favorites.push({ id: "<script>", question: { ...question, id: "<script>" }, addedAt: "2026-12-18" });
  const normalized = normalizeProgress({ favoriteQuestions: favorites });
  assert.equal(normalized.favoriteQuestions.length, 200);
  assert.ok(normalized.favoriteQuestions.every((item) => item.question.id === item.id));
  assert.equal(normalized.favoriteQuestions.some((item) => item.id === "<script>"), false);
  assert.equal(normalized.favoriteQuestions[0].addedAt, "2026-12-18");
});

test("review collection keeps the latest 100 valid question snapshots", () => {
  const reviewItems = Array.from({ length: 101 }, (_, index) => {
    const id = `math-q-${index}`;
    return {
      id,
      question: { id, subjectId: "mathematics", subject: "Математика", topicId: "algebra", topicTitle: "Алгебра", questionType: "single-choice", prompt: `${index} + 1?`, answers: ["1", "2"], correctIndex: 0 },
      dueAt: "2026-12-10",
      lastReviewedAt: "2026-12-09",
      repetitions: 0,
      intervalDays: 1,
      lastOutcome: "incorrect",
    };
  });
  const normalized = normalizeProgress({ reviewItems });
  assert.equal(normalized.reviewItems.length, 100);
  assert.equal(normalized.reviewItems[0].id, "math-q-1");
  assert.equal(normalized.reviewItems.at(-1).id, "math-q-100");
});

test("saved result data is rebuilt from bounded question data, not imported score fields", () => {
  const input = { latestResult: { mode: "combo", title: "Demo", startedAt: 100, endsAt: 200, finished: true, points: "<img src=x>", maxPoints: 1, percent: 100, questions: [{ id: "q", subjectId: "s", subject: "Пән", topicId: "t", topicTitle: "Тақырып", questionType: "single-choice", prompt: "1+1", answers: ["2", "3"], correctIndex: 0, maxPoints: 1 }], answers: { 0: 0 }, scoring: { unanswered: "<svg onload=alert(1)>" } } };
  const safe = normalizeProgress(input).latestResult;
  assert.equal(safe.points, 1);
  assert.equal(safe.scoring.unanswered, 0);
  assert.deepEqual(safe.scoring.answers[0].status, "correct");
});

test("unsafe progress IDs are removed before they reach UI attributes", () => {
  const safe = normalizeProgress({
    tasks: [{ id: "<svg/onload=alert(1)>", date: "2026-12-06", subject: "Math", minutes: 15, done: false }],
    activeTest: { mode: "combo", title: "Demo", startedAt: 100, endsAt: 200, questions: [{ id: "<img>", subjectId: "math", subject: "Math", prompt: "1+1", questionType: "single-choice", answers: ["2", "3"], correctIndex: 0 }] },
  });
  assert.equal(safe.tasks.length, 0);
  assert.equal(safe.activeTest, null);
});

test("progress import rejects impossible calendar dates", () => {
  const safe = normalizeProgress({
    tasks: [{ id: "task-1", date: "2026-02-31", subject: "Математика", minutes: 20, done: false }],
    attempts: [{ id: "attempt-1", title: "Демо", date: "2026-02-31", correct: 1, total: 3, percent: 33 }],
  });
  assert.equal(safe.tasks.length, 0);
  assert.equal(safe.attempts.length, 0);
});

test("progress keeps more than 40 attempts and restores new practice modes", () => {
  const attempts = Array.from({ length: 55 }, (_, index) => ({ id: `attempt-${index}`, title: "Оқу тесті", date: "2026-12-06", correct: 1, total: 1, percent: 100 }));
  const savedQuestion = { id: "question-one", subjectId: "mathematics", subject: "Математика", topicId: "topic-one", topicTitle: "Тақырып", questionType: "single-choice", prompt: "1 + 1?", answers: ["2", "3"], correctIndex: 0, maxPoints: 1, practiceVariant: 2, practiceSlot: 37 };
  const safe = normalizeProgress({
    attempts,
    practiceSeen: { "mathematics:2": [37, 37, 250, -1, "x"], "bad key:2": [1], "mathematics:21": [1] },
    activeTest: { mode: "subject-practice", title: "20 сұрақтық практика", startedAt: 100, endsAt: 200, questions: [savedQuestion], answers: { 0: 0 }, flags: [0] },
    latestResult: { mode: "full-exam", title: "ҰБТ үлгісіндегі оқу симуляциясы", startedAt: 100, endsAt: 200, finished: true, questions: [savedQuestion], answers: { 0: 0 } },
  });
  assert.equal(safe.attempts.length, 55);
  assert.equal(safe.activeTest.mode, "subject-practice");
  assert.deepEqual(safe.activeTest.answers, { 0: 0 });
  assert.deepEqual(safe.activeTest.questions[0].practiceVariant, 2);
  assert.deepEqual(safe.activeTest.questions[0].practiceSlot, 37);
  assert.deepEqual(safe.practiceSeen, { "mathematics:2": [37] });
  assert.equal(Object.hasOwn(safe.activeTest, "flags"), false);
  assert.equal(safe.latestResult.mode, "full-exam");
});

test("question reports persist bounded metadata without student identity", () => {
  const report = { id: "report-1", type: "question-content", reportedAt: new Date().toISOString(), questionId: "math-q-1", version: 2, topicId: "fractions", errorType: "answer-key", description: "Кілтті тексеріп көріңіз.".repeat(100) };
  const normalized = normalizeProgress({ reports: [report] });
  assert.equal(normalized.reports.length, 1);
  assert.equal(normalized.reports[0].questionId, report.questionId);
  assert.equal(normalized.reports[0].version, 2);
  assert.equal(normalized.reports[0].errorType, "answer-key");
  assert.equal(normalized.reports[0].description.length, 500);
  assert.equal(Object.hasOwn(normalized.reports[0], "studentName"), false);
});

test("progress remains readable through localStorage if IndexedDB is unavailable", async () => {
  const originalIndexedDB = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map();
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: undefined });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  } });
  try {
    const progress = { tasks: [{ id: "task-1", date: "2026-12-06", subject: "Математика", minutes: 20, done: true }] };
    assert.equal(await saveSavedProgress(progress), true);
    assert.equal(values.has("daiyn-ubt-progress-v1"), true);
    assert.deepEqual((await loadSavedProgress()).tasks, progress.tasks);
  } finally {
    if (originalIndexedDB) Object.defineProperty(globalThis, "indexedDB", originalIndexedDB);
    else delete globalThis.indexedDB;
    if (originalLocalStorage) Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
    else delete globalThis.localStorage;
  }
});

test("existing IndexedDB progress wins over an older localStorage mirror", async () => {
  const originalIndexedDB = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const mirror = new Map([["daiyn-ubt-progress-v1", JSON.stringify({ tasks: [{ id: "old-task", date: "2026-12-06", subject: "Ескі", minutes: 10, done: true }] })]]);
  const currentProgress = { tasks: [{ id: "current-task", date: "2026-12-07", subject: "Жаңа", minutes: 20, done: true }] };
  const indexedDB = {
    open() {
      const request = {};
      queueMicrotask(() => {
        request.result = {
          objectStoreNames: { contains: () => true },
          transaction: () => ({
            objectStore: () => ({
              get: () => {
                const read = {};
                queueMicrotask(() => {
                  read.result = { id: "student-state", value: currentProgress };
                  read.onsuccess();
                });
                return read;
              },
            }),
          }),
          close() {},
        };
        request.onsuccess();
      });
      return request;
    },
  };
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: indexedDB });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key) => mirror.get(key) ?? null,
    setItem: (key, value) => mirror.set(key, String(value)),
    removeItem: (key) => mirror.delete(key),
  } });
  try {
    const loaded = await loadSavedProgress();
    assert.deepEqual(loaded.tasks, currentProgress.tasks);
    assert.deepEqual(JSON.parse(mirror.get("daiyn-ubt-progress-v1")).tasks, currentProgress.tasks);
  } finally {
    if (originalIndexedDB) Object.defineProperty(globalThis, "indexedDB", originalIndexedDB);
    else delete globalThis.indexedDB;
    if (originalLocalStorage) Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
    else delete globalThis.localStorage;
  }
});

test("new localStorage daily goal wins while IndexedDB supplies the remaining progress", async () => {
  const originalIndexedDB = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  const originalLocalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const mirror = new Map([["daiyn-ubt-progress-v1", JSON.stringify({ dailyGoalMinutes: 45, tasks: [] })]]);
  const currentProgress = { dailyGoalMinutes: 30, tasks: [{ id: "current-task", date: "2026-12-07", subject: "Жаңа", minutes: 20, done: true }] };
  const indexedDB = {
    open() {
      const request = {};
      queueMicrotask(() => {
        request.result = {
          objectStoreNames: { contains: () => true },
          transaction: () => ({
            objectStore: () => ({
              get: () => {
                const read = {};
                queueMicrotask(() => { read.result = { id: "student-state", value: currentProgress }; read.onsuccess(); });
                return read;
              },
            }),
          }),
          close() {},
        };
        request.onsuccess();
      });
      return request;
    },
  };
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: indexedDB });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (key) => mirror.get(key) ?? null,
    setItem: (key, value) => mirror.set(key, String(value)),
    removeItem: (key) => mirror.delete(key),
  } });
  try {
    const loaded = await loadSavedProgress();
    assert.equal(loaded.dailyGoalMinutes, 45);
    assert.deepEqual(loaded.tasks, currentProgress.tasks);
  } finally {
    if (originalIndexedDB) Object.defineProperty(globalThis, "indexedDB", originalIndexedDB);
    else delete globalThis.indexedDB;
    if (originalLocalStorage) Object.defineProperty(globalThis, "localStorage", originalLocalStorage);
    else delete globalThis.localStorage;
  }
});

test("every rendered action has a click handler or an input change handler", async () => {
  const source = await readFile(path.join(root, "site/app.js"), "utf8");
  const renderedActions = new Set([...source.matchAll(/data-action="([a-z-]+)"/g)].map((match) => match[1]));
  const clickActions = new Set([...source.matchAll(/action === "([a-z-]+)"/g)].map((match) => match[1]));
  const changeActions = new Set([...source.matchAll(/matches\('[^']*data-action="([a-z-]+)"/g)].map((match) => match[1]));
  for (const action of renderedActions) {
    assert.ok(clickActions.has(action) || changeActions.has(action), `missing handler for ${action}`);
  }
});

test("every navigation button points to a rendered page", async () => {
  const source = await readFile(path.join(root, "site/app.js"), "utf8");
  const buttons = new Set([...source.matchAll(/data-view="([a-z-]+)"/g)].map((match) => match[1]));
  const viewMap = source.match(/const views = \{([^}]+)\}/)?.[1] || "";
  const pages = new Set([...viewMap.matchAll(/([a-z-]+):\s*[a-zA-Z]+View/g)].map((match) => match[1]));
  for (const view of buttons) assert.ok(pages.has(view), `missing page for ${view}`);
});

test("personal practice respects difficulty, topic and preview eligibility", async () => {
  const subject = { id: "mathematics", name: "Математика" };
  const bank = await json("site/data/questions/mathematics.json");
  const quiz = preparePersonalQuestions(subject, bank, { diagnostic: true, includeDevelopmentContent: true }, () => 0.25);
  assert.equal(quiz.length, 12);
  assert.equal(new Set(quiz.map((item) => item.id)).size, 12);
  assert.ok(new Set(quiz.map((item) => item.topicId)).size > 3);
  for (const [difficulty, count] of Object.entries(difficultyQuotas(12))) {
    assert.equal(quiz.filter((item) => item.difficulty === difficulty).length, count);
  }
  for (const question of quiz.filter((item) => item.questionType.endsWith("single-choice"))) {
    const original = bank.topics.flatMap((topic) => topic.questions).find((item) => item.id === question.id);
    assert.equal(question.answers[question.correctIndex], original.answers[original.correctIndex]);
  }
  const first = quiz[0];
  const focused = preparePersonalQuestions(subject, bank, { topicId: first.topicId, difficulty: first.difficulty, includeDevelopmentContent: true });
  assert.ok(focused.length > 0 && focused.length <= 10);
  assert.ok(focused.every((item) => item.topicId === first.topicId && item.difficulty === first.difficulty));
  assert.throws(() => preparePersonalQuestions(subject, bank), RangeError);
  assert.match(diagnosticLevel({ percent: 0, unanswered: 12 }, 12), /жауап аз/);
  assert.match(diagnosticLevel({ percent: 83, unanswered: 0 }, 12), /меңгерілген/);
});

test("adaptive plan respects exam date, score gap, due items and time already scheduled", () => {
  const subjects = ["a", "b", "c", "d", "e"];
  const progress = {
    ...emptyProgress(),
    studyProfile: { examDate: "2026-12-17", targetScore: 110, profileSubjectIds: ["d", "e"] },
    attempts: [{ mode: "full-exam", date: "2026-12-13", total: 120, points: 80, maxPoints: 140,
      bySubject: subjects.map((subjectId) => ({ subjectId })),
      byTopic: [{ subjectId: "d", topicId: "angles", topic: "Angles", total: 6, points: 2, maxPoints: 6 }] }],
    reviewItems: [{ dueAt: "2026-12-14", question: { subjectId: "d" } }],
    minutesByDate: { "2026-12-14": 10 },
    tasks: [{ date: "2026-12-15", minutes: 20, done: false }],
  };
  const plan = buildAdaptivePlan(progress, "2026-12-14", subjects);
  assert.equal(plan.daysLeft, 3);
  assert.equal(plan.scoreGap, 30);
  assert.deepEqual(plan.days.map(({ date, minutes, action }) => [date, minutes, action]), [
    ["2026-12-14", 20, "review"], ["2026-12-15", 10, "practice"], ["2026-12-16", 30, "practice"],
  ]);
  assert.equal(plan.days[1].topicId, "angles");
  assert.deepEqual(buildAdaptivePlan(progress, "2026-12-17", subjects).days, []);
  assert.equal(buildAdaptivePlan(progress, "2026-12-14", ["a", "b", "c", "d", "f"]).baseline, null);
  assert.equal(normalizeProgress(progress).studyProfile.examDate, "2026-12-17");
  assert.equal(normalizeProgress({ studyProfile: { examDate: "2026-02-30" } }).studyProfile.examDate, null);
  const availability = [0, 25, 15, null, 30, 45, 0];
  progress.studyProfile.weeklyMinutes = availability;
  assert.deepEqual(normalizeProgress(progress).studyProfile.weeklyMinutes, availability);
  assert.equal(normalizeProgress({ studyProfile: { weeklyMinutes: [0, 1, 0, 0, 0, 0, 0] } }).studyProfile.weeklyMinutes, undefined);
  assert.deepEqual(buildAdaptivePlan(progress, "2026-12-14", subjects).days.map(({ date, minutes, action }) => [date, minutes, action]), [
    ["2026-12-15", 5, "review"], ["2026-12-16", 15, "practice"],
  ]);
});

test("weekly and monthly progress distinguish zero scores from absent attempts", () => {
  const attempts = [{ date: "2026-12-14", percent: 0 }, { date: "2026-12-14", percent: 90 }, { date: "2026-11-15", percent: 90 }];
  const week = progressSeries(attempts, { "2026-12-14": 30 }, "2026-12-14", "week");
  assert.equal(week.length, 7);
  assert.equal(week[0].percent, null);
  assert.deepEqual(week.at(-1), { start: "2026-12-14", end: "2026-12-14", minutes: 30, attempts: 2, percent: 45 });
  const month = progressSeries(attempts, {}, "2026-12-14", "month");
  assert.equal(month.length, 6);
  assert.equal(month[0].start, "2026-11-15");
  assert.equal(month[0].percent, 90);
  assert.equal(progressSeries([{ date: "2026-12-14", percent: 0 }], {}, "2026-12-14", "week").at(-1).percent, 0);
});

test("results comparison requires a shared scope, format and score scale", () => {
  const base = { mode: "subject-practice", title: "Математика · 1-нұсқа · 20 сұрақ", total: 20, maxPoints: 20, bySubject: [{ subjectId: "mathematics" }] };
  assert.equal(attemptComparisonKey(base), attemptComparisonKey({ ...base, mode: undefined, title: "Математика · 2-нұсқа · 20 сұрақ" }));
  assert.notEqual(attemptComparisonKey(base), attemptComparisonKey({ ...base, bySubject: [{ subjectId: "physics" }] }));
  assert.notEqual(attemptComparisonKey(base), attemptComparisonKey({ ...base, maxPoints: 30 }));
  assert.notEqual(attemptComparisonKey(base), attemptComparisonKey({ ...base, mode: "personal-practice" }));
});

test("goal progress includes only full exams with the selected five subjects", () => {
  const scope = ["a", "b", "c", "d", "e"];
  const record = { mode: "full-exam", points: 87, maxPoints: 140, total: 120, date: "2026-12-14",
    bySubject: scope.map((subjectId) => ({ subjectId })) };
  const prior = { ...record, mode: undefined, date: "2026-12-12", points: 73 };
  assert.deepEqual(comparableFullExamAttempts([
    prior, { ...record, mode: "diagnostic" }, record, { ...record, points: 142 },
    { ...record, bySubject: [...record.bySubject.slice(0, 4), { subjectId: "x" }] },
  ], scope).map((attempt) => attempt.points), [87, 73]);
  assert.deepEqual(comparableFullExamAttempts([record], scope.slice(0, 3)), []);
});
