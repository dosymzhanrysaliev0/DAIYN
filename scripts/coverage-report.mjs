import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getPracticeVariantCounts, MAX_PRACTICE_VARIANT } from "../site/core.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = async (file) => JSON.parse(await readFile(path.join(root, file), "utf8"));
const manifest = await readJson("site/data/manifest.json");
const specificationIndex = await readJson("site/data/subject-specifications.json");
const specifications = new Map(specificationIndex.subjects.map((item) => [item.id, item]));
const statusNames = ["draft", "auto-validated", "source-verified", "reviewed", "approved", "rejected"];
const practiceEligibleStatuses = new Set(["source-verified", "approved"]);
const difficultyNames = ["easy", "medium", "hard"];
const typeNames = { "single-choice": "Бір дұрыс жауап", "context-single-choice": "Контекстегі бір дұрыс жауап", "multiple-select": "Бірнеше дұрыс жауап", matching: "Сәйкестендіру" };
const results = [];

for (const subject of manifest.subjects) {
  const spec = specifications.get(subject.id);
  if (!spec) throw new Error(`${subject.id}: ресми спецификация табылмады.`);
  const bank = await readJson(`site/data/${subject.file.replace(/^\.\//, "")}`);
  const questions = bank.topics.flatMap((topic) => topic.questions.map((question) => ({ ...question, topicTitle: topic.title })));
  const statuses = Object.fromEntries(statusNames.map((status) => [status, questions.filter((question) => question.reviewStatus === status).length]));
  const difficulties = Object.fromEntries(difficultyNames.map((level) => [level, questions.filter((question) => question.difficulty === level).length]));
  const types = Object.fromEntries(Object.keys(typeNames).map((type) => [type, questions.filter((question) => question.questionType === type).length]));
  const practiceEligibleQuestionCount = questions.filter((question) =>
    Number.isInteger(question.practiceVariant)
      && question.practiceVariant >= 1
      && question.practiceVariant <= MAX_PRACTICE_VARIANT
      && practiceEligibleStatuses.has(question.reviewStatus)).length;
  const unassignedSourceVerifiedQuestionCount = questions.filter((question) =>
    !Number.isInteger(question.practiceVariant) && question.reviewStatus === "source-verified").length;
  const approvedVariants = getPracticeVariantCounts(bank);
  const previewVariants = getPracticeVariantCounts(bank, { includeDevelopmentContent: true });
  const variants = {
    approved: approvedVariants.filter((variant) => variant.ready).length,
    localPreview: previewVariants.filter((variant) => variant.ready).length,
    approvedPools: approvedVariants.filter((variant) => variant.complete).length,
    localPreviewPools: previewVariants.filter((variant) => variant.complete).length,
  };
  results.push({ subject, spec, bank, questions, statuses, difficulties, types, practiceEligibleQuestionCount, unassignedSourceVerifiedQuestionCount, variants });
}

const totalQuestions = results.reduce((sum, result) => sum + result.questions.length, 0);
const totalSections = results.reduce((sum, result) => sum + result.spec.officialSections.length, 0);
const verifiedSectionKeys = new Set(results.flatMap(({ subject, spec, questions }) => questions
  .filter((question) => ["reviewed", "approved"].includes(question.reviewStatus) && spec.officialSections.includes(question.officialSection))
  .map((question) => `${subject.id}:${question.officialSection}`)));
