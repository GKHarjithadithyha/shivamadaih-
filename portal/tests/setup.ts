import fs from "node:fs";
import path from "node:path";

import dotenv from "dotenv";
import { vi } from "vitest";

vi.mock("server-only", () => ({}));

const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  dotenv.config({ path: envLocalPath, override: false, quiet: true });
}
