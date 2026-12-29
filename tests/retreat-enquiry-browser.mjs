import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, sep } from "node:path";
import { submitEventEnquiry } from "../src/lib/eventEnquiry.ts";

const { chromium } = createRequire(import.meta.url)("playwright");
const baseline = resolve("../issue-60-voucher-details/dist");
const candidate = resolve("dist");
const origin = "https://review.test";
const openers = [".psl-events__hero button", ".psl-events__enquire button", ".ph-book", ".psl-footer__book"];

async function exercise(browser, root, width, language) {
  const page = await browser.newPage({
    viewport: { width, height: 844 },
    offline: true,
    serviceWorkers: "block",
    reducedMotion: "reduce",
    locale: language === "en" ? "en-GB" : "es-ES",
    hasTouch: width === 390,
  });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.addInitScript(() => { window.drafts = []; });
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || route.request().method() !== "GET") return route.abort();
    const file = resolve(root, "." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""));
    if (!file.startsWith(root + sep) || !existsSync(file)) return route.abort();
    if (!file.endsWith(".js")) return route.fulfill({ path: file });
    // Intercept the only mail handoff before the browser can invoke a desktop mail client.
    const source = readFileSync(file, "utf8");
    const handoff = /window\.location\.href\s*=\s*([\w$]+\.mailto)\b/g;
    assert.equal(source.match(handoff)?.length, 1, "Expected exactly one enquiry handoff");
    return route.fulfill({
      contentType: "application/javascript",
      body: source.replace(handoff, "window.drafts.push($1)"),
    });
  });
  const form = page.locator(".psl-events__form");
  const field = name => form.locator("#events-" + name);
  const submit = form.locator(".psl-events__submit button");
  const drafts = () => page.evaluate(() => window.drafts);
  const focus = locator => locator.evaluate(el => el === document.activeElement);
  const click = locator => width === 390 ? locator.tap() : locator.click();
  const en = language === "en";
  try {
    await page.goto(origin + "/retreats/");
    for (const selector of openers) {
      const opener = page.locator(selector);
      await click(opener);
      await form.waitFor();
      await page.waitForFunction(() => document.activeElement?.id === "events-name");
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (selector === openers[0]) await field("name").fill("Ada Organiser");
      assert.equal(await field("name").inputValue(), "Ada Organiser");
      if (selector === openers[0]) await page.keyboard.press("Escape");
      else await click(form.locator(".psl-events__close"));
      await form.waitFor({ state: "hidden" });
      // The old lower opener was removed from the DOM during the form session.
      if (root === candidate || selector !== openers[1]) assert.ok(await focus(opener), selector + " focus return");
    }

    await click(page.locator(openers[0]));
    await page.waitForFunction(() => document.activeElement?.id === "events-name");
    const fields = ["name", "email", "location", "when", "guests", "plans"];
    for (const name of fields) {
      assert.ok(await field(name).evaluate(el => el.labels.length > 0), name + " label");
    }
    assert.equal(await field("guests").getAttribute("inputmode"), "numeric");
    await field("name").fill("");
    await click(submit);
    assert.ok(await focus(field("name")));
    const invalid = fields.slice(0, 5);
    for (const name of invalid) {
      assert.equal(await field(name).getAttribute("aria-invalid"), "true");
      const ids = (await field(name).getAttribute("aria-describedby")).split(/\s+/);
      assert.ok(await page.evaluate(ids => ids.some(id => document.getElementById(id)?.textContent.trim()), ids));
    }
    assert.notEqual(await field("plans").getAttribute("aria-invalid"), "true");
    assert.ok(await form.getByText(en ? "Enter your name." : "Escribe tu nombre.", { exact: true }).isVisible());
    assert.deepEqual(await drafts(), []);
    const input = {
      name: "Ada Organiser", email: "ada@example.test", location: "Jávea & Dénia",
      when: en ? "undecided" : "por decidir", guests: "3", gathering: "", plans: "",
    };
    for (const name of invalid) await field(name).fill(input[name]);
    await field("email").fill("invalid");
    await click(submit);
    assert.ok(await focus(field("email")));
    await field("email").fill(input.email);
    for (const value of ["2", "3.5"]) {
      await field("guests").fill(value);
      await click(submit);
      assert.ok(await focus(field("guests")));
      assert.ok(await form.getByText(en ? "Enter at least 3 guests." : "Indica al menos 3 personas.", { exact: true }).isVisible());
      assert.deepEqual(await drafts(), []);
    }
    await field("guests").fill("3");
    await click(submit);
    await form.getByRole("status").waitFor();
    assert.deepEqual(await drafts(), [submitEventEnquiry(input, language).mailto]);
    await click(submit);
    assert.equal((await drafts()).length, 1, "Duplicate draft suppressed");
    input.plans = "Yoga & lunch\nAfter 16:00";
    await field("plans").fill(input.plans);
    assert.equal(await form.getByRole("status").count(), 0);
    await click(submit);
    assert.deepEqual(await drafts(), [submitEventEnquiry({ ...input, plans: "" }, language).mailto, submitEventEnquiry(input, language).mailto]);
    assert.deepEqual(errors, []);
    return await drafts();
  } finally {
    await page.context().close();
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  for (const width of [390, 1280]) {
    for (const language of ["en", "es"]) {
      const previous = await exercise(browser, baseline, width, language);
      const current = await exercise(browser, candidate, width, language);
      assert.deepEqual(current, previous);
      console.log(width, language, "openers, focus, validation and draft parity passed");
    }
  }
} finally {
  await browser.close();
}
