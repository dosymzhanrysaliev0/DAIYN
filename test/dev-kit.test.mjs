import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { checksForChangedFiles } from "../scripts/check-changed.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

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
  assert.equal(
    report.subjects.reduce((sum, subject) => sum + subject.variants.localPreview, 0),
    report.totals.variants.localPreview,
  );
  assert.equal(
    report.subjects.reduce((sum, subject) => sum + subject.variants.approved, 0),
    report.totals.variants.approved,
  );
  assert.equal(await readFile(reportPath, "utf8"), previousReport);
});
