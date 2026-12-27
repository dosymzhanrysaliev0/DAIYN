import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { findSimilarPrompts } from "../admin/prompt-similarity.js";
import { checksForChangedFiles } from "../scripts/check-changed.mjs";
import { MAX_PRACTICE_VARIANT } from "../site/core.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("local similarity candidates mask changed numbers without making a semantic verdict", () => {
  const questions = [
    { id: "first", practiceVariant: 1, prompt: "Есептеңіз: 12 + 8 = ?" },
    { id: "second", practiceVariant: 2, prompt: "Есептеңіз: 17 + 3 = ?" },
    { id: "same-variant", practiceVariant: 1, prompt: "Есептеңіз: 19 + 1 = ?" },
  ];
  const candidates = findSimilarPrompts(questions);
  assert.equal(candidates.some(({ leftId, rightId, similarity }) =>
    leftId === "first" && rightId === "second" && similarity === 1), true);
  assert.equal(candidates.some(({ leftId, rightId }) => leftId === "first" && rightId === "same-variant"), true);
  assert.equal(findSimilarPrompts(questions, { excludeSameVariant: true }).some(({ leftId, rightId }) =>
    leftId === "first" && rightId === "same-variant"), false);
  assert.throws(() => findSimilarPrompts([], { threshold: 1.1 }), /options are invalid/);
});

test("changed-file checks are scoped to touched code and content", () => {
  assert.deepEqual(checksForChangedFiles(["docs/PROJECT_MAP.md", ".github/prompts/dev-task.prompt.md"]), []);
  assert.deepEqual(checksForChangedFiles(["scripts/status.mjs"]), ["test", "lint", "typecheck"]);
  assert.deepEqual(checksForChangedFiles(["site/data/questions/math-literacy.json"]), [
    "test", "lint", "typecheck", "validate", "coverage", "build", "check:build", "build:private-preview", "test:browser",
  ]);
  assert.deepEqual(checksForChangedFiles(["site/app.js"]), [
    "test", "lint", "typecheck", "build", "check:build", "build:private-preview", "test:browser",
  ]);
  assert.deepEqual(checksForChangedFiles(["package.json"]), ["test", "lint", "typecheck", "validate", "build", "check:build"]);
  assert.deepEqual(checksForChangedFiles(["admin/panel.js"]), ["test", "lint", "typecheck", "build:admin"]);
});

test("coverage summary reports real subject, status, and eligible variant totals", async () => {
  const reportPath = path.join(root, "docs/SUBJECT_COVERAGE.md");
  const previousReport = await readFile(reportPath, "utf8");
  const summary = spawnSync(process.execPath, ["scripts/coverage-report.mjs", "--summary"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(summary.status, 0, summary.stderr);
  const report = JSON.parse(summary.stdout);
  assert.equal(report.subjects.length, 16);
  assert.equal(report.subjects.reduce((sum, subject) => sum + subject.questionCount, 0), report.totals.questionCount);
  assert.equal(
    report.subjects.reduce((sum, subject) => sum + Object.values(subject.statuses).reduce((a, b) => a + b, 0), 0),
    report.totals.questionCount,
  );
  const manifest = JSON.parse(await readFile(path.join(root, "site/data/manifest.json"), "utf8"));
  let practiceEligibleTotal = 0;
  let unassignedSourceVerifiedTotal = 0;
  for (const subject of report.subjects) {
    const metadata = manifest.subjects.find((entry) => entry.id === subject.id);
    const bankPath = path.join(root, "site/data", metadata.file.replace(/^\.\//u, ""));
    const bank = JSON.parse(await readFile(bankPath, "utf8"));
    const questions = bank.topics.flatMap((topic) => topic.questions);
    const practiceEligible = questions.filter((question) =>
      Number.isInteger(question.practiceVariant)
        && question.practiceVariant >= 1
        && question.practiceVariant <= MAX_PRACTICE_VARIANT
        && ["source-verified", "approved"].includes(question.reviewStatus)).length;
    const unassignedSourceVerified = questions.filter((question) =>
      !Number.isInteger(question.practiceVariant) && question.reviewStatus === "source-verified").length;
    assert.equal(subject.practiceEligibleQuestionCount, practiceEligible);
    assert.equal(subject.unassignedSourceVerifiedQuestionCount, unassignedSourceVerified);
    practiceEligibleTotal += practiceEligible;
    unassignedSourceVerifiedTotal += unassignedSourceVerified;
  }
  assert.equal(report.totals.practiceEligibleQuestionCount, practiceEligibleTotal);
  assert.equal(report.totals.unassignedSourceVerifiedQuestionCount, unassignedSourceVerifiedTotal);
  assert.equal(
    report.subjects.reduce((sum, subject) => sum + subject.variants.localPreview, 0),
    report.totals.variants.localPreview,
  );
  assert.equal(
    report.subjects.reduce((sum, subject) => sum + subject.variants.approved, 0),
    report.totals.variants.approved,
  );
  assert.equal(
    report.subjects.reduce((sum, subject) => sum + subject.variants.localPreviewPools, 0),
    report.totals.variants.localPreviewPools,
  );
  assert.equal(
    report.subjects.reduce((sum, subject) => sum + subject.variants.approvedPools, 0),
    report.totals.variants.approvedPools,
  );
  assert.equal(await readFile(reportPath, "utf8"), previousReport);
});
