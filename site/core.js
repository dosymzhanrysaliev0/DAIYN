export function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function difficultyQuotas(total) {
  if (!Number.isInteger(total) || total < 1) throw new RangeError("Question count must be a positive integer.");
  const ratios = [["easy", 0.5], ["medium", 0.3], ["hard", 0.2]];
  const quotas = Object.fromEntries(ratios.map(([level, ratio]) => [level, Math.floor(total * ratio)]));
  let remaining = total - Object.values(quotas).reduce((sum, count) => sum + count, 0);
  const order = ratios.map(([level, ratio]) => ({ level, remainder: total * ratio - quotas[level] }))
    .sort((left, right) => right.remainder - left.remainder);
  for (let index = 0; index < remaining; index += 1) quotas[order[index].level] += 1;
  return quotas;
}

export function prepareTestQuestions(subjects, subjectDataList, perSubject, random = Math.random) {
  const dataBySubject = new Map(subjectDataList.map((entry) => [entry.subjectId, entry]));
  const picked = [];
  for (const subject of subjects) {
    const data = dataBySubject.get(subject.id);
    if (!data) throw new Error(`Question data is missing for ${subject.id}`);
    const bank = data.topics.flatMap((topic) => topic.questions.map((question) => ({
      ...question,
      topicTitle: topic.title,
      subjectId: subject.id,
      subject: subject.name,
    })));
    if (bank.length < perSubject) {
      throw new RangeError(`${subject.name} пәнінде ${perSubject} сұрақ керек, базаға ${bank.length} ғана қосылған.`);
    }
    picked.push(...shuffle(bank, random).slice(0, perSubject).map((question) => shuffleAnswers(question, random)));
  }
  return shuffle(picked, random);
}

export function gradeQuestion(question, response) {
  if (response === undefined || response === null || (typeof response === "object" && Object.keys(response).length === 0)) {
    return { status: "unanswered", points: 0, maxPoints: question.maxPoints ?? 1 };
  }
  const maxPoints = question.maxPoints ?? 1;
  if (question.questionType === "single-choice" || question.questionType === "context-single-choice") {
    const correct = response === question.correctIndex;
    return { status: correct ? "correct" : "incorrect", points: correct ? maxPoints : 0, maxPoints };
  }
  if (question.questionType === "multiple-select") {
    const correctIndices = new Set(question.correctIndices || []);
    const selectedIndices = new Set(Array.isArray(response) ? response : []);
    const correctSelected = [...selectedIndices].filter((index) => correctIndices.has(index)).length;
    const incorrectSelected = [...selectedIndices].filter((index) => !correctIndices.has(index)).length;
    const count = correctIndices.size;
    let points = 0;
    if (count === 1) {
      if (correctSelected === 1 && incorrectSelected === 0) points = maxPoints;
      else if (correctSelected === 1 && incorrectSelected === 1) points = 1;
    } else if (count === 2) {
      if (correctSelected === 2 && incorrectSelected === 0) points = maxPoints;
      else if (correctSelected >= 1 && incorrectSelected <= 1) points = 1;
    } else if (count === 3) {
      if (correctSelected === 3 && incorrectSelected === 0) points = maxPoints;
      else if (correctSelected >= 2 && incorrectSelected <= 1) points = 1;
    }
    return { status: points === maxPoints ? "correct" : points > 0 ? "partial" : "incorrect", points, maxPoints };
  }
  if (question.questionType === "matching") {
    const pairs = question.pairs || [];
    const matches = response && typeof response === "object" ? response : {};
    const matched = pairs.filter((pair) => matches[pair.leftId] === pair.rightId).length;
    const points = Math.min(matched, maxPoints);
    return { status: points === maxPoints ? "correct" : points > 0 ? "partial" : "incorrect", points, maxPoints };
  }
  throw new TypeError(`Unsupported question type: ${question.questionType}`);
}

function addFlowEdge(graph, from, to, capacity) {
  const forward = { to, reverse: graph[to].length, capacity, initial: capacity };
  const reverse = { to: from, reverse: graph[from].length, capacity: 0, initial: 0 };
  graph[from].push(forward);
  graph[to].push(reverse);
  return forward;
}

function allocateDifficultyTypeCells(candidates, difficultyCounts, typeCounts) {
  const levels = ["easy", "medium", "hard"];
  const activeLevels = levels.filter((level) => (difficultyCounts[level] || 0) > 0);
  const activeTypes = Object.keys(typeCounts || {}).filter((type) => typeCounts[type] > 0);
  const total = activeLevels.reduce((sum, level) => sum + difficultyCounts[level], 0);
  if (!total) return { cells: {}, total: 0 };
  if (activeTypes.reduce((sum, type) => sum + typeCounts[type], 0) !== total) return null;

  const source = 0;
  const levelOffset = 1;
  const typeOffset = levelOffset + activeLevels.length;
  const sink = typeOffset + activeTypes.length;
  const graph = Array.from({ length: sink + 1 }, () => []);
  for (let index = 0; index < activeLevels.length; index += 1) addFlowEdge(graph, source, levelOffset + index, difficultyCounts[activeLevels[index]]);
  for (let index = 0; index < activeTypes.length; index += 1) addFlowEdge(graph, typeOffset + index, sink, typeCounts[activeTypes[index]]);
  const cellEdges = new Map();
  activeLevels.forEach((level, levelIndex) => {
    activeTypes.forEach((type, typeIndex) => {
      const available = candidates.filter((question) => question.difficulty === level && question.questionType === type).length;
      const edge = addFlowEdge(graph, levelOffset + levelIndex, typeOffset + typeIndex, available);
      cellEdges.set(`${level}:${type}`, edge);
    });
  });

  let flow = 0;
  while (true) {
    const parent = Array(graph.length).fill(null);
    const queue = [source];
    for (let cursor = 0; cursor < queue.length && parent[sink] === null; cursor += 1) {
      const node = queue[cursor];
      graph[node].forEach((edge, edgeIndex) => {
        if (edge.capacity > 0 && parent[edge.to] === null && edge.to !== source) {
          parent[edge.to] = { node, edgeIndex };
          queue.push(edge.to);
        }
      });
    }
    if (parent[sink] === null) break;
    let amount = Infinity;
    for (let node = sink; node !== source;) {
      const step = parent[node];
      amount = Math.min(amount, graph[step.node][step.edgeIndex].capacity);
      node = step.node;
    }
    for (let node = sink; node !== source;) {
      const step = parent[node];
      const edge = graph[step.node][step.edgeIndex];
      edge.capacity -= amount;
      graph[node][edge.reverse].capacity += amount;
      node = step.node;
    }
    flow += amount;
  }
  if (flow !== total) return null;
  const cells = {};
  for (const level of activeLevels) cells[level] = {};
  for (const level of activeLevels) for (const type of activeTypes) {
    const edge = cellEdges.get(`${level}:${type}`);
    const count = edge.initial - edge.capacity;
    if (count) cells[level][type] = count;
  }
  return { cells, total };
}

