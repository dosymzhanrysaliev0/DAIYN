import { execFile } from "node:child_process";
import { copyFile, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const root = new URL("../", import.meta.url);
const output = new URL("dist-admin/", root);
await rm(output, { recursive: true, force: true });
await mkdir(output);
for (const [source, file] of [
  ["admin/panel.html", "index.html"],
  ["admin/panel.js", "panel.js"],
  ["admin/prompt-similarity.js", "prompt-similarity.js"],
  ["admin/panel.css", "panel.css"],
  ["site/core.js", "core.js"],
  ["site/data/manifest.json", "manifest.json"],
  ["site/data/subject-specifications.json", "subject-specifications.json"],
]) {
  await copyFile(new URL(source, root), new URL(file, output));
}
await promisify(execFile)(process.execPath, [
  fileURLToPath(new URL("scripts/admin.mjs", root)),
  "export",
  fileURLToPath(new URL("questions.json", output)),
]);
console.log("Әкімшілік панель dist-admin/ бумасына құрастырылды.");
