import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const jsFiles = [];
async function collect(folder) {
  for (const item of await readdir(folder, { withFileTypes: true })) {
    if (["node_modules", "dist", "dist-dev", "dist-preview", "dist-admin", "backups", ".git"].includes(item.name)) continue;
    const full = path.join(folder, item.name);
    if (item.isDirectory()) await collect(full);
    else if (item.name.endsWith(".js") || item.name.endsWith(".mjs")) jsFiles.push(full);
  }
}
await collect(root);
const errors = [];
for (const file of jsFiles) {
  const checked = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (checked.status !== 0) errors.push(`${path.relative(root, file)}: ${checked.stderr.trim()}`);
}
for (const file of ["site/index.html", "site/privacy.html", "site/404.html"]) {
  const html = await readFile(path.join(root, file), "utf8");
  if (!/<!doctype html>/i.test(html) || !/<html lang="kk">/i.test(html)) errors.push(`${file}: missing doctype or lang`);
}
if (errors.length) { console.error(errors.join("\n")); process.exitCode = 1; }
else console.log(`Lint checks passed for ${jsFiles.length} JavaScript modules and 3 HTML documents.`);
