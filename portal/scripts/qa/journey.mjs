// --approved creates one permanent synthetic complaint. Never retry the submission.
// Complaints cannot be deleted, so run it only after the project owner has approved that record.
// It needs the same three things as admin-accept.mjs; see the notes at the top of that file.
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

const origin = "http://localhost:3000";
const list = "/admin/complaints";
const stamp = Date.now();
const description = "Synthetic complaint for acceptance testing " + stamp;
const remarks = "Work has started on the synthetic case " + stamp;
const notes = "Synthetic case completed and checked " + stamp;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
let browser, admin, guestContext, freshContext, detail;
let check = "Explicit approval";

// Only fixed step labels ever reach stdout. Never print exceptions or browser data.
function report(ok) {
  console.log(JSON.stringify({ check, result: ok ? "PASS" : "FAIL" }));
  if (!ok) process.exitCode = 1;
}
function assert(value) {
  if (!value) throw Error();
}
function next(label) {
  report(true);
  check = label;
}
async function visit(page, path) {
  const response = await page.goto(origin + path, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  assert(response?.status() === 200 && page.url() === origin + path);
}
async function submit(label, message) {
  assert(admin.url() === origin + detail);
  await admin.$$eval(
    "form button[type=submit]:enabled",
    (buttons, label, id) => {
      const matches = buttons.filter((button) => button.textContent.trim() === label);
      if (matches.length !== 1 || matches[0].form.elements.namedItem("id")?.value !== id)
        throw Error();
      matches[0].click();
    },
    label,
    detail.split("/").at(-1),
  );
  await admin.waitForFunction(
    (text) =>
      [...document.querySelectorAll(".toast-success span")].some((s) => s.textContent === text),
    {},
    message,
  );
}
async function transition(status, label, response) {
  const selector = "select[name=status]";
  await admin.waitForSelector(selector + " option[value=" + status + "]");
  assert((await admin.select(selector, status))[0] === status);
  if (response) await admin.type("textarea[name=remarks]", response);
  await submit("Update status", "Status changed to " + label + ".");
  await admin.waitForFunction(
    (label) => document.querySelector(".page-header .badge")?.textContent === label,
    {},
    label,
  );
}

try {
  assert(process.argv.length === 3 && process.argv[2] === "--approved");
  next("Prepare browser and photograph");
  const { default: puppeteer } = await import("puppeteer-core");
  const { default: sharp } = await import("sharp");
  const jpeg = await sharp(randomBytes(96 * 72 * 3), {
    raw: { width: 96, height: 72, channels: 3 },
  })
    .jpeg()
    .toBuffer();
  browser = await puppeteer.connect({ browserURL: "http://127.0.0.1:9333" });
  admin = await browser.newPage();
  await visit(admin, list);
  const categoryId = await admin.$eval(
    "form.filters select[name=category]",
    (s) => s.options[1]?.value,
  );
  assert(uuid.test(categoryId));
  guestContext = await browser.createBrowserContext();
  const guest = await guestContext.newPage();
  await visit(guest, "/services");

  next("Submit guest complaint");
  const { reference, trackingToken } = await guest.evaluate(
    async (fields) => {
      const body = new FormData();
      for (const [key, value] of Object.entries(fields)) body.append(key, value);
      const result = await fetch("/api/v1/complaints", { method: "POST", body, redirect: "error" });
      const { success, data } = await result.json();
      if (!result.ok || !success || data.photoSaved !== false) throw Error();
      return { reference: data.reference, trackingToken: data.trackingToken };
    },
    {
      name: "QA_TEST_" + stamp,
      phone: "9000000000",
      categoryId,
      departmentId: "",
      description,
      address: "Synthetic QA address",
      landmark: "",
      latitude: "",
      longitude: "",
      consent: "true",
      website: "",
    },
  );
  assert(
    typeof reference === "string" &&
      reference &&
      typeof trackingToken === "string" &&
      trackingToken,
  );

  next("Find and verify synthetic complaint");
  await visit(admin, list + "?q=" + encodeURIComponent(reference));
  detail = await admin.$$eval(
    "a.row-title",
    (links, ref) => {
      const matches = links.filter((a) => a.textContent.trim() === ref);
      return matches.length === 1 ? matches[0].pathname : null;
    },
    reference,
  );
  assert(detail?.startsWith(list + "/") && uuid.test(detail.slice(list.length + 1)));
  await visit(admin, detail);
  await admin.waitForSelector("select[name=department]");
  await delay(400);
  assert(
    await admin.evaluate(
      (ref, text) =>
        document.querySelector(".page-header h1")?.textContent === ref &&
        document.querySelector(".card p.prewrap")?.textContent === text &&
        document.querySelector(".page-header .badge")?.textContent === "Received",
      reference,
      description,
    ),
  );

  next("Assign department");
  const department = "select[name=department]";
  const id = await admin.$eval(department, (s) => s.options[1]?.value);
  assert(uuid.test(id) && (await admin.select(department, id))[0] === id);
  await submit("Save assignment", "Assignment saved.");
  await visit(admin, detail);
  await admin.waitForSelector(department);
  assert((await admin.$eval(department, (s) => s.value)) === id);
  await delay(400);
  next("Start review");
  await transition("under_review", "Under review");
  next("Start work with public response");
  await transition("in_progress", "In progress", remarks);

  next("Upload resolution photograph");
  assert(admin.url() === origin + detail);
  await admin.$eval(
    ".dropzone input[type=file]:enabled",
    (input, bytes) => {
      const transfer = new DataTransfer();
      transfer.items.add(
        new File([new Uint8Array(bytes)], "resolution.jpg", { type: "image/jpeg" }),
      );
      input.files = transfer.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    },
    [...jpeg],
  );
  await admin.waitForSelector('.private-files img[alt="Resolution photograph 1"]');
  next("Save resolution notes");
  await admin.type("textarea[name=resolution_notes]", notes);
  await submit("Save details", "Details saved.");
  next("Resolve complaint");
  await transition("resolved", "Resolved");

  next("Verify guest resolution and photograph");
  await guest.goto(origin + "/services#track=" + trackingToken, { waitUntil: "domcontentloaded" });
  await guest.waitForFunction(
    (ref, response, note) => {
      const box = [...document.querySelectorAll(".box")].find(
        (el) =>
          el.querySelector("span.break-all")?.textContent === ref && el.getClientRects().length,
      );
      const photo = box?.querySelector('img[alt="Resolved 1"]');
      if (!photo) return false;
      photo.scrollIntoView();
      return (
        box.querySelector(":scope > strong")?.innerText.endsWith("Resolved") &&
        box.querySelector("ol.timeline")?.innerText.includes(response) &&
        box.innerText.includes(note) &&
        photo.getClientRects().length &&
        photo.complete &&
        photo.naturalWidth > 0
      );
    },
    {},
    reference,
    remarks,
    notes,
  );

  next("Reject altered tracking link");
  freshContext = await browser.createBrowserContext();
  const fresh = await freshContext.newPage();
  await visit(fresh, "/services");
  const altered = trackingToken.slice(0, -1) + (trackingToken.endsWith("0") ? "1" : "0");
  assert(
    await fresh.evaluate(async (token) => {
      const result = await fetch("/api/v1/complaints/track/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        redirect: "error",
      });
      return result.status === 401;
    }, altered),
  );
  next("Reject tracking without cookies");
  assert(
    await fresh.evaluate(
      async () =>
        (await fetch("/api/v1/complaints/track", { credentials: "omit", redirect: "error" }))
          .status === 401,
    ),
  );
  report(true);
} catch {
  report(false);
} finally {
  if (browser) {
    check = "Close QA tabs and disconnect";
    const closed = await Promise.allSettled([
      admin?.close(),
      guestContext?.close(),
      freshContext?.close(),
    ]);
    try {
      await browser.disconnect();
      report(closed.every((result) => result.status === "fulfilled"));
    } catch {
      report(false);
    }
  }
}
