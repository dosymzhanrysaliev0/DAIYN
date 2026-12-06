import { realpath, rm, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = await realpath(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."));
const target = path.join(root, "dist");
if (path.dirname(target) !== root || path.basename(target) !== "dist") throw new Error("Refusing unsafe cleanup path.");
try {
  const info = await stat(target);
  if (!info.isDirectory()) throw new Error("dist is not a directory");
  if (await realpath(target) !== target) throw new Error("Refusing to follow a dist symlink.");
  await rm(target, { recursive: true, force: true });
  console.log("Removed only project dist/ output.");
} catch (error) {
  if (error.code === "ENOENT") console.log("Nothing to clean.");
  else throw error;
}
