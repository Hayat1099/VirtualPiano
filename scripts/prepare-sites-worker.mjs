import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverDir = path.join(root, "dist", "server");

await mkdir(serverDir, { recursive: true });
await copyFile(
  path.join(root, "scripts", "sites-worker.mjs"),
  path.join(serverDir, "index.js"),
);
