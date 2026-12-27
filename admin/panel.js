import { getPracticeVariantCounts, MAX_PRACTICE_VARIANT, normalizePrompt, PRACTICE_POOL_SIZE, validateQuestion } from "./core.js";
import { findSimilarPrompts } from "./prompt-similarity.js";

const $ = (id) => document.getElementById(id);
const STATUSES = {
  draft: "Дайындалуда", "auto-validated": "Автоматты тексерілген", "source-verified": "Дереккөзбен салыстырылған",
  reviewed: "Сарапшы қараған", approved: "Сарапшы мақұлдаған", rejected: "Кері қайтарылған",
};
const FORMAT = "daiyn-admin-workspace";
const MAX_BACKUP = 20_000_000;
const REPORT_TYPES = new Set(["Жауап кілті күмәнді", "Сұрақ түсініксіз", "Жауап нұсқаларында қате бар", "Түсіндірмеде қате бар", "Басқа мәселе"]);
let subjects;
let sections;
let baseline;
let questions = [];
let reports = [];
const sessionReportNotes = new Map();
let editingId = "";
const similarityCache = new Map();
let removed = null;
const setStatus = (message) => { $("status").textContent = message; };
const options = (element, entries, value) => {
  element.replaceChildren(...entries.map(([id, name]) => new Option(name, id)));
  element.value = String(value ?? "");
};
const selectedSubject = () => subjects.get($("subject").value);
const currentQuestion = () => questions.find((question) => question.id === $("question").value);
const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Almaty" }).format(new Date());

function validate(record) {
  if (!record || typeof record !== "object" || Array.isArray(record)) throw new Error("Сұрақ JSON нысаны болуы керек.");
  const subject = subjects.get(record.subjectId);
  if (!subject) throw new Error("Сұрақтың пәні белгісіз.");
  const problems = validateQuestion(record, subject.id, subject.topicIds);
  if (record.reviewStatus === "auto-validated" && !sections.get(subject.id).has(record.officialSection)) {
    problems.push("Автоматты тексеруде officialSection ресми бөлім атауымен дәл сәйкес болуы керек.");
  }
  if (problems.length) throw new Error(problems.join(" "));
}

function listQuestions(selected = editingId) {
  const subject = selectedSubject();
  const subjectQuestions = questions.filter((item) => item.subjectId === subject.id);
  const needle = $("search").value.trim().toLocaleLowerCase();
  const mode = $("status-filter").value;
  const matches = subjectQuestions.filter((item) => (!mode || item.reviewStatus === mode) &&
    (!needle || `${item.id} ${item.prompt}`.toLocaleLowerCase().includes(needle)));
  options($("question"), matches.map((item) => [item.id, `${item.id} · ${item.prompt.slice(0, 110)}`]), selected);
  const counts = Object.entries(STATUSES).map(([key, label]) =>
    `${label}: ${subjectQuestions.filter((item) => item.reviewStatus === key).length}`);
  $("stats").textContent = `Қорда ${questions.length} жазба. ${subject.name} — ${subjectQuestions.length}. ${counts.join(" · ")}`;
  const variants = getPracticeVariantCounts({ topics: [{ questions: subjectQuestions }] }, { includeDevelopmentContent: true });
  $("variants").textContent = variants.map(({ variant, questionCount, targetPoolSize, ready, complete }) =>
    `${variant}-нұсқа: ${questionCount}/${targetPoolSize}${complete ? " ✓" : ready ? " · 20 дайын" : ""}`).join(" · ");
  $("undo").hidden = !removed;
  renderExpertQueue(subjectQuestions);
  renderSimilarCandidates(subject, subjectQuestions);
}

function renderQuestionLinks(list, records, format) {
  list.replaceChildren();
  if (!records.length) {
    const empty = document.createElement("li");
    empty.textContent = "Бұл пәнде әзірге жазба жоқ.";
    list.append(empty);
    return;
  }
  for (const record of records) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.questionId = record.id;
    button.textContent = format(record);
    item.append(button);
    list.append(item);
  }
}

function renderExpertQueue(subjectQuestions) {
  const queue = subjectQuestions
    .filter((record) => ["auto-validated", "source-verified"].includes(record.reviewStatus))
    .sort((left, right) => left.reviewStatus.localeCompare(right.reviewStatus) || left.id.localeCompare(right.id));
  $("expert-queue-summary").textContent = `${queue.length} жазба: автоматты тексерілген немесе дереккөзбен салыстырылған. Бұл тізім сарапшы мақұлдауы болып саналмайды.`;
  renderQuestionLinks($("expert-queue"), queue.slice(0, 40),
    (record) => `${record.id} · ${STATUSES[record.reviewStatus]} · ${record.prompt.slice(0, 100)}`);
  if (queue.length > 40) {
    const more = document.createElement("li");
    more.textContent = `Тағы ${queue.length - 40} жазба бар; мәртебе сүзгісін қолдан.`;
    $("expert-queue").append(more);
  }
}

