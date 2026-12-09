import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(await readFile(path.join(root, "site/data/manifest.json"), "utf8"));
const checkedAt = new Date().toISOString().slice(0, 10);

function normalizedPrompt(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\d+/gu, "0")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

function charTrigrams(value) {
  const text = normalizedPrompt(value);
  const grams = new Set();
  for (let index = 0; index <= text.length - 3; index += 1) grams.add(text.slice(index, index + 3));
  return grams;
}

function trigramSimilarity(left, right) {
  const a = charTrigrams(left);
  const b = charTrigrams(right);
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const gram of a) if (b.has(gram)) intersection += 1;
  return (2 * intersection) / (a.size + b.size);
}

const candidates = [];
const counts = [];

for (const subject of manifest.subjects) {
  const file = path.join(root, "site/data", subject.file.replace(/^\.\//, ""));
  const bank = JSON.parse(await readFile(file, "utf8"));
  const questions = bank.topics.flatMap((topic) => topic.questions
    .map((question) => ({ ...question, topicTitle: topic.title })))
    .filter((question) => Number.isInteger(question.practiceVariant)
      && ["source-verified", "approved"].includes(question.reviewStatus));
  let subjectCount = 0;
  for (let left = 0; left < questions.length; left += 1) {
    for (let right = left + 1; right < questions.length; right += 1) {
      const first = questions[left];
      const second = questions[right];
      if (first.practiceVariant === second.practiceVariant) continue;
      const similarity = trigramSimilarity(first.prompt, second.prompt);
      if (similarity < 0.72) continue;
      candidates.push({
        subjectId: subject.id,
        subject: subject.name,
        leftId: first.id,
        rightId: second.id,
        leftVariant: first.practiceVariant,
        rightVariant: second.practiceVariant,
        similarity: Number(similarity.toFixed(3)),
        leftPrompt: first.prompt,
        rightPrompt: second.prompt,
      });
      subjectCount += 1;
    }
  }
  counts.push({ subjectId: subject.id, subject: subject.name, count: subjectCount });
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