const totals = {
  statuses: Object.fromEntries(statusNames.map((status) => [status, results.reduce((sum, result) => sum + result.statuses[status], 0)])),
  difficulties: Object.fromEntries(difficultyNames.map((level) => [level, results.reduce((sum, result) => sum + result.difficulties[level], 0)])),
  types: Object.fromEntries(Object.keys(typeNames).map((type) => [type, results.reduce((sum, result) => sum + result.types[type], 0)])),
  practiceEligibleQuestionCount: results.reduce((sum, result) => sum + result.practiceEligibleQuestionCount, 0),
  unassignedSourceVerifiedQuestionCount: results.reduce((sum, result) => sum + result.unassignedSourceVerifiedQuestionCount, 0),
  starterTopics: results.reduce((sum, result) => sum + result.subject.topics.length, 0),
  variants: {
    approved: results.reduce((sum, result) => sum + result.variants.approved, 0),
    localPreview: results.reduce((sum, result) => sum + result.variants.localPreview, 0),
    approvedPools: results.reduce((sum, result) => sum + result.variants.approvedPools, 0),
    localPreviewPools: results.reduce((sum, result) => sum + result.variants.localPreviewPools, 0),
  },
};
const percent = (count, denominator) => denominator ? `${(count / denominator * 100).toFixed(0)}%` : "0%";
const lines = [
  "# Пәндер мен тақырыптардың қамту картасы",
  "",
  `Тексерілген күн: ${specificationIndex.checkedOn}. Бұл есеп build және validate сценарийлері оқитын пән банктерінен автоматты жасалды.`,
  "",
  "> Бұл құжат мазмұн сапасын немесе тақырыптардың толық қамтылғанын мәлімдемейді. Ресми бөлім атаулары ҰТО-ның 2026 спецификацияларынан көшірілді; дайын сұрақтарды сол бөлімдермен сарапшы әлі сәйкестендірмеген.",
  "",
  "## Қысқаша есеп",
  "",
  "| Көрсеткіш | Нақты саны | Түсініктеме |",
  "| --- | ---: | --- |",
  `| Ресми спецификациясы бар пән | ${results.length} | ҰТО-ның 2026 жылғы PDF құжаттары |`,
  `| Спецификациядағы бөлім атаулары | ${totalSections} | Оқу бағдарламасындағы барлық жеке мақсаттардың саны емес |`,
  `| Қазіргі демо сұрақ | ${totalQuestions} | Сұрақтарда дереккөзбен салыстырылған және draft мәртебелері бар; адам мақұлдауы жоқ |`,
  `| Пәндік нұсқаларға жарамды сұрақ | ${totals.practiceEligibleQuestionCount} | 1–${MAX_PRACTICE_VARIANT} нұсқасына бекітілген \`source-verified\`/\`approved\` сұрақтар; draft пен auto-validated кірмейді |`,
  `| 20+ сұрақтық ready нұсқа | ${totals.variants.localPreview}/${results.length * MAX_PRACTICE_VARIANT} | Кемінде 20 бірегей сұрақ және 10/6/4 A/B/C үлесі; local Preview |`,
  `| Толық 250 сұрақтық пул | ${totals.variants.localPreviewPools}/${results.length * MAX_PRACTICE_VARIANT} | Дәл 250 сұрақ және 125/75/50 A/B/C үлесі; local Preview |`,
  `| Нұсқаға бекітілмеген source-verified | ${totals.unassignedSourceVerifiedQuestionCount} | \`practiceVariant\` жоқ; пәндік нұсқаның квотасына қосылмайды |`,
  `| Демо тақырып белгісі | ${totals.starterTopics} | Ресми бөліммен сәйкестігі расталмаған |`,
  `| Адам қараған ресми бөлім сәйкестігі | ${verifiedSectionKeys.size}/${totalSections} | Тек пән сарапшысы бөлім сәйкестігін қарағанда есептеледі |`,
  `| Сарапшы мақұлдаған сұрақ | ${totals.statuses.approved} | Толық пәндік тестке де, толық ҰБТ-ға да жеткіліксіз |`,
  `| Автоматты тексеруден өткен | ${totals.statuses["auto-validated"]} | Автоматты тексеріс пәндік дұрыстықты дәлелдемейді |`,
  `| Дереккөзбен салыстырылған | ${totals.statuses["source-verified"]} | Адам сарапшысының мақұлдауы емес |`,
  "",
  "## Сұрақтардың шынайы статусы",
  "",
  "| Пән | Міндетті/бейіндік | Ресми бөлім | Бастапқы тақырып | Барлық сұрақ | Practice eligible | A · базалық | B · орташа | C · жоғары | Draft | Auto | Дереккөзбен салыстырылған | Reviewed | Approved | Rejected | Public ready (20+) | Preview ready (20+) | Preview толық пул (250) |",
  "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
];
for (const result of results) {
  const { subject, spec, statuses, difficulties, questions, practiceEligibleQuestionCount, variants } = result;
  const typeLabel = subject.mandatory ? "Міндетті" : "Бейіндік";
  lines.push(`| ${subject.name} | ${typeLabel} | ${spec.officialSections.length} | ${subject.topics.length} | ${questions.length} | ${practiceEligibleQuestionCount} | ${difficulties.easy} (${percent(difficulties.easy, questions.length)}) | ${difficulties.medium} (${percent(difficulties.medium, questions.length)}) | ${difficulties.hard} (${percent(difficulties.hard, questions.length)}) | ${statuses.draft} | ${statuses["auto-validated"]} | ${statuses["source-verified"]} | ${statuses.reviewed} | ${statuses.approved} | ${statuses.rejected} | ${variants.approved} | ${variants.localPreview} | ${variants.localPreviewPools} |`);
}
lines.push(
  `| **Барлығы** | **16 пән** | **${totalSections}** | **${totals.starterTopics}** | **${totalQuestions}** | **${totals.practiceEligibleQuestionCount}** | **${totals.difficulties.easy} (${percent(totals.difficulties.easy, totalQuestions)})** | **${totals.difficulties.medium} (${percent(totals.difficulties.medium, totalQuestions)})** | **${totals.difficulties.hard} (${percent(totals.difficulties.hard, totalQuestions)})** | **${totals.statuses.draft}** | **${totals.statuses["auto-validated"]}** | **${totals.statuses["source-verified"]}** | **${totals.statuses.reviewed}** | **${totals.statuses.approved}** | **${totals.statuses.rejected}** | **${totals.variants.approved}** | **${totals.variants.localPreview}** | **${totals.variants.localPreviewPools}** |`,
  "",
  "Демо сұрақтардың A/B/C үлесі ресми 50/30/20 пропорциясына сай толық тест құруға жарамайды. Тапсырма түрлері де толық емес. Жоғарыдағы пайыздар — тек бар үлгілердің сипаттамасы; тест режимінің квотасы емес.",
  "",
  "### Қазіргі тапсырма түрлері",
  "",
  "| Түрі | Демо үлгі |",
  "| --- | ---: |",
);
for (const [type, label] of Object.entries(typeNames)) lines.push(`| ${label} | ${totals.types[type]} |`);
lines.push(
  "",
  "## Әр ресми бөлім бойынша мәртебе",
  "",
  "Барлық бөлім жолында `0` болуы — ол жерде тексерілген/мақұлданған сұрақ жоқ дегенді білдіреді. Демо сұрақтың тақырып атауы ұқсас көрінгенімен, маман сәйкестендірмейінше оны қамтылды деп есептемейміз.",
  "",
);

