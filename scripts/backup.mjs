import { cp, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const destination = path.join(root, "backups", stamp);
await mkdir(destination, { recursive: true });
for (const entry of ["site", "schemas", "docs", "scripts", "test", "admin", "package.json", "package-lock.json", "README.md", "AGENTS.md", ".gitignore", ".github"]) {
  try { await cp(path.join(root, entry), path.join(destination, entry), { recursive: true, force: false }); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
}
console.log(`Local source backup created: ${path.relative(root, destination)}`);
