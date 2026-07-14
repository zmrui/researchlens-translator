import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const tests = readdirSync(resolve(root, "tests"))
  .filter(name => /\.test\.(?:cjs|mjs|js)$/.test(name))
  .sort()
  .map(name => resolve(root, "tests", name));

const result = spawnSync(process.execPath, ["--test", ...tests], {
  cwd: root,
  stdio: "inherit"
});

process.exitCode = result.status ?? 1;