for (const { subject, spec, questions, statuses, bank, variants } of results) {
  const mappingStatus = spec.starterQuestionMappingStatus === "not-reviewed" ? "сарапшы сәйкестендіруі әлі жасалмаған" : spec.starterQuestionMappingStatus;
  lines.push(`### ${subject.name}`, "", `- ҰТО құжаты: [${subject.name} спецификациясы](${spec.specificationUrl}) (${spec.appliesFrom} жылдан бастап; ${specificationIndex.checkedOn} күні тексерілді).`, `- Қазіргі сұрақ: ${questions.length}; ${statuses.draft} draft, ${statuses["auto-validated"]} автоматты тексерілген, ${statuses["source-verified"]} дереккөзбен салыстырылған, ${statuses.reviewed} адам қараған, ${statuses.approved} мақұлданған, ${statuses.rejected} rejected. 20+ сұрақтық ready нұсқа: ${variants.approved} public approved, ${variants.localPreview} local Preview; толық 250 сұрақтық пул: ${variants.localPreviewPools} local Preview.`, `- Бастапқы тақырып белгілерінің ресми бөлімдерге сәйкестігі: ${mappingStatus}.`, "", "| ҰТО-ның ресми бөлім атауы | Адам қараған сұрақ | Мақұлданған сұрақ | Қамту мәртебесі |", "| --- | ---: | ---: | --- |");
  for (const section of spec.officialSections) lines.push(`| ${section.replaceAll("|", "\\|")} | 0 | 0 | Сұрақ сәйкестігі әлі тексерілмеген |`);
  lines.push("", "**Қазіргі бастапқы тақырыптар** (сәйкестендіру жасалмаған):", "");
  for (const topic of subject.topics) {
    const topicQuestions = bank.topics.find((item) => item.id === topic.id)?.questions || [];
    const sourceVerified = topicQuestions.filter((question) => question.reviewStatus === "source-verified").length;
    const draft = topicQuestions.filter((question) => question.reviewStatus === "draft").length;
    lines.push(`- ${topic.title}: ${topic.questionCount} тапсырма (${draft} draft, ${sourceVerified} дереккөзбен салыстырылған).`);
  }
  lines.push("");
}

