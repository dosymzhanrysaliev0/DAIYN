import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function checksForChangedFiles(files) {
  const changed = files.map((file) => file.replaceAll("\\", "/"));
  const has = (pattern) => changed.some((file) => pattern.test(file));
  const codeChanged = has(/^(site|scripts|admin|test)\//) || changed.includes("package.json");
  if (!codeChanged) return [];

  const checks = new Set(["test", "lint"]);
  if (has(/^(site|scripts|admin)\//) || changed.includes("package.json")) checks.add("typecheck");
  if (has(/^site\/data\//) || has(/^scripts\/validate\.mjs$/) || changed.includes("package.json")) checks.add("validate");
  if (has(/^site\/data\//)) checks.add("coverage");
  if (has(/^site\//) || has(/^scripts\/(build|seo-pages|check-build)\.mjs$/) || changed.includes("package.json")) {
    checks.add("build");
    checks.add("check:build");
  }
  if (has(/^site\/(app\.js|index\.html|privacy\.html|styles\.css|theme\.js|sw\.js)$/) || has(/^site\/data\//)) {
    checks.add("build:private-preview");
    checks.add("test:browser");
  }
  if (has(/^admin\//) || has(/^scripts\/build-admin\.mjs$/)) checks.add("build:admin");
  return ["test", "lint", "typecheck", "validate", "coverage", "build", "check:build", "build:private-preview", "test:browser", "build:admin"]
    .filter((check) => checks.has(check));
}

function changedFiles() {
  const tracked = execFileSync("git", ["diff", "--no-renames", "--name-only", "-z", "HEAD", "--"], { cwd: root, encoding: "utf8" });
  const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard", "-z"], { cwd: root, encoding: "utf8" });
  return [...new Set(`${tracked}${untracked}`.split("\0").filter(Boolean))].sort();
}

function run() {
  const files = changedFiles();
  if (!files.length) {
    console.log("No changed files; skipped checks.");
    return;
  }
  const checks = checksForChangedFiles(files);
  if (!checks.length) {
    console.log(`Documentation-only changes (${files.length} file(s)); no code checks selected.`);
    return;
  }
  console.log(`Changed files: ${files.length}`);
  console.log(`Selected checks: ${checks.map((check) => `npm run ${check}`).join(", ")}`);
  for (const check of checks) {
    const result = spawnSync("npm", ["run", check], { cwd: root, stdio: "inherit" });
    if (result.error) throw result.error;
    if (result.status !== 0) {
      process.exitCode = result.status ?? 1;
      return;
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) run();
