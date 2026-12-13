import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDir = path.join(apiRoot, "src", "db", "migrations");
const destinationDir = path.join(apiRoot, "dist", "db", "migrations");

mkdirSync(destinationDir, { recursive: true });

for (const file of readdirSync(sourceDir).filter((entry) => entry.endsWith(".sql"))) {
  copyFileSync(path.join(sourceDir, file), path.join(destinationDir, file));
}