lines.push(
  "## Қолданылған ресми дереккөздер",
  "",
  `- [ҰТО тест форматы](${"https://testcenter.kz/?page_id=23360"}) — ${specificationIndex.checkedOn} күні қаралды.`,
  `- [ҰТО пән спецификацияларының тізімі](${"https://new.testcenter.kz/?page_id=23376"}) — ${specificationIndex.checkedOn} күні қаралды.`,
  "- Әр пәннің жеке PDF сілтемесі жоғарыдағы бөлімінде берілген.",
  "- 2027 жылғы жаңалықтар тізімі бұл 2026 спецификациясын өзгертпейді; расталған жеке 2027 форматы табылмаса, талап ойдан қосылмайды.",
  "",
  "## Толық тестке дейінгі нақты шарт",
  "",
  "Әр сұраққа нақты оқу мақсаты, subtopic, дұрыс жауаптың негіздемесі, сенімді дереккөз, қолдану лицензиясы және дәл бір ресми бөлім қажет. Алдымен автоматты құрылымдық тексеріс, одан кейін пән маманының тәуелсіз шешуі мен редакторлық шолуы жүргізіледі. Бір пәндік тесттің нұсқасында дәл 20 бірегей сұрақ және 10/6/4 қиындық үлесі болады. Жергілікті және жабық Preview режимінде дереккөзбен салыстырылған қор қолданылады. Жария режимде сұрақтар сарапшының мақұлдауынан өтеді. Қоры дайындалмаған пәннің карточкасы сақталады. Толық ҰБТ режиміне де тек барлық ресми квотаға сай мақұлданған сұрақтар есептеледі.",
  "",
);

const output = path.join(root, "docs/SUBJECT_COVERAGE.md");
if (process.argv.includes("--summary")) {
  console.log(JSON.stringify({
    checkedOn: specificationIndex.checkedOn,
    subjects: results.map(({ subject, questions, statuses, practiceEligibleQuestionCount, unassignedSourceVerifiedQuestionCount, variants }) => ({
      id: subject.id,
      name: subject.name,
      questionCount: questions.length,
      statuses,
      practiceEligibleQuestionCount,
      unassignedSourceVerifiedQuestionCount,
      variants,
    })),
    totals: {
      questionCount: totalQuestions,
      statuses: totals.statuses,
      practiceEligibleQuestionCount: totals.practiceEligibleQuestionCount,
      unassignedSourceVerifiedQuestionCount: totals.unassignedSourceVerifiedQuestionCount,
      variants: totals.variants,
    },
  }));
} else {
  await writeFile(output, `${lines.join("\n").trimEnd()}\n`);
  console.log(`Пән қамту есебі жасалды: ${results.length} пән, ${totalSections} ресми бөлім, ${totalQuestions} демо сұрақ (${totals.statuses.approved} мақұлданған).`);
}
