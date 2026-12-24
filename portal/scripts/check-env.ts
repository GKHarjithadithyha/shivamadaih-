// Prints which environment variables are set and well formed, never their values.
// Usage: npm run check:env               reads ./.env.local, then the process environment
//        npm run check:env -- --file X   reads file X, then the process environment
// As in Next.js, a variable already set in the process environment wins over the file.
import fs from "node:fs";
import path from "node:path";

import { parse } from "dotenv";

import { checkEnvironment, formatReport } from "../lib/validation/env-check";

const flag = process.argv.indexOf("--file");
const file = path.resolve(flag >= 0 ? (process.argv[flag + 1] ?? "") : ".env.local");
if (flag >= 0 && !fs.existsSync(file)) {
  console.error(`File not found: ${file}`);
  process.exit(1);
}
const fromFile = fs.existsSync(file) ? parse(fs.readFileSync(file)) : {};
const fromProcess = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value !== undefined && value.trim() !== ""),
);

console.log(`Source: ${fs.existsSync(file) ? file : "process environment only"}\n`);
const report = checkEnvironment({ ...fromFile, ...fromProcess });
console.log(formatReport(report));
process.exitCode = report.problems ? 1 : 0;
