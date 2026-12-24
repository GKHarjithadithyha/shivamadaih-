// Run from portal with the owner's already authenticated Chrome. Never reuse an existing tab.
// Needs three things. None of them is started or installed by this script:
// 1. puppeteer-core, which is not a project dependency: npm install --no-save puppeteer-core
// 2. The app on http://localhost:3000.
// 3. Chrome started with --remote-debugging-port=9333 and its own --user-data-dir, signed in to the
//    admin panel by a person.
// Without --read-only it creates QA_TEST_ records in the connected database and then removes them.
import { randomBytes } from "node:crypto";
import { mkdtemp, writeFile, unlink, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const origin = "http://localhost:3000";
const stamp = Date.now();
const title = "QA_TEST_ " + stamp;
const readOnly = process.argv.includes("--read-only");
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const results = [];
const owned = new Map();
const uncertain = new Set();
let browser, page, post, directory;
const files = [];
let errors = 0;

function report(check, ok, details = {}) {
  const row = { check, result: ok ? "PASS" : "FAIL", ...details };
  results.push(row);
  console.log(JSON.stringify(row));
  if (!ok) process.exitCode = 1;
}
function assert(value) {
  if (!value) throw new Error("Check failed");
}
// Never log page text, exceptions, browser messages or dynamic URLs on failure.
async function test(label, action) {
  try {
    await action();
    report(label, true);
    return true;
  } catch {
    report(label, false);
    return false;
  }
}
async function open(path) {
  const response = await page.goto(origin + path, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForSelector("h1", { timeout: 15000 }).catch(() => {});
  await delay(400);
  return response?.status() ?? 0;
}
async function visit(path) {
  const status = await open(path);
  assert(status === 200 && page.url() === origin + path && (await page.$(".page-header h1")));
}
async function inspect(path, label) {
  for (const width of [390, 1366]) {
    errors = 0;
    let http = 0;
    try {
      await page.setViewport({ width, height: 900 });
      http = await open(path);
      const info = await page.evaluate(
        (mask) => {
          const heading = document.querySelector("h1")?.innerText.trim();
          return {
            h1: mask && heading ? "[redacted]" : heading || null,
            errorScreen:
              !document.querySelector(".page-header h1") ||
              !!document.querySelector(".empty[role=alert],nextjs-portal dialog"),
            overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
          };
        },
        label === "complaints/[id]" || page.url() !== origin + path,
      );
      report(
        label,
        http === 200 &&
          page.url() === origin + path &&
          !!info.h1 &&
          !info.errorScreen &&
          !info.overflow &&
          !errors,
        { width, http, ...info, consoleErrors: errors },
      );
    } catch {
      report(label, false, { width, http, consoleErrors: errors });
    }
  }
}
async function reads() {
  const sections = [
    "works",
    "events",
    "public-meetings",
    "upcoming-projects",
    "news",
    "albums",
    "publications",
  ];
  const routes = [
    "dashboard",
    "complaints",
    ...sections,
    "archive",
    "constituency",
    "media",
    "homepage",
    "departments",
    "staff",
    "settings",
  ];
  for (const route of routes) {
    const path = "/admin/" + route;
    await inspect(path, route);
    if (route === "staff" && page.url() === origin + path && (await page.$(".pagination a")))
      await test("Staff audit pagination", () => visit(path + "?page=2"));
    if (page.url() === origin + path && (await page.$("form.filters"))) {
      const detail = await page.$$eval("a.row-title", (links) => links[0]?.pathname);
      const next = await page.$(".pagination a[href*='page=2']");
      await test(route + " pagination", async () => {
        if (next) {
          await Promise.all([page.waitForSelector(".pagination a[href*='page=1']"), next.click()]);
          assert(page.url() === origin + path + "?page=2");
        } else await visit(path + "?page=2");
      });
      await test(route + " search and filter", async () => {
        await visit(path);
        const params = await page.$eval(
          "form.filters",
          (form, q) => {
            if (form.method !== "get" || form.action !== location.href) throw Error();
            form.elements.q.value = q;
            const filter = form.querySelector("select");
            if (filter) filter.selectedIndex = 1;
            const query = new URLSearchParams(new FormData(form)).toString();

            return query;
          },
          title,
        );
        const [response] = await Promise.all([
          page.waitForNavigation({ waitUntil: "domcontentloaded" }),
          page.click('form.filters button[type="submit"]'),
        ]);
        assert(response?.status() === 200 && page.url() === origin + path + "?" + params);
        await page.waitForSelector("form.filters input[name=q]");
        assert((await page.$eval("form.filters input[name=q]", (input) => input.value)) === title);
        assert((await page.$eval("form.filters select", (select) => select.selectedIndex)) === 1);
        assert(await page.$(".empty-title"));
      });
      if (sections.includes(route) || route === "complaints") {
        if (detail?.startsWith(path + "/") && uuid.test(detail.slice(path.length + 1)))
          await inspect(detail, route + "/[id]");
        else report(route + "/[id]", false, { reason: "No detail link available" });
      }
    } else if (sections.includes(route) || route === "complaints") report(route + "/[id]", false);
    if (sections.includes(route)) await inspect(path + "/new", route + "/new");
  }
}
async function button(scope, label) {
  await page.$$eval(
    scope + " button",
    (buttons, label) => {
      const matches = buttons.filter(
        (b) => b.textContent.trim() === label && !b.disabled && b.getClientRects().length,
      );
      if (matches.length !== 1) throw Error();
      matches[0].click();
    },
    label,
  );
}
async function toast(message) {
  await page.waitForFunction(
    (text) =>
      Array.from(document.querySelectorAll(".toast-success span")).some(
        (s) => s.textContent === text,
      ),
    {},
    message,
  );
}
async function fill(selector, value) {
  await page.$eval(
    selector,
    (field, value) => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value").set.call(field, value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    },
    value,
  );
}
const fields = {
  'input[id$="-title-en"]': title,
  'textarea[id$="-description-en"]': "English draft " + stamp,
  'input[id$="-title-kn"]': "ಪರೀಕ್ಷೆ " + stamp,
  'textarea[id$="-description-kn"]': "ಕರಡು ವಿವರಣೆ",
};
async function verifyPost(status) {
  assert(post && page.url() === origin + post);
  assert(
    (await page.$eval(".page-header input[name=id]", (e) => e.value)) === post.split("/").at(-1),
  );
  assert((await page.$eval(".card-title .badge", (e) => e.textContent)) === status);
  for (const [selector, value] of Object.entries(fields))
    assert((await page.$eval(selector, (e) => e.value)) === value);
}
async function makeImages() {
  const { default: sharp } = await import("sharp");
  directory = await mkdtemp(join(tmpdir(), "admin-qa-"));
  for (const ext of ["jpg", "png", "webp", "png"]) {
    const name = "qa" + stamp + "x" + files.length + "." + ext;
    const path = join(directory, name);
    files.push({ name, path });
    await sharp(randomBytes(96 * 72 * 3), { raw: { width: 96, height: 72, channels: 3 } }).toFile(
      path,
    );
  }
}
async function upload(batch, duplicate = false) {
  const input = await page.waitForSelector(".dropzone input[type=file]:enabled");
  const pending = new Set(batch.map((f) => f.name));
  const responses = [];
  const collect = (response) => {
    if (response.url() !== origin + "/api/v1/admin/media" || response.request().method() !== "POST")
      return;
    responses.push(
      response
        .json()
        .then(({ data }) => {
          if (!data || !pending.has(data.name) || !uuid.test(data.id)) return false;
          pending.delete(data.name);
          if (response.status() === 201 && !data.duplicate) {
            owned.set(data.id, data.name);
            uncertain.delete(data.name);
            return !duplicate;
          }
          return (
            duplicate &&
            response.status() === 200 &&
            data.duplicate?.id === data.id &&
            owned.get(data.id) === data.name
          );
        })
        .catch(() => false),
    );
  };
  page.on("response", collect);
  for (const file of batch) uncertain.add(file.name);
  try {
    await input.uploadFile(...batch.map((f) => f.path));
    for (let i = 0; i < 600 && responses.length < batch.length; i++) await delay(100);
    const valid = await Promise.all(responses);
    assert(!pending.size && valid.every(Boolean));
    for (const file of batch) uncertain.delete(file.name);
  } finally {
    page.off("response", collect);
  }
}
async function cms() {
  await visit("/admin/events/new");
  assert(!(await page.$(".page-header input[name=id]")));
  for (const lang of ["en", "kn"]) {
    await page.click(".tabs button[lang=" + lang + "]");
    for (const [selector, value] of Object.entries(fields)) {
      if (selector.includes("-" + lang + '"')) await fill(selector, value);
    }
  }
  uncertain.add(title);
  await button(".save-bar", "Save draft");
  await page.waitForFunction(
    () =>
      location.pathname !== "/admin/events/new" &&
      !!document.querySelector(".page-header input[name=id]"),
  );
  const path = new URL(page.url()).pathname;
  assert(path.startsWith("/admin/events/") && uuid.test(path.slice("/admin/events/".length)));
  post = path;
  await visit(path);
  await verifyPost("Draft");
  uncertain.delete(title);
  report("Bilingual draft persisted", true);
  const description = 'textarea[id$="-description-en"]';
  fields[description] += " edited";
  await fill(description, fields[description]);
  await upload(files.slice(0, 1));
  report("Single JPEG", true);
  await upload(files.slice(1, 3));
  await page.waitForSelector('[aria-label="Make photograph 3 the cover"]');
  report("PNG and WebP together", true);
  await page.click('[aria-label="Make photograph 3 the cover"]');
  await page.click('[aria-label="Move photograph 3 up"]');
  await verifyPost("Draft");
  await button(".save-bar", "Save draft");
  await toast("Saved.");
  await visit(post);
  await verifyPost("Draft");
  const order = await page.$$eval(".photos img", (imgs) => imgs.map((img) => img.alt));
  assert(order.join() === [files[0].name, files[2].name, files[1].name].join());
  assert(await page.$(".photos li:nth-child(2) .photo-cover"));
  report("Edit, cover and order persisted", true);
  for (const [label, status] of [
    ["Archive", "Archived"],
    ["Restore to drafts", "Draft"],
  ]) {
    await button(".save-bar", label);
    await toast("Saved.");
    await visit(post);
    await verifyPost(status);
    report(label, true);
  }
}
async function deletePost() {
  await visit(post);
  const status = await page.$eval(".card-title .badge", (e) => e.textContent);
  assert(["Draft", "Archived"].includes(status));
  // An unsuccessful edit can leave the initial description intact.
  const description = 'textarea[id$="-description-en"]';
  const saved = await page.$eval(description, (e) => e.value);
  assert([fields[description], "English draft " + stamp].includes(saved));
  fields[description] = saved;
  await verifyPost(status);
  await button(".page-header form", "Delete");
  await page.waitForSelector(".page-header dialog[open]");
  await button(".page-header dialog[open]", "Delete");
  await toast("Deleted. Its photographs are still in the media library.");
  await visit("/admin/events?q=" + stamp);
  assert(!(await page.$('a[href="' + post + '"]')));
  post = null;
  uncertain.delete(title);
}
async function card(id) {
  assert(owned.has(id));
  await visit("/admin/media?q=" + owned.get(id).split(".")[0]);
  const selector = '.media-grid > li:has(input[name=id][value="' + id + '"])';
  assert((await page.$eval(selector + " .file-name", (e) => e.textContent)) === owned.get(id));
  assert(
    await page.$$eval(
      selector + " form",
      (forms, id) =>
        forms.length === 3 && forms.every((f) => f.querySelector("input[name=id]")?.value === id),
      id,
    ),
  );
  await page.$eval(selector + " details", (details) => {
    details.open = true;
  });
  return selector;
}
async function describe(id) {
  const selector = await card(id);
  const values = {
    alt_text_en: title,
    alt_text_kn: "ಪರೀಕ್ಷೆ",
    location_en: "QA place",
    location_kn: "ಸ್ಥಳ",
  };
  for (const [key, value] of Object.entries(values))
    await fill(selector + " [name=" + key + "]", value);
  await button(selector, "Save details");
  await toast("Photo details saved.");
  await card(id);
  for (const [key, value] of Object.entries(values))
    assert((await page.$eval(selector + " [name=" + key + "]", (e) => e.value)) === value);
}
async function library() {
  await visit("/admin/media");
  assert(await page.$(".media-grid, .empty-title"));
  report("Library list", true);
  await upload([files[3]]);
  await toast("1 photograph uploaded.");
  await page.waitForSelector(".dropzone input:enabled");
  report("Media library upload", true);
  await upload([files[3]], true);
  await page.waitForFunction(
    (name) =>
      document
        .querySelector(".dropzone")
        .textContent.includes(name + " is already in the library."),
    {},
    files[3].name,
  );
  report("Duplicate reused owned ID and warned", true);
  await describe([...owned].find(([, name]) => name === files[3].name)[0]);
}
async function removeMedia(id) {
  const selector = await card(id);
  assert(await page.$eval(selector + " .meta", (e) => e.textContent.includes("Not used")));
  await button(selector, "Delete permanently");
  await page.waitForSelector(selector + " dialog[open]");
  await button(selector + " dialog[open]", "Delete permanently");
  await toast("Photograph deleted permanently.");
  await visit("/admin/media?q=" + owned.get(id).split(".")[0]);
  assert(!(await page.$(selector)));
  owned.delete(id);
}
async function writes() {
  try {
    await makeImages();
    await test("CMS round trip", cms);
    const first = [...owned].find(([, name]) => name === files[0].name);
    if (first) await test("CMS photo caption and place", () => describe(first[0]));
    await test("Library search and bilingual caption and place", library);
  } finally {
    if (post) await test("Remove QA draft", deletePost);
    for (const [id, name] of owned) await test("Remove " + name, () => removeMedia(id));
    if (directory)
      await test("Remove temporary files", async () => {
        for (const file of files) await unlink(file.path);
        await rmdir(directory);
        directory = null;
      });
  }
}
try {
  assert(process.argv.slice(2).every((arg) => arg === "--read-only"));
  const { default: puppeteer } = await import("puppeteer-core");
  browser = await puppeteer.connect({ browserURL: "http://127.0.0.1:9333" });
  page = await browser.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") errors++;
  });
  page.on("pageerror", () => errors++);
  page.on(
    "dialog",
    (dialog) =>
      void (dialog.type() === "beforeunload" ? dialog.accept() : dialog.dismiss()).catch(() => {}),
  );
  await reads();
  if (!readOnly) await writes();
} catch {
  report("Acceptance run interrupted", false);
} finally {
  await page?.close().catch(() => report("Close QA tab", false));
  await browser?.disconnect();
  const leftovers = {
    post,
    media: Object.fromEntries(owned),
    unconfirmed: [...uncertain],
    directory,
  };
  if (!readOnly)
    report("Cleanup", !post && !owned.size && !uncertain.size && !directory, leftovers);
  const failed = results.filter((row) => row.result === "FAIL").length;
  const summary = { readOnly, stamp, passed: results.length - failed, failed, leftovers };
  const output = join(tmpdir(), "admin-accept-" + stamp + ".json");
  await writeFile(output, JSON.stringify({ summary, results }, null, 2));
  console.log(
    JSON.stringify({ check: "Summary", result: failed ? "FAIL" : "PASS", ...summary, output }),
  );
}
