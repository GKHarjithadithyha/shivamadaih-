// Copies the admin panel's source from ../portal, which stays the only place it is edited.
// The copies are generated: they are ignored by git and replaced on every run.
import { cpSync, existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "..", "portal");

const shared = [
  "app/admin",
  "app/api/v1/admin",
  "app/api/v1/health",
  "app/icon.svg",
  "components/admin",
  "config",
  "constants",
  "lib",
  "modules",
  "types",
  "proxy.ts",
  "eslint.config.mjs",
];
// Data for the public pages only. Nothing in the admin panel imports it.
const publicSiteModule = join("modules", "site");

if (!existsSync(join(source, "proxy.ts"))) {
  throw new Error(
    "../portal was not found. On Vercel, turn on 'Include files outside of the Root Directory in the Build Step'.",
  );
}

// Rebuilt from nothing, so a file removed from portal does not linger here.
for (const folder of ["app", "components", "config", "constants", "lib", "modules", "types"]) {
  rmSync(join(root, folder), { recursive: true, force: true });
}
for (const path of shared) {
  cpSync(join(source, path), join(root, path), {
    recursive: true,
    filter: (from) => !from.endsWith(publicSiteModule),
  });
}