function renderSimilarCandidates(subject, subjectQuestions) {
  if (!similarityCache.has(subject.id)) {
    similarityCache.set(subject.id, findSimilarPrompts(subjectQuestions, { threshold: 0.72 }));
  }
  const candidates = similarityCache.get(subject.id);
  $("similarity-summary").textContent = `${candidates.length} мәтіндік ұқсастық кандидаты (Dice trigram ≥ 0.72; цифрлар маскаланады). Бұл эвристика мағыналық шешім емес — әр жұпты адам тексеруі керек.`;
  const list = $("similar-questions");
  list.replaceChildren();
  for (const candidate of candidates.slice(0, 30)) {
    const item = document.createElement("li");
    const description = document.createElement("p");
    description.textContent = `${Math.round(candidate.similarity * 100)}% ұқсастық`;
    item.append(description);
    for (const [id, prompt] of [[candidate.leftId, candidate.leftPrompt], [candidate.rightId, candidate.rightPrompt]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.questionId = id;
      button.textContent = `${id} · ${prompt.slice(0, 120)}`;
      item.append(button);
    }
    list.append(item);
  }
  if (!candidates.length) {
    const empty = document.createElement("li");
    empty.textContent = "Белгіленген шектен жоғары жұп табылмады.";
    list.append(empty);
  } else if (candidates.length > 30) {
    const more = document.createElement("li");
    more.textContent = `Тағы ${candidates.length - 30} кандидат бар.`;
    list.append(more);
  }
}

function openQuestion(id) {
  const record = questions.find((item) => item.id === id);
  if (!record) return;
  $("subject").value = record.subjectId;
  $("search").value = "";
  $("status-filter").value = "";
  listQuestions(record.id);
  showEditor(record);
}

function showEditor(record) {
  const subject = selectedSubject();
  editingId = record?.id ?? "";
  $("editor-title").textContent = editingId ? `Редактор · ${editingId}` : "Жаңа сұрақ";
  options($("topic"), subject.topics.map(({ id, title }) => [id, title]), record?.topicId ?? subject.topics[0]?.id);
  options($("variant"), [["", "Емтихан қорына"], ...Array.from({ length: MAX_PRACTICE_VARIANT }, (_, index) => [index + 1, `${index + 1}-нұсқа`])], record?.practiceVariant);
  $("edit-status").value = record?.reviewStatus === "auto-validated" ? "auto-validated" : "draft";
  const starter = { id: "", difficulty: "easy", questionType: "single-choice", language: "kk", prompt: "", answers: ["", "", "", ""], correctIndex: 0, explanation: "", author: "", source: { type: "original", reference: "", url: "" }, license: "unresolved", maxPoints: 1 };
  $("question-json").value = JSON.stringify(record ?? starter, null, 2);
  $("source").replaceChildren();
  if (record) {
    const source = record.source;
    $("source").textContent = `Қазіргі күйі — ${STATUSES[record.reviewStatus]}. Дереккөз — ${source.reference}.`;
    if (source.url?.startsWith("https://")) {
      const link = document.createElement("a");
      link.href = source.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = " Дереккөзді ашу";
      $("source").append(link);
    }
  }
  $("delete-question").disabled = !record;
  $("export-question").disabled = !record;
}

function download(value, name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showReports() {
  $("reports").replaceChildren(...reports.map((report) => {
    const item = document.createElement("li");
    const question = questions.find(({ id }) => id === report.id);
    const label = document.createElement("p");
    const versionStatus = !question ? " · Сұрақ қорда жоқ"
      : question.version !== report.version ? ` · Қордағы нұсқа ${question.version}` : "";
    label.textContent = `${report.id} · ${report.version}-нұсқа · ${report.kind}${versionStatus}`;
    item.append(label);
    const description = sessionReportNotes.get(reportKey(report));
    if (description) {
      const note = document.createElement("p");
      note.textContent = description;
      item.append(note);
    }
    if (question) {
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "Сұрақты ашу";
      edit.addEventListener("click", () => {
        openQuestion(question.id);
        $("question-json").focus();
      });
      item.append(edit);
    }
    const resolve = document.createElement("button");
    resolve.type = "button";
    resolve.setAttribute("aria-pressed", String(report.handled === true));
    resolve.textContent = report.handled ? "Қаралды" : "Қаралды деп белгілеу";
    resolve.addEventListener("click", () => {
      report.handled = !report.handled;
      resolve.setAttribute("aria-pressed", String(report.handled));
      resolve.textContent = report.handled ? "Қаралды" : "Қаралды деп белгілеу";
    });
    item.append(resolve);
    return item;
  }));
}

for (const id of ["search", "status-filter"]) {
  $(id).addEventListener(id === "search" ? "input" : "change", () => listQuestions());
}
$("subject").addEventListener("change", () => { listQuestions(""); showEditor(null); });
$("question").addEventListener("change", () => showEditor(currentQuestion()));
$("new-question").addEventListener("click", () => { $("question").value = ""; showEditor(null); $("question-json").focus(); });
for (const id of ["expert-queue", "similar-questions"]) {
  $(id).addEventListener("click", (event) => {
    const button = event.target.closest("button[data-question-id]");
    if (button) openQuestion(button.dataset.questionId);
  });
}
$("editor").addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const draft = JSON.parse($("question-json").value);
    const previous = questions.find((item) => item.id === editingId);
    const status = $("edit-status").value === "auto-validated" ? "auto-validated" : "draft";
    const record = { ...draft, id: previous?.id ?? draft.id, subjectId: selectedSubject().id, topicId: $("topic").value,
      reviewStatus: status, version: (previous?.version ?? 0) + 1, updatedAt: today() };
    for (const key of ["reviewerId", "reviewNote", "reviewedAt", "sourceVerification", "autoValidatedAt", "autoValidationVersion", "practiceVariant", "practiceSlot"]) delete record[key];
    if ($("variant").value) {
      const variant = Number($("variant").value);
      const otherVariant = questions.filter((item) => item.subjectId === record.subjectId && item.id !== editingId
        && item.practiceVariant === variant && Number.isInteger(item.practiceSlot));
      const usedSlots = new Set(otherVariant.map((item) => item.practiceSlot));
      const previousSlot = previous?.practiceVariant === variant ? previous.practiceSlot : null;
      let slot = Number.isInteger(previousSlot) && previousSlot >= 0 && previousSlot < PRACTICE_POOL_SIZE && !usedSlots.has(previousSlot)
        ? previousSlot : -1;
      if (slot === -1) {
        for (let index = 0; index < PRACTICE_POOL_SIZE; index += 1) {
          if (!usedSlots.has(index)) { slot = index; break; }
        }
      }
      if (slot === -1) throw new Error(`Бұл нұсқада ${PRACTICE_POOL_SIZE} слот түгел толған.`);
      record.practiceVariant = variant;
      record.practiceSlot = slot;
    }
    if (status === "auto-validated") Object.assign(record, { autoValidatedAt: today(), autoValidationVersion: 1 });
    validate(record);
    const duplicate = questions.find((item) => item.id !== editingId &&
      (item.id === record.id || normalizePrompt(item.prompt) === normalizePrompt(record.prompt)));
    if (duplicate) throw new Error(`Сұрақ немесе ID қайталанды: ${duplicate.id}.`);
    if (previous) questions[questions.indexOf(previous)] = record;
    else questions.push(record);
    similarityCache.clear();
    $("search").value = "";
    $("status-filter").value = "";
    listQuestions(record.id);
    showEditor(record);
    showReports();
    setStatus(`${record.id} жұмыс көшірмесіне сақталды.`);
  } catch (error) { setStatus(error.message); }
});

