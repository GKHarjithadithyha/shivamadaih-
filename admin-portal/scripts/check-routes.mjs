// Runs after the build. Fails it if the deployment holds anything but the admin panel and its
// API, or if the sign-in page or the request proxy is missing.
import { existsSync, readFileSync } from "node:fs";

const read = (file) =>
  JSON.parse(readFileSync(new URL(`../.next/server/${file}`, import.meta.url)));
const routes = Object.keys(read("app-paths-manifest.json"));

const allowed =
  /^\/(admin\/|api\/v1\/admin\/|api\/v1\/health\/route$|icon\.svg\/route$|_not-found\/|_global-error\/)/;
const extra = routes.filter((route) => !allowed.test(route));
const missing = ["/admin/(auth)/login/page", "/api/v1/admin/media/route"].filter(
  (route) => !routes.includes(route),
);
const hasProxy = existsSync(new URL("../.next/server/middleware.js", import.meta.url));

if (extra.length || missing.length || !hasProxy) {
  console.error("Admin route check failed.", { extra, missing, hasProxy });
  process.exit(1);
}
console.log(`Admin route check passed: ${routes.length} routes, all admin, proxy present.`);
