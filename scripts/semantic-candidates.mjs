import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findSimilarPrompts } from "../admin/prompt-similarity.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(await readFile(path.join(root, "site/data/manifest.json"), "utf8"));
const checkedAt = new Date().toISOString().slice(0, 10);

const candidates = [];
const counts = [];

for (const subject of manifest.subjects) {
  const file = path.join(root, "site/data", subject.file.replace(/^\.\//, ""));
  const bank = JSON.parse(await readFile(file, "utf8"));
  const questions = bank.topics.flatMap((topic) => topic.questions
    .map((question) => ({ ...question, topicTitle: topic.title })))
    .filter((question) => Number.isInteger(question.practiceVariant)
      && ["source-verified", "approved"].includes(question.reviewStatus));
  const byId = new Map(questions.map((question) => [question.id, question]));
  const subjectCandidates = findSimilarPrompts(questions, { threshold: 0.72, excludeSameVariant: true })
    .map((pair) => {
      const first = byId.get(pair.leftId);
      const second = byId.get(pair.rightId);
      return {
        subjectId: subject.id,
        subject: subject.name,
        leftId: pair.leftId,
        rightId: pair.rightId,
        leftVariant: first.practiceVariant,
        rightVariant: second.practiceVariant,
        similarity: pair.similarity,
        leftPrompt: pair.leftPrompt,
        rightPrompt: pair.rightPrompt,
      };
    });
  candidates.push(...subjectCandidates);
  counts.push({ subjectId: subject.id, subject: subject.name, count: subjectCandidates.length });
}

const report = {
  checkedAt,
  method: "Dice coefficient over character trigrams after NFKC normalization, lowercasing, digit masking and punctuation removal",
  threshold: 0.72,
  excluded: ["same variant", "draft", "auto-validated", "rejected"],
  candidateCount: candidates.length,
  counts,
  candidates: candidates.sort((left, right) => right.similarity - left.similarity
    || left.subjectId.localeCompare(right.subjectId)
    || left.leftId.localeCompare(right.leftId)),
};

await writeFile(path.join(root, "docs/semantic-candidates.json"), JSON.stringify(report, null, 2) + "\n");

const lines = [
  "# Семантикалық ұқсастық кандидаттары",
  "",
  `Тексерілген күн: ${checkedAt}.`,
  "",
  `Live cross-variant кандидат саны: **${candidates.length}**. Бұл тізім бағдарлама үміткерлерін есептейді; ұқсастықтың өзі сұрақ дұрыс емес немесе мағынасы бірдей дегенді білдірмейді.`,
  "",
  "Әдіс: NFKC нормализациясы, кіші әріпке ауыстыру, цифрларды `0` деп маскалау, тыныс белгілерін өшіру және char-trigram Dice коэффициенті. Шек — 0.72. Бір нұсқаның ішіндегі жұптар және draft/rejected/auto-validated жазбалар есепке алынбайды.",
  "",
  "| Пән | Candidate жұп саны |",
  "| --- | ---: |",
  ...counts.map((item) => `| ${item.subject} | ${item.count} |`),
  "",
  "## Ең жоғары ұқсастық жұптары",
  "",
  "| Пән | ID 1 | Нұсқа | ID 2 | Нұсқа | Ұқсастық |",
  "| --- | --- | ---: | --- | ---: | ---: |",
];

for (const item of report.candidates.slice(0, 100)) {
  lines.push(`| ${item.subject} | \`${item.leftId}\` | ${item.leftVariant} | \`${item.rightId}\` | ${item.rightVariant} | ${item.similarity} |`);
}

lines.push(
  "",
  "Тікелей машиналық шешім қабылданбады: кандидаттардың грамматикасы, логикасы, жауабы және дереккөзі жеке аудиторлық тексеруден өтеді. Түпнұсқалық мәліметтер auto-verified немесе approved деп қайта белгіленбейді.",
  "",
);

await writeFile(path.join(root, "docs/SEMANTIC_CANDIDATES.md"), lines.join("\n"));
console.log(`Semantic candidates: ${candidates.length}`);
