import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const git = (args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const coverage = spawnSync(process.execPath, ["scripts/coverage-report.mjs", "--summary"], {
  cwd: root,
  encoding: "utf8",
});
if (coverage.status !== 0) {
  throw new Error(coverage.stderr.trim() || "Could not calculate question-bank status.");
}
const report = JSON.parse(coverage.stdout);
const { totals } = report;
const statusNames = ["draft", "auto-validated", "source-verified", "reviewed", "approved", "rejected"];
const statuses = statusNames.map((status) => `${status}: ${totals.statuses[status]}`).join(" · ");

console.log(`DAIYN Dev Kit · ${git(["branch", "--show-current"])}`);
console.log(`HEAD: ${git(["log", "-1", "--format=%h %s"])}`);
console.log(`Worktree: ${git(["status", "--short", "--branch"]) || "clean"}`);
console.log(`Subjects: ${report.subjects.length} · Questions: ${totals.questionCount}`);
console.log(`Practice-eligible questions: ${totals.practiceEligibleQuestionCount} · unassigned source-verified: ${totals.unassignedSourceVerifiedQuestionCount}`);
console.log(`Variants ready (20+): ${totals.variants.localPreview} local preview · ${totals.variants.approved} public approved`);
console.log(`Complete 250-question pools: ${totals.variants.localPreviewPools} local preview · ${totals.variants.approvedPools} public approved`);
console.log(`Review status: ${statuses}`);
console.log("Question counts are read directly from the banks; no AI or generated-report write is involved.");
