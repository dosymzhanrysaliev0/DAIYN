import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const git = (args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const checkpoint = await readFile(path.join(root, "docs/CHECKPOINT.md"), "utf8");
const firstEntry = checkpoint.split(/^## /m)[1];
if (!firstEntry) throw new Error("Could not find the current entry in docs/CHECKPOINT.md.");
const current = `## ${firstEntry.split("\n").slice(0, 8).join("\n")}`;

console.log(`Checkpoint · ${git(["branch", "--show-current"])} · ${git(["log", "-1", "--format=%h"])}`);
console.log(git(["status", "--short", "--branch"]) || "Worktree clean.");
console.log(current.split("\n").slice(0, 9).join("\n"));