$("delete-question").addEventListener("click", () => {
  const record = questions.find((item) => item.id === editingId);
  if (!record || !confirm("Сұрақ жұмыс көшірмесінен жойылсын ба? Соңғы жоюды қайтаруға болады.")) return;
  removed = record;
  questions = questions.filter((item) => item.id !== record.id);
  similarityCache.clear();
  listQuestions(""); showEditor(null); showReports();
  setStatus(`${record.id} жұмыс көшірмесінен жойылды.`);
});
$("undo").addEventListener("click", () => {
  if (!removed || questions.some((item) => item.id === removed.id || normalizePrompt(item.prompt) === normalizePrompt(removed.prompt))) {
    setStatus("Қайтару мүмкін болмады. Ұқсас сұрақ немесе сол ID бар."); return;
  }
  questions.push(removed);
  similarityCache.clear();
  $("subject").value = removed.subjectId;
  $("search").value = "";
  $("status-filter").value = "";
  listQuestions(removed.id); showEditor(removed);
  removed = null; $("undo").hidden = true;
  showReports();
  setStatus("Сұрақ қалпына келтірілді.");
});
$("export-question").addEventListener("click", () => {
  const record = questions.find((item) => item.id === editingId);
  if (record) download(record, `${record.id}.json`);
});

function reportKey(report) { return JSON.stringify([report.id, report.version, report.kind]); }
function matchReport({ id, version, kind, handled }) {
  return typeof id === "string" && /^[a-z0-9-]{1,120}$/.test(id)
    && Number.isSafeInteger(version) && version > 0 && REPORT_TYPES.has(kind)
    && (handled === undefined || typeof handled === "boolean");
}
function addReport(message) {
  if (message.length > 1600) throw new Error("Хабар 1600 таңбадан аспауы керек.");
  const header = message.split(/^Түсіндірме:/m, 1)[0];
  const report = {
    id: header.match(/^ID: ([a-z0-9-]+)\s*$/m)?.[1],
    version: Number(header.match(/^Нұсқа: (\d+)\s*$/m)?.[1]),
    kind: header.match(/^Қате түрі: ([^\r\n]+)$/m)?.[1]?.trim(),
    handled: false,
  };
  if (!matchReport(report) || !questions.some(({ id }) => id === report.id)) {
    throw new Error("Хабарда қордағы сұрақтың ID-і, нұсқасы және қате түрі болуы керек.");
  }
  const key = reportKey(report);
  if (reports.length >= 500 || reports.some((item) => reportKey(item) === key)) {
    throw new Error("Бұл хабар кезекте бар немесе кезек толған.");
  }
  const note = message.match(/^Түсіндірме:[ \t]*([\s\S]*)/m)?.[1]
    ?.replace(/\r?\nОқушының жеке дерегі қосылмаған\.\s*$/, "");
  if (note) sessionReportNotes.set(key, note.trim().slice(0, 500));
  reports.push(report);
  showReports();
  setStatus("Хабар шолуға қосылды.");
}