function balancedTopicSelection(candidates, count, random) {
  if (count <= 0) return [];
  const topics = new Map();
  for (const question of candidates) {
    const key = question.topicId || "untagged";
    if (!topics.has(key)) topics.set(key, []);
    topics.get(key).push(question);
  }
  const keys = shuffle([...topics.keys()], random);
  for (const key of keys) topics.set(key, shuffle(topics.get(key), random));
  const selected = [];
  while (selected.length < count) {
    let added = false;
    for (const key of keys) {
      const next = topics.get(key).pop();
      if (next) { selected.push(next); added = true; }
      if (selected.length === count) break;
    }
    if (!added) throw new RangeError("Жеткілікті мақұлданған сұрақ жоқ.");
  }
  return selected;
}

function contextSets(candidates, questionType, size, random) {
  const grouped = new Map();
  for (const question of candidates) {
    if (question.questionType !== questionType || !question.contextId) continue;
    if (!grouped.has(question.contextId)) grouped.set(question.contextId, []);
    grouped.get(question.contextId).push(question);
  }
  return shuffle([...grouped.values()].filter((group) => group.length === size && group.every((question) => question.context === group[0].context)), random);
}

function chooseContextGroups(candidates, plan, difficultyCounts, typeCounts, random) {
  const standalone = candidates.filter((question) => question.questionType !== "context-single-choice");
  const groups = (plan.contextGroups || []).map((item) => ({
    ...item,
    options: contextSets(candidates, item.questionType, item.size, random),
  }));
  if (groups.some((item) => item.options.length < item.sets)) return null;

  function search(index, chosen, usedIds, remainingDifficulties, remainingTypes) {
    if (index === groups.length) {
      const allocation = allocateDifficultyTypeCells(standalone, remainingDifficulties, remainingTypes);
      return allocation ? { chosen, allocation, standalone } : null;
    }
    const groupPlan = groups[index];
    function pickSets(start, sets) {
      if (sets.length === groupPlan.sets) {
        const selected = sets.flat();
        const nextDifficulties = { ...remainingDifficulties };
        const nextTypes = { ...remainingTypes };
        for (const question of selected) {
          nextDifficulties[question.difficulty] = (nextDifficulties[question.difficulty] || 0) - 1;
          nextTypes[question.questionType] = (nextTypes[question.questionType] || 0) - 1;
        }
        if (Object.values(nextDifficulties).some((value) => value < 0) || Object.values(nextTypes).some((value) => value < 0)) return null;
        const nextIds = new Set(usedIds);
        for (const question of selected) {
          if (nextIds.has(question.id)) return null;
          nextIds.add(question.id);
        }
        return search(index + 1, [...chosen, ...sets], nextIds, nextDifficulties, nextTypes);
      }
      for (let optionIndex = start; optionIndex <= groupPlan.options.length - (groupPlan.sets - sets.length); optionIndex += 1) {
        const option = groupPlan.options[optionIndex];
        if (option.some((question) => usedIds.has(question.id))) continue;
        const found = pickSets(optionIndex + 1, [...sets, option]);
        if (found) return found;
      }
      return null;
    }
    return pickSets(0, []);
  }
  return search(0, [], new Set(), difficultyCounts, typeCounts || {});
}

function withSubjectDetails(subject, bank) {
  const topicNames = new Map(bank.topics.map((topic) => [topic.id, topic.title]));
  return (bank.topics || []).flatMap((topic) => topic.questions.map((question) => ({
    ...question,
    topicTitle: topicNames.get(question.topicId) || topic.title,
    subjectId: subject.id,
    subject: subject.name,
  })));
}

export function getMatchingOptions(question) {
  return question.matchOptions?.length ? question.matchOptions : [...new Map(question.pairs.map((pair) => [pair.rightId, { id: pair.rightId, text: pair.right }])).values()];
}

function shuffleAnswers(question, random) {
  if (question.questionType === "matching") {
    return { ...question, matchOptions: shuffle(getMatchingOptions(question), random) };
  }
  const order = shuffle(question.answers.map((text, originalIndex) => ({ text, originalIndex })), random);
  const answers = order.map((answer) => answer.text);
  if (question.questionType === "multiple-select") {
    const correctIndices = order.flatMap((answer, index) => question.correctIndices.includes(answer.originalIndex) ? [index] : []);
    return { ...question, answers, correctIndices };
  }
  return { ...question, answers, correctIndex: order.findIndex((answer) => answer.originalIndex === question.correctIndex) };
}

export function prepareSubjectQuestions(subject, bank, plan, random = Math.random, { includeSourceVerified = false, answerOptionCounts = {} } = {}) {
  const count = plan.questionCount;
  const difficultyCounts = plan.difficulty || difficultyQuotas(count);
  const typeCounts = plan.questionTypes || {};
  if (Object.values(difficultyCounts).reduce((sum, value) => sum + value, 0) !== count) throw new RangeError("Difficulty quotas do not match question count.");
  if (Object.values(typeCounts).reduce((sum, value) => sum + value, 0) !== count) throw new RangeError("Question type quotas do not match question count.");
  const eligible = eligiblePracticeStatuses(includeSourceVerified);
  const all = withSubjectDetails(subject, bank);
  const candidates = all.filter((question) => {
    if (!eligible.has(question.reviewStatus)) return false;
    const requiredOptions = answerOptionCounts[question.questionType];
    if (requiredOptions === undefined) return true;
    const options = question.questionType === "matching" ? getMatchingOptions(question) : question.answers;
    return options?.length === requiredOptions;
  });
  const grouped = chooseContextGroups(candidates, plan, difficultyCounts, typeCounts, random);
  if (!grouped) {
    const status = includeSourceVerified ? "дереккөзі тексерілген немесе мақұлданған" : "мақұлданған";
    throw new RangeError(`${subject.name}: ${count} ${status} сұрақ керек. Қордағы ${candidates.length} сұрақ тапсырма түрі, қиындық және мәнмәтін талаптарын бірге толтырмайды.`);
  }
  const standalone = [];
  for (const [difficulty, typeCells] of Object.entries(grouped.allocation.cells)) {
    for (const [questionType, amount] of Object.entries(typeCells)) {
      const pool = grouped.standalone.filter((question) => question.difficulty === difficulty && question.questionType === questionType);
      standalone.push(...balancedTopicSelection(pool, amount, random));
    }
  }
  const questions = shuffle([...grouped.chosen, ...standalone.map((question) => [question])], random).flat().map((question) => shuffleAnswers(question, random));
  if (questions.length !== count || new Set(questions.map((question) => question.id)).size !== count) throw new RangeError(`${subject.name}: жоспарға сай бірегей сұрақ таңдалмады.`);
  if (Number.isInteger(plan.maxPoints) && questions.reduce((sum, question) => sum + question.maxPoints, 0) !== plan.maxPoints) throw new RangeError(`${subject.name}: таңдалған сұрақтардың ең жоғары ұпайы күтілген ${plan.maxPoints} ұпайға сәйкес емес.`);
  return questions;
}