$("report-form").addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    addReport($("report-text").value);
    $("report-text").value = "";
  } catch (error) { setStatus(error.message); }
});
$("report-file").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > 6400) throw new Error("Хабар файлы тым үлкен.");
    addReport(await file.text());
  } catch (error) { setStatus(error.message); }
  finally { event.target.value = ""; }
});

$("export").addEventListener("click", () => download({ format: FORMAT, version: 1, questions, reports }, `daiyn-admin-${today()}.json`));
$("import").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > MAX_BACKUP) throw new Error("Әкімшілік көшірме 20 МБ-тан аспауы керек.");
    const data = JSON.parse(await file.text());
    if (data?.format !== FORMAT || data.version !== 1 || !Array.isArray(data.questions) || data.questions.length > 10000 ||
      !Array.isArray(data.reports) || data.reports.length > 500 || data.reports.some((item) => !item || !matchReport(item))) {
      throw new Error("Жұмыс көшірмесінің пішімі жарамсыз.");
    }
    const ids = new Set();
    const prompts = new Set();
    for (const record of data.questions) {
      validate(record);
      const key = normalizePrompt(record.prompt);
      if (ids.has(record.id) || prompts.has(key)) throw new Error(`Көшірмеде қайталану бар: ${record.id}.`);
      if (["source-verified", "reviewed", "approved", "rejected"].includes(record.reviewStatus) &&
        JSON.stringify(baseline.get(record.id)) !== JSON.stringify(record)) {
        throw new Error(`Рақсат етілмеген мәртебе өзгерісі: ${record.id}.`);
      }
      ids.add(record.id); prompts.add(key);
    }
    if (!confirm("Ашық жұмыс көшірмесін осы резервпен ауыстырасың ба?")) return;
    questions = data.questions;
    reports = data.reports.map(({ id, version, kind, handled }) => ({ id, version, kind, handled: handled === true }));
    sessionReportNotes.clear();
    removed = null;
    similarityCache.clear();
    listQuestions(""); showEditor(null); showReports();
    setStatus("Жұмыс көшірмесі қалпына келтірілді.");
  } catch (error) { setStatus(error.message); }
  finally { event.target.value = ""; }
});

async function readJson(file) {
  const response = await fetch(file);
  if (!response.ok) throw new Error("Жергілікті әкімшілік қор ашылмады.");
  return response.json();
}

try {
  const [manifest, exported, specifications] = await Promise.all(
    ["./manifest.json", "./questions.json", "./subject-specifications.json"].map(readJson));
  subjects = new Map(manifest.subjects.map((subject) => [subject.id, { ...subject, topicIds: new Set(subject.topics.map(({ id }) => id)) }]));
  sections = new Map(specifications.subjects.map(({ id, officialSections }) => [id, new Set(officialSections)]));
  questions = exported.questions;
  baseline = new Map(questions.map((record) => [record.id, record]));
  options($("subject"), manifest.subjects.map(({ id, name }) => [id, name]), manifest.subjects[0].id);
  options($("status-filter"), [["", "Барлығы"], ...Object.entries(STATUSES)], "");
  listQuestions(); showEditor(null);
  $("workspace").hidden = false;
  setStatus("Жергілікті жұмыс көшірмесі ашылды.");
} catch (error) { setStatus(error.message); }