export function fullExamSubjectReadiness(subject, bank, plan, options) {
  try {
    prepareSubjectQuestions(subject, bank, plan, () => 0.5, options);
    return { ready: true };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    return { ready: false, reason: error.message };
  }
}

export const PRACTICE_VARIANT_COUNT = 20;
export const MAX_PRACTICE_VARIANT = PRACTICE_VARIANT_COUNT;
export const PRACTICE_POOL_SIZE = 250;
export const PRACTICE_POOL_COMPOSITION = Object.freeze({ easy: 125, medium: 75, hard: 50 });

export function aggregateTopicPerformance(attempts) {
  const topics = new Map();
  for (const attempt of attempts || []) {
    for (const item of attempt.byTopic || []) {
      if (!item.topicId || !Number.isFinite(item.maxPoints) || item.maxPoints <= 0) continue;
      const key = `${item.subjectId || item.subject}:${item.topicId}`;
      const current = topics.get(key) || {
        subjectId: item.subjectId || "",
        subject: item.subject || "",
        topicId: item.topicId,
        topic: item.topic || item.topicId,
        points: 0,
        maxPoints: 0,
        questions: 0,
        attempts: 0,
      };
      current.points += Number(item.points) || 0;
      current.maxPoints += item.maxPoints;
      current.questions += Number(item.total) || 0;
      current.attempts += 1;
      topics.set(key, current);
    }
  }
  return [...topics.values()].map((item) => ({
    ...item,
    percent: Math.round(item.points / item.maxPoints * 100),
  }));
}

export function getWeakTopics(attempts, minimumQuestions = 3, thresholdPercent = 65) {
  return aggregateTopicPerformance(attempts?.filter((attempt) => attempt.mode !== "review"))
    .filter((topic) => topic.questions >= minimumQuestions && topic.percent < thresholdPercent)
    .sort((left, right) => left.percent - right.percent || right.questions - left.questions);
}

function addDays(dateKey, days) {
  const date = new Date(`${dateKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function comparableFullExamAttempts(attempts, subjectIds, maxExamPoints = 140) {
  const scope = new Set(subjectIds);
  if (scope.size !== 5) return [];
  return attempts.filter((attempt) => {
    if ((attempt.mode && attempt.mode !== "full-exam") || attempt.maxPoints !== maxExamPoints || attempt.total !== 120
      || !Number.isInteger(attempt.points) || attempt.points < 0 || attempt.points > maxExamPoints) return false;
    const recorded = new Set(attempt.bySubject?.map((subject) => subject.subjectId));
    return recorded.size === scope.size && [...recorded].every((id) => scope.has(id));
  }).sort((a, b) => b.date.localeCompare(a.date));
}

export function buildAdaptivePlan(progress, today, subjectIds, maxExamPoints = 140) {
  const { examDate, targetScore, weeklyMinutes } = progress.studyProfile;
  const daysLeft = examDate ? Math.round((Date.parse(examDate) - Date.parse(today)) / 86_400_000) : null;
  const scope = new Set(subjectIds);
  const baseline = comparableFullExamAttempts(progress.attempts, subjectIds, maxExamPoints)[0]?.points ?? null;
  const scoreGap = baseline === null || targetScore === null ? null : Math.max(0, targetScore - baseline);
  const learningAttempts = progress.attempts.filter((attempt) => attempt.mode !== "review");
  const weak = getWeakTopics(learningAttempts).filter((topic) => scope.has(topic.subjectId));
  const topicPerformance = aggregateTopicPerformance(learningAttempts);
  const sampledCount = (id) => topicPerformance.filter((topic) => topic.subjectId === id).reduce((sum, topic) => sum + topic.questions, 0);
  const leastPracticed = [...subjectIds].sort((left, right) => sampledCount(left) - sampledCount(right));
  const horizon = daysLeft === null ? 7 : Math.max(0, Math.min(7, daysLeft));
  const close = daysLeft !== null && daysLeft <= 14;
  const block = close || scoreGap >= 20 ? 30 : 20;
  const days = [];
  let reviewPlanned = false;
  let practiceDay = 0;
  for (let offset = 0; offset < horizon; offset += 1) {
    const date = addDays(today, offset);
    const pendingMinutes = progress.tasks.filter((item) => item.date === date && !item.done).reduce((sum, item) => sum + item.minutes, 0);
    const weekday = (new Date(date).getUTCDay() + 6) % 7;
    const budget = weeklyMinutes?.[weekday] ?? progress.dailyGoalMinutes;
    const minutes = Math.max(0, Math.min(block, budget - (progress.minutesByDate[date] || 0) - pendingMinutes));
    if (!minutes) continue;
    if (!reviewPlanned && progress.reviewItems.some((item) => item.dueAt <= date)) {
      days.push({ date, minutes, action: "review" });
      reviewPlanned = true;
      continue;
    }
    const topic = weak.length ? weak[practiceDay % weak.length] : null;
    const subjectId = topic?.subjectId || leastPracticed[practiceDay % leastPracticed.length];
    if (subjectId) days.push({ date, minutes, action: topic ? "practice" : "diagnostic", subjectId, topicId: topic?.topicId, topic: topic?.topic });
    practiceDay += 1;
  }
  return { daysLeft, baseline, scoreGap, days };
}

export function progressSeries(attempts, minutesByDate, today, range) {
  const span = range === "month" ? 30 : 7;
  const step = range === "month" ? 5 : 1;
  const first = addDays(today, 1 - span);
  const days = Array.from({ length: span }, (_, offset) => addDays(first, offset));
  const buckets = days.filter((_, index) => index % step === 0).map((start, index) => ({
    start, end: days[index * step + step - 1], minutes: 0, attempts: 0, percentSum: 0,
  }));
  const byDay = new Map(days.map((date, index) => [date, buckets[Math.floor(index / step)]]));
  for (const [date, bucket] of byDay) bucket.minutes += minutesByDate[date] || 0;
  for (const attempt of attempts) {
    const bucket = byDay.get(attempt.date);
    if (!bucket || !Number.isFinite(attempt.percent)) continue;
    bucket.attempts += 1;
    bucket.percentSum += attempt.percent;
  }
  return buckets.map(({ percentSum, ...bucket }) => ({
    ...bucket, percent: bucket.attempts ? Math.round(percentSum / bucket.attempts) : null,
  }));
}

export function attemptComparisonKey(attempt) {
  const mode = attempt.mode || (attempt.total === 120 && attempt.maxPoints === 140 ? "full-exam"
    : / · [0-9]+-нұсқа · 20 сұрақ$/.test(attempt.title) ? "subject-practice" : "legacy");
  const ids = [...new Set((attempt.bySubject || []).map((item) => item.subjectId).filter(Boolean))].sort();
  const scope = ids.length && ["subject-practice", "full-exam"].includes(mode) ? ids : attempt.title;
  return JSON.stringify([mode, scope, attempt.total, attempt.maxPoints || attempt.total]);
}

export function scheduleSpacedReview(item, correct, reviewedAt) {
  const repetitions = correct ? Math.min(10, (item.repetitions || 0) + 1) : 0;
  const intervals = [1, 3, 7, 14, 30];
  const intervalDays = correct ? intervals[Math.min(repetitions, intervals.length - 1)] : 1;
  return {
    ...item,
    repetitions,
    intervalDays,
    dueAt: addDays(reviewedAt, intervalDays),
    lastReviewedAt: reviewedAt,
    lastOutcome: correct ? "correct" : "incorrect",
  };
}

export function resolvePracticeMode(manifest) {
  const buildMode = manifest?.buildMode;
  if (buildMode === "source-preview" || buildMode === "private-preview") return "development";
  if (manifest?.privatePreview === true) return "development";
  return "public";
}

export function isPrivateExamPreview(manifest) {
  return manifest?.buildMode === "private-preview" && manifest.privatePreview === true;
}

const APPROVED_PRACTICE_STATUSES = new Set(["approved"]);
const LOCAL_PRACTICE_STATUSES = new Set(["approved", "source-verified"]);

function eligiblePracticeStatuses(includeDevelopmentContent = false) {
  return includeDevelopmentContent ? LOCAL_PRACTICE_STATUSES : APPROVED_PRACTICE_STATUSES;
}

export function preparePersonalQuestions(subject, bank, { diagnostic = false, topicId = "", difficulty = "", includeDevelopmentContent = false } = {}, random = Math.random) {
  const statuses = eligiblePracticeStatuses(includeDevelopmentContent);
  const ids = new Set();
  const prompts = new Set();
  const candidates = withSubjectDetails(subject, bank).filter((question) => {
    const prompt = normalizePrompt(question.prompt);
    if (!statuses.has(question.reviewStatus) || !question.id || !prompt || ids.has(question.id) || prompts.has(prompt)
      || (topicId && question.topicId !== topicId) || (difficulty && question.difficulty !== difficulty)) return false;
    ids.add(question.id);
    prompts.add(prompt);
    return true;
  });
  if (!candidates.length) throw new RangeError("Бұл тақырып пен деңгейге жарамды сұрақ табылмады.");
  if (!diagnostic) {
    return balancedTopicSelection(candidates, Math.min(10, candidates.length), random).map((question) => shuffleAnswers(question, random));
  }
  const levels = Object.entries(difficultyQuotas(12)).map(([level, quota]) => {
    const group = candidates.filter((question) => question.difficulty === level);
    if (group.length < quota) throw new RangeError("Диагностикаға әр деңгейден жеткілікті сұрақ әзірге жоқ.");
    return { group: shuffle(group, random), quota };
  });
  const topicCounts = new Map();
  const selected = [];
  for (const { group, quota } of levels) {
    for (let index = 0; index < quota; index += 1) {
      group.sort((a, b) => (topicCounts.get(a.topicId) || 0) - (topicCounts.get(b.topicId) || 0));
      const question = group.shift();
      selected.push(question);
      topicCounts.set(question.topicId, (topicCounts.get(question.topicId) || 0) + 1);
    }
  }
  return shuffle(selected, random).map((question) => shuffleAnswers(question, random));
}

export function prepareQuickPracticeQuestions(subject, bank, questionCount, random = Math.random, { includeDevelopmentContent = false, topicId = "", difficulty = "", weakTopicIds = [] } = {}) {
  if (!Number.isInteger(questionCount) || questionCount < 1 || questionCount > 20) {
    throw new RangeError("Жылдам жаттығу саны 1–20 аралығында болуы керек.");
  }
  const statuses = eligiblePracticeStatuses(includeDevelopmentContent);
  const ids = new Set();
  const prompts = new Set();
  const candidates = withSubjectDetails(subject, bank).filter((question) => {
    const prompt = normalizePrompt(question.prompt);
    if (!statuses.has(question.reviewStatus) || !question.id || !prompt || ids.has(question.id) || prompts.has(prompt)
      || (topicId && question.topicId !== topicId) || (difficulty && question.difficulty !== difficulty)) return false;
    ids.add(question.id);
    prompts.add(prompt);
    return true;
  });
  if (candidates.length < questionCount) {
    throw new RangeError(`${subject.name}: жылдам жаттығуға ${questionCount} жарамды сұрақ жетпейді.`);
  }
  const weak = new Set(weakTopicIds);
  const prioritized = weak.size
    ? [...candidates.filter((question) => weak.has(question.topicId)), ...candidates.filter((question) => !weak.has(question.topicId))]
    : candidates;
  const selected = balancedTopicSelection(prioritized, questionCount, random);
  return shuffle(selected, random).map((question) => shuffleAnswers(question, random));
}

export function diagnosticLevel(score, questionCount) {
  if (questionCount - score.unanswered < Math.ceil(questionCount / 2)) return "Деңгейді бағалауға жауап аз";
  if (score.percent >= 80) return "Осы іріктеменің басым бөлігі меңгерілген";
  if (score.percent >= 60) return "Білімді бекіту қажет";
  return "Негізгі тақырыптарды қайталау қажет";
}

export function getPracticeVariantCounts(bank, { includeDevelopmentContent = false } = {}) {
  const eligible = eligiblePracticeStatuses(includeDevelopmentContent);
  const all = (bank.topics || []).flatMap((topic) => topic.questions || []);
  const minimum = difficultyQuotas(20);
  return Array.from({ length: PRACTICE_VARIANT_COUNT }, (_, index) => index + 1).map((variant) => {
    const questions = all.filter((question) => question.practiceVariant === variant && eligible.has(question.reviewStatus));
    const levels = { easy: 0, medium: 0, hard: 0 };
    for (const question of questions) if (Object.hasOwn(levels, question.difficulty)) levels[question.difficulty] += 1;
    const unique = questions.length >= 20
      && new Set(questions.map((question) => question.id)).size === questions.length
      && findDuplicatePrompts(questions).length === 0;
    const ready = unique
      && Object.entries(minimum).every(([level, amount]) => levels[level] >= amount);
    const complete = unique
      && questions.length === PRACTICE_POOL_SIZE
      && Object.entries(PRACTICE_POOL_COMPOSITION).every(([level, amount]) => levels[level] === amount);
    return {
      variant,
      questionCount: questions.length,
      targetPoolSize: PRACTICE_POOL_SIZE,
      remaining: Math.max(0, PRACTICE_POOL_SIZE - questions.length),
      levels,
      ready,
      complete,
    };
  });
}

export function preparePracticeQuestions(subject, bank, questionCount, random = Math.random, options = {}) {
  if (questionCount !== 20) throw new RangeError("Бір пәндік тест дәл 20 сұрақтан тұрады.");
  const required = difficultyQuotas(20);
  const statuses = eligiblePracticeStatuses(options.includeDevelopmentContent === true);
  const seenIds = new Set();
  const seenPrompts = new Set();
  const topics = (bank.topics || []).map((topic) => ({
    ...topic,
    questions: (topic.questions || []).filter((question) => {
      if (!statuses.has(question.reviewStatus) || !question.id || seenIds.has(question.id)) return false;
      if (Number.isInteger(options.variant) && question.practiceVariant !== options.variant) return false;
      const promptKey = normalizePrompt(question.prompt);
      if (!promptKey || seenPrompts.has(promptKey)) return false;
      seenIds.add(question.id);
      seenPrompts.add(promptKey);
      return true;
    }),
  }));
  const eligible = topics.flatMap((topic) => topic.questions);
  if (eligible.length < 20) throw new RangeError(`${subject.name}: осы нұсқаға 20 бірегей, жарамды сұрақ қажет.`);
  for (const [level, amount] of Object.entries(required)) {
    if (eligible.filter((question) => question.difficulty === level).length < amount) {
      throw new RangeError(`${subject.name}: бұл нұсқада ${amount} ${level} деңгейіндегі сұрақ болуы керек.`);
    }
  }
  const candidates = withSubjectDetails(subject, { ...bank, topics });
  const remembered = new Set(options.seenQuestionIds || []);
  const selectLevel = (level, amount) => {
    const levelPool = candidates.filter((question) => question.difficulty === level);
    const unseen = levelPool.filter((question) => !remembered.has(question.id));
    const seen = levelPool.filter((question) => remembered.has(question.id));
    if (unseen.length >= amount) return balancedTopicSelection(unseen, amount, random);
    return [
      ...balancedTopicSelection(unseen, unseen.length, random),
      ...balancedTopicSelection(seen, amount - unseen.length, random),
    ];
  };
  const selected = Object.entries(required).flatMap(([level, amount]) => selectLevel(level, amount));
  if (selected.length !== 20 || !isValidPracticeSelection(subject, bank, selected, options)) {
    throw new RangeError(`${subject.name}: тестке 20 бірегей, талапқа сай сұрақ таңдалмады.`);
  }
  return shuffle(selected, random).map((question) => shuffleAnswers(question, random));
}

export function isValidPracticeSelection(subject, bank, questions, options = {}) {
  if (!Array.isArray(questions) || questions.length !== 20) return false;
  if (new Set(questions.map((question) => question.id)).size !== 20 || findDuplicatePrompts(questions).length > 0) return false;
  const statuses = eligiblePracticeStatuses(options.includeDevelopmentContent === true);
  const approvedById = new Map((bank.topics || []).flatMap((topic) => topic.questions || [])
    .filter((question) => statuses.has(question.reviewStatus) && question.id
      && (!Number.isInteger(options.variant) || question.practiceVariant === options.variant))
    .map((question) => [question.id, question]));
  const expected = difficultyQuotas(20);
  const counts = { easy: 0, medium: 0, hard: 0 };
  for (const question of questions) {
    const source = approvedById.get(question.id);
    if (!source || normalizePrompt(source.prompt) !== normalizePrompt(question.prompt)
      || source.difficulty !== question.difficulty || source.questionType !== question.questionType
      || (question.subjectId && question.subjectId !== subject.id)) return false;
    if (!(question.difficulty in counts)) return false;
    counts[question.difficulty] += 1;
  }
  return Object.keys(expected).every((level) => counts[level] === expected[level]);
}

export function validateExamConfiguration(examConfig, subjects) {
  const errors = [];
  const subjectIds = new Set((subjects || []).map((subject) => typeof subject === "string" ? subject : subject?.id).filter(Boolean));
  if (examConfig?.totalQuestions !== 120) errors.push("ҰБТ толық үлгісі 120 тапсырма болуы керек.");
  if (examConfig?.maxPoints !== 140) errors.push("ҰБТ толық үлгісі 140 балл болуы керек.");
  if (examConfig?.durationSeconds !== 14_400) errors.push("ҰБТ толық үлгісінің уақыты 240 минут болуы керек.");
  const optionCounts = examConfig?.answerOptionCounts;
  if (optionCounts?.["single-choice"] !== 4 || optionCounts?.["context-single-choice"] !== 4 || optionCounts?.matching !== 4 || optionCounts?.["multiple-select"] !== 6) errors.push("ҰБТ тапсырмаларының жауап нұсқалары ресми пішімге сәйкес емес.");

  const mandatoryIds = examConfig?.mandatorySubjectIds;
  if (!Array.isArray(mandatoryIds) || mandatoryIds.length !== 3 || new Set(mandatoryIds).size !== 3
    || mandatoryIds.some((id) => !subjectIds.has(id))) {
    errors.push("ҰБТ үлгісінде үш жарамды міндетті пән болуы керек.");
  }
  const profileCombos = examConfig?.profileCombos;
  if (!Array.isArray(profileCombos) || profileCombos.length === 0) {
    errors.push("Бейіндік пән комбинациялары көрсетілмеген.");
  } else {
    const seenCombos = new Set();
    for (const pair of profileCombos) {
      if (!Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1]
        || pair.some((id) => !subjectIds.has(id))
        || mandatoryIds?.some((id) => pair.includes(id))) {
        errors.push("Бейіндік пән жұбы жарамсыз.");
        continue;
      }
      const key = pair.join(":");
      if (seenCombos.has(key)) errors.push(`Бейіндік пән жұбы қайталанады: ${pair.join(" + ")}.`);
      seenCombos.add(key);
    }
  }

  const validatePlan = (subjectId, plan) => {
    if (!plan || !Number.isInteger(plan.questionCount) || plan.questionCount < 1
      || !Number.isInteger(plan.maxPoints) || plan.maxPoints < 1) {
      errors.push(`${subjectId}: пән жоспарының сұрақ/ұпай шегі жарамсыз.`);
      return;
    }
    if (Number.isInteger(plan.minPoints) && (plan.minPoints < 0 || plan.minPoints > plan.maxPoints)) {
      errors.push(`${subjectId}: ең төменгі балл шегі жарамсыз.`);
    }
    const difficultyTotal = Object.values(plan.difficulty || {}).reduce((sum, amount) => sum + amount, 0);
    const typeEntries = Object.entries(plan.questionTypes || {});
    const questionTotal = typeEntries.reduce((sum, [, amount]) => sum + amount, 0);
    if (difficultyTotal !== plan.questionCount) errors.push(`${subjectId}: күрделілік квотасы ${plan.questionCount} тапсырмаға сәйкес емес.`);
    if (questionTotal !== plan.questionCount || typeEntries.some(([, amount]) => !Number.isInteger(amount) || amount < 0)) {
      errors.push(`${subjectId}: тапсырма түрлерінің квотасы ${plan.questionCount} тапсырмаға сәйкес емес.`);
    }
    const pointTotal = typeEntries.reduce((sum, [type, amount]) => {
      const defaultPoints = type === "matching" || type === "multiple-select" ? 2 : 1;
      const points = plan.pointValues?.[type] ?? defaultPoints;
      return sum + (Number.isInteger(points) && points > 0 ? amount * points : 0);
    }, 0);
    if (pointTotal !== plan.maxPoints) errors.push(`${subjectId}: ең жоғары ұпай тапсырма түрлерінің қосындысына сәйкес емес.`);

    const groupedTypes = new Map();
    for (const group of plan.contextGroups || []) {
      if (!typeEntries.some(([type]) => type === group.questionType)
        || !Number.isInteger(group.size) || group.size < 1
        || !Number.isInteger(group.sets) || group.sets < 1) {
        errors.push(`${subjectId}: контекст тобының жоспары жарамсыз.`);
        continue;
      }
      groupedTypes.set(group.questionType, (groupedTypes.get(group.questionType) || 0) + group.size * group.sets);
    }
    if ((groupedTypes.get("context-single-choice") || 0) !== (plan.questionTypes?.["context-single-choice"] || 0)) {
      errors.push(`${subjectId}: контекст топтары квотаға сәйкес емес.`);
    }
  };

  const plans = examConfig?.subjectBlueprints || {};
  for (const id of mandatoryIds || []) validatePlan(id, plans[id]);
  validatePlan("бейіндік пәндер", examConfig?.profileSubject);

  const plannedQuestions = mandatoryIds?.reduce((sum, id) => sum + (plans[id]?.questionCount || 0), 0)
    + 2 * (examConfig?.profileSubject?.questionCount || 0);
  const plannedPoints = mandatoryIds?.reduce((sum, id) => sum + (plans[id]?.maxPoints || 0), 0)
    + 2 * (examConfig?.profileSubject?.maxPoints || 0);
  if (plannedQuestions !== examConfig?.totalQuestions) errors.push("Пән жоспарларының сұрақ саны 120-ға тең емес.");
  if (plannedPoints !== examConfig?.maxPoints) errors.push("Пән жоспарларының ұпай саны 140-қа тең емес.");
  return errors;
}

export function prepareFullExamQuestions(subjects, banksBySubject, examConfig, profileSubjectIds, random = Math.random, options = {}) {
  if (!Array.isArray(profileSubjectIds) || profileSubjectIds.length !== 2) throw new RangeError("ҰБТ үлгісіне екі бейіндік пән қажет.");
  const unknownCombo = !Array.isArray(examConfig?.profileCombos)
    || !examConfig.profileCombos.some((pair) => pair[0] === profileSubjectIds[0] && pair[1] === profileSubjectIds[1]);
  if (unknownCombo) throw new RangeError("Бұл бейіндік пән жұбы ресми тізімнен табылмады.");
  const subjectIds = [...examConfig.mandatorySubjectIds, ...profileSubjectIds];
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const questions = [];
  for (const id of subjectIds) {
    const subject = subjectById.get(id);
    const bank = banksBySubject[id];
    const plan = examConfig.subjectBlueprints?.[id] || examConfig.profileSubject;
    if (!subject || !bank || !plan) throw new RangeError(`Толық тест жоспары табылмады: ${id}.`);
    questions.push(...prepareSubjectQuestions(subject, bank, plan, random, { ...options, answerOptionCounts: examConfig.answerOptionCounts }));
  }
  const maxPoints = questions.reduce((sum, question) => sum + question.maxPoints, 0);
  if (questions.length !== examConfig.totalQuestions || maxPoints !== examConfig.maxPoints || new Set(questions.map((question) => question.id)).size !== questions.length) throw new RangeError("ҰБТ үлгісіндегі тесттің сұрақ/ұпай саны немесе сұрақтарының бірегейлігі жоспарға сәйкес емес.");
  return questions;
}

export function scoreTest(questions, responses) {
  const bySubject = new Map();
  const byTopic = new Map();
  const answers = questions.map((question, index) => {
    const result = gradeQuestion(question, responses[index]);
    const subjectKey = question.subjectId || question.subject;
    const topicKey = `${subjectKey}:${question.topicId || "untagged"}`;
    const subject = bySubject.get(subjectKey) || { subjectId: subjectKey, subject: question.subject, correct: 0, partial: 0, incorrect: 0, unanswered: 0, points: 0, maxPoints: 0, total: 0 };
    const topic = byTopic.get(topicKey) || { subjectId: subjectKey, subject: question.subject, topicId: question.topicId || "untagged", topic: question.topicTitle || question.topicId || "Тақырып көрсетілмеген", correct: 0, partial: 0, incorrect: 0, unanswered: 0, points: 0, maxPoints: 0, total: 0 };
    subject[result.status] += 1; subject.points += result.points; subject.maxPoints += result.maxPoints; subject.total += 1;
    topic[result.status] += 1; topic.points += result.points; topic.maxPoints += result.maxPoints; topic.total += 1;
    bySubject.set(subjectKey, subject); byTopic.set(topicKey, topic);
    return { questionId: question.id, ...result };
  });
  const points = answers.reduce((sum, answer) => sum + answer.points, 0);
  const maxPoints = answers.reduce((sum, answer) => sum + answer.maxPoints, 0);
  return {
    points,
    maxPoints,
    percent: maxPoints ? Math.round(points / maxPoints * 100) : 0,
    correct: answers.filter((answer) => answer.status === "correct").length,
    partial: answers.filter((answer) => answer.status === "partial").length,
    incorrect: answers.filter((answer) => answer.status === "incorrect").length,
    unanswered: answers.filter((answer) => answer.status === "unanswered").length,
    answers,
    bySubject: [...bySubject.values()],
    byTopic: [...byTopic.values()],
  };
}

export function normalizePrompt(prompt) {
  return String(prompt).normalize("NFKC").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

export function findDuplicatePrompts(questions) {
  const seen = new Map();
  const duplicates = [];
  for (const question of questions) {
    const key = normalizePrompt(question.prompt);
    if (!key) continue;
    if (seen.has(key)) duplicates.push({ firstId: seen.get(key), duplicateId: question.id, prompt: question.prompt });
    else seen.set(key, question.id);
  }
  return duplicates;
}

export function findAnswerPositionImbalances(questions, { minimumSampleSize = 20, maxPositionShare = 0.5 } = {}) {
  if (!Number.isInteger(minimumSampleSize) || minimumSampleSize < 1 || !Number.isFinite(maxPositionShare) || maxPositionShare <= 0 || maxPositionShare > 1) {
    throw new RangeError("Answer-position thresholds are invalid.");
  }
  const eligibleStatuses = new Set(["auto-validated", "source-verified", "reviewed", "approved"]);
  const groups = new Map();
  for (const question of questions) {
    if (!eligibleStatuses.has(question.reviewStatus) || !["single-choice", "context-single-choice"].includes(question.questionType)) continue;
    const answerCount = Array.isArray(question.answers) ? question.answers.length : 0;
    if (!Number.isInteger(question.correctIndex) || answerCount < 2 || question.correctIndex < 0 || question.correctIndex >= answerCount) continue;
    const key = `${question.subjectId}:${question.questionType}:${answerCount}`;
    if (!groups.has(key)) groups.set(key, { subjectId: question.subjectId, questionType: question.questionType, answerCount, counts: Array(answerCount).fill(0), total: 0 });
    const group = groups.get(key);
    group.counts[question.correctIndex] += 1;
    group.total += 1;
  }
  return [...groups.values()].filter((group) => group.total >= minimumSampleSize).flatMap((group) => {
    const maxShare = Math.max(...group.counts) / group.total;
    const missingPositions = group.counts.flatMap((count, index) => count === 0 ? [index] : []);
    if (maxShare <= maxPositionShare && missingPositions.length === 0) return [];
    return [{
      subjectId: group.subjectId,
      questionType: group.questionType,
      answerCount: group.answerCount,
      total: group.total,
      counts: group.counts,
      maxShare,
      missingPositions,
    }];
  });
}

export function validateQuestion(question, subjectId, topicIds) {
  const errors = [];
  const required = ["id", "subjectId", "topicId", "difficulty", "questionType", "language", "prompt", "explanation", "author", "source", "reviewStatus", "version", "updatedAt", "license", "maxPoints"];
  for (const key of required) if (question[key] === undefined || question[key] === null || question[key] === "") errors.push(`${question.id || "<id жоқ>"}: ${key} міндетті`);
  if (question.subjectId !== subjectId) errors.push(`${question.id}: пәні файлмен сәйкес емес`);
  if (typeof question.id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(question.id)) errors.push(`${question.id}: id пішімі жарамсыз`);
  if (!topicIds.has(question.topicId)) errors.push(`${question.id}: topicId белгісіз`);
  if (!["easy", "medium", "hard"].includes(question.difficulty)) errors.push(`${question.id}: difficulty жарамсыз`);
  if (!["single-choice", "context-single-choice", "multiple-select", "matching"].includes(question.questionType)) errors.push(`${question.id}: questionType жарамсыз`);
  if (!["kk", "ru", "en"].includes(question.language)) errors.push(`${question.id}: language жарамсыз`);
  if (typeof question.prompt !== "string" || !question.prompt.trim() || question.prompt.length > 5000) errors.push(`${question.id}: prompt бос немесе тым ұзын`);
  if (typeof question.explanation !== "string" || !question.explanation.trim() || question.explanation.length > 5000) errors.push(`${question.id}: түсіндірме бос немесе тым ұзын`);
  if (question.subtopic !== undefined && (typeof question.subtopic !== "string" || !question.subtopic.trim() || question.subtopic.length > 200)) errors.push(`${question.id}: subtopic жарамсыз`);
  if (question.learningObjective !== undefined && (typeof question.learningObjective !== "string" || !question.learningObjective.trim() || question.learningObjective.length > 600)) errors.push(`${question.id}: learningObjective жарамсыз`);
  if (question.officialSection !== undefined && (typeof question.officialSection !== "string" || !question.officialSection.trim() || question.officialSection.length > 500)) errors.push(`${question.id}: officialSection жарамсыз`);
  if (typeof question.author !== "string" || question.author.length > 200) errors.push(`${question.id}: author жарамсыз`);
  if (!question.source || typeof question.source !== "object" || !["unverified-demo", "original", "licensed", "public-domain"].includes(question.source.type) || typeof question.source.reference !== "string" || !question.source.reference.trim()) errors.push(`${question.id}: source мәліметі жарамсыз`);
  if (question.source?.url) { try { const sourceUrl = new URL(question.source.url); if (!["https:", "http:"].includes(sourceUrl.protocol) || sourceUrl.username || sourceUrl.password) errors.push(`${question.id}: source.url тек қауіпсіз веб URL болуы керек`); } catch { errors.push(`${question.id}: source.url толық URL болуы керек`); } }
  if (typeof question.license !== "string" || !question.license.trim() || question.license.length > 120) errors.push(`${question.id}: license жарамсыз`);
  if (!["draft", "auto-validated", "source-verified", "reviewed", "approved", "rejected"].includes(question.reviewStatus)) errors.push(`${question.id}: reviewStatus жарамсыз`);
  if (question.practiceVariant !== undefined && (!Number.isInteger(question.practiceVariant) || question.practiceVariant < 1 || question.practiceVariant > MAX_PRACTICE_VARIANT)) errors.push(`${question.id}: practiceVariant 1–${MAX_PRACTICE_VARIANT} аралығында болуы керек`);
  if (question.practiceSlot !== undefined && (!Number.isInteger(question.practiceSlot) || question.practiceSlot < 0 || question.practiceSlot >= PRACTICE_POOL_SIZE)) errors.push(`${question.id}: practiceSlot 0–${PRACTICE_POOL_SIZE - 1} аралығында болуы керек`);
  if (question.reviewStatus === "auto-validated" && (!/^\d{4}-\d{2}-\d{2}$/.test(question.autoValidatedAt || "") || question.autoValidationVersion !== 1)) errors.push(`${question.id}: auto-validated үшін autoValidatedAt және autoValidationVersion қажет`);
  if (question.reviewStatus === "source-verified") {
    const verification = question.sourceVerification;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(verification?.checkedAt || "") || !["model-assisted-source-comparison", "calculation-and-source-comparison"].includes(verification?.method) || typeof verification?.checkedClaim !== "string" || verification.checkedClaim.trim().length < 10 || verification.checkedClaim.length > 1000) errors.push(`${question.id}: source-verified мәртебесіне тексерілген дерек, әдіс және claim керек`);
    if (!question.source?.url || !/^https:\/\//i.test(question.source.url)) errors.push(`${question.id}: source-verified сұрағында қауіпсіз дереккөз URL-і міндетті`);
  }
  if (["reviewed", "approved", "rejected"].includes(question.reviewStatus) && (!/^[a-z0-9][a-z0-9-]{2,60}$/.test(question.reviewerId || "") || typeof question.reviewNote !== "string" || question.reviewNote.trim().length < 10 || question.reviewNote.length > 1000 || !/^\d{4}-\d{2}-\d{2}$/.test(question.reviewedAt || ""))) errors.push(`${question.id}: review мәртебесіне reviewerId, reviewNote және reviewedAt керек`);
  if (["auto-validated", "source-verified", "reviewed", "approved"].includes(question.reviewStatus)) {
    if (typeof question.subtopic !== "string" || !question.subtopic.trim()) errors.push(`${question.id}: тексеруге өткізер алдында subtopic қажет`);
    if (typeof question.learningObjective !== "string" || !question.learningObjective.trim()) errors.push(`${question.id}: тексеруге өткізер алдында learningObjective қажет`);
    if (typeof question.officialSection !== "string" || !question.officialSection.trim()) errors.push(`${question.id}: тексеруге өткізер алдында officialSection қажет`);
  }
  if (question.reviewStatus === "approved" && (question.source?.type === "unverified-demo" || !question.source?.reference || !question.author || /анықталмаған|unknown|unspecified/i.test(question.author) || !question.license || question.license === "unresolved")) errors.push(`${question.id}: сараптамадан мақұлданған сұрақта тексерілген автор, дереккөз және шешілген лицензия қажет`);
  if (question.contextId !== undefined && (typeof question.contextId !== "string" || !/^[a-z0-9][a-z0-9-]{0,119}$/.test(question.contextId))) errors.push(`${question.id}: contextId форматы жарамсыз`);
  if (question.questionType === "context-single-choice" && (typeof question.context !== "string" || !question.context.trim() || typeof question.contextId !== "string" || !question.contextId)) errors.push(`${question.id}: мәнмәтіндік тапсырмаға context пен contextId қажет`);
  if (!Number.isInteger(question.version) || question.version < 1) errors.push(`${question.id}: version жарамсыз`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(question.updatedAt)) errors.push(`${question.id}: updatedAt YYYY-MM-DD болуы керек`);
  if (["single-choice", "context-single-choice", "multiple-select"].includes(question.questionType)) {
    if (!Array.isArray(question.answers) || question.answers.length < 2 || question.answers.length > 12 || question.answers.some((answer) => typeof answer !== "string" || !answer.trim() || answer.length > 1000)) errors.push(`${question.id}: 2–12 жарамды жауап нұсқасы керек`);
    if (Array.isArray(question.answers)) {
      const normalized = question.answers.filter((answer) => typeof answer === "string").map((answer) => answer.normalize("NFKC").trim().toLocaleLowerCase());
      if (new Set(normalized).size !== normalized.length) errors.push(`${question.id}: қайталанатын жауап нұсқаларын алып таста`);
    }
    if (question.questionType !== "multiple-select" && (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex >= (question.answers || []).length)) errors.push(`${question.id}: дұрыс жауап индексі қате`);
  }
  if (question.questionType === "multiple-select" && (!Array.isArray(question.correctIndices) || question.correctIndices.length < 1 || question.correctIndices.length > 3 || new Set(question.correctIndices).size !== question.correctIndices.length)) errors.push(`${question.id}: correctIndices бір, екі не үш қайталанбайтын индекс болуы керек`);
  if (question.questionType === "matching" && (!Array.isArray(question.pairs) || question.pairs.length !== 2)) errors.push(`${question.id}: сәйкестік тапсырмасында дәл екі жұп болуы керек`);
  if (question.questionType === "multiple-select" && (!Array.isArray(question.answers) || !Array.isArray(question.correctIndices) || question.correctIndices.some((index) => !Number.isInteger(index) || index < 0 || index >= (question.answers || []).length))) errors.push(`${question.id}: дұрыс жауап индекстері қате`);
  if (question.questionType === "matching" && Array.isArray(question.pairs)) {
    const validId = (value) => typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 120;
    const validText = (value) => typeof value === "string" && value.trim() && value.length <= 1000;
    if (question.pairs.some((pair) => !validId(pair?.leftId) || !validId(pair?.rightId) || !validText(pair?.left) || !validText(pair?.right))) errors.push(`${question.id}: сәйкестік жұбы толық емес`);
    if (new Set(question.pairs.map((pair) => pair?.leftId)).size !== question.pairs.length) errors.push(`${question.id}: сәйкестіктің сол жақ ID-лері қайталанбайтын болуы керек`);
    if (question.matchOptions !== undefined) {
      const options = question.matchOptions;
      if (!Array.isArray(options) || options.length !== 4 || options.some((option) => !validId(option?.id) || !validText(option?.text))) errors.push(`${question.id}: сәйкестіктің оң жағында төрт жарамды нұсқа қажет`);
      else {
        const optionById = new Map(options.map((option) => [option.id, option.text]));
        const optionTexts = new Set(options.map((option) => option.text.normalize("NFKC").trim().toLocaleLowerCase()));
        if (optionById.size !== 4 || optionTexts.size !== 4 || question.pairs.some((pair) => !pair || optionById.get(pair.rightId) !== pair.right)) errors.push(`${question.id}: сәйкестік жауаптары төрт бірегей нұсқамен сәйкес болуы керек`);
      }
    } else if (new Set(question.pairs.map((pair) => pair?.rightId)).size !== question.pairs.length) errors.push(`${question.id}: ортақ оң жауап қолданылса, сәйкестіктің нұсқаларын көрсету керек`);
  }
  if ((question.questionType === "multiple-select" || question.questionType === "matching") && question.maxPoints !== 2) errors.push(`${question.id}: ҰБТ бейіндік көпжауапты/сәйкестік тапсырмасы 2 ұпай болуы керек`);
  if ((question.questionType === "single-choice" || question.questionType === "context-single-choice") && question.maxPoints !== 1) errors.push(`${question.id}: бір дұрыс жауабы бар тапсырма 1 ұпай болуы керек`);
  if (question.questionType === "multiple-select" && question.scoringRule !== "ntc-rule-18-2024") errors.push(`${question.id}: ҰТО Қағидасының 18-тармағына сай scoringRule қажет`);
  if (question.questionType === "matching" && question.scoringRule !== "matching-each-pair") errors.push(`${question.id}: matching scoringRule қажет`);
  if (!Number.isInteger(question.maxPoints) || question.maxPoints < 1 || question.maxPoints > 10) errors.push(`${question.id}: maxPoints жарамсыз`);
  if (question.autoValidatedAt !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(question.autoValidatedAt)) errors.push(`${question.id}: autoValidatedAt YYYY-MM-DD болуы керек`);
  if (question.autoValidationVersion !== undefined && question.autoValidationVersion !== 1) errors.push(`${question.id}: autoValidationVersion қолдау көрсетілмейді`);
  if (question.media && (typeof question.media.src !== "string" || !/^\.\/media\/[a-zA-Z0-9_./-]+\.(svg|png|webp|avif)$/.test(question.media.src) || question.media.src.split("/").includes("..") || typeof question.media.alt !== "string" || !question.media.alt.trim())) errors.push(`${question.id}: media тек қауіпсіз жергілікті файл мен alt мәтіннен тұруы керек`);
  return errors;
}
