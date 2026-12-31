import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const outputs = new URL("../../../../outputs/", import.meta.url);
const preview = new URL("pluma-design-system-phase3/index.html", outputs);
const require = createRequire(import.meta.url);
const pilot = createRequire(new URL("pluma-design-system-phase2/pilot/package.json", outputs));
function resolvePackage(id) {
  for (const loader of [require, pilot]) {
    try {
      return loader.resolve(id);
    } catch (error) {
      if (error.code !== "MODULE_NOT_FOUND") throw error;
    }
  }
}

const { chromium } = require(resolvePackage("playwright") ?? "playwright");
const axePath = resolvePackage("axe-core/axe.min.js");
if (!axePath) console.warn("axe-core unavailable. Skipping accessibility scans.");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
const requests = [];
const errors = [];

async function scan(page, state) {
  const result = await page.evaluate(async () => {
    const report = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    });
    return {
      violations: report.violations.map(rule => [rule.id, rule.nodes.map(node => node.target)]),
      manual: report.incomplete.map(rule => rule.id),
    };
  });
  assert.deepEqual(result.violations, [], state + " accessibility violations: " + JSON.stringify(result.violations));
  console.log(state, "axe: 0 violations, manual review:", result.manual.join(", ") || "none");
}

async function check(width) {
  const context = await browser.newContext({
    viewport: { width, height: width === 390 ? 844 : 900 },
    hasTouch: width === 390,
    locale: "en-GB",
    reducedMotion: "reduce",
    offline: true,
  });
  context.on("request", request => {
    if (!/^(file|data|blob|about):/.test(request.url())) requests.push(request.url());
  });
  await context.route(/^https?:/, route => route.abort());
  const page = await context.newPage();
  // Keep the fixture away from month boundaries and ensure two slots are available.
  await page.clock.setFixedTime(new Date("2026-03-10T08:00:00Z"));
  page.setDefaultTimeout(5000);
  page.on("pageerror", error => errors.push(error.message));
  const booking = page.locator(".pluma-native-booking");
  const duration = booking.locator(".pnb-duration").getByRole("radio");
  const times = booking.locator(".pnb-times button");
  const primary = booking.locator(".pnb-primary");
  const form = booking.locator(".pnb-form");
  const name = form.locator("input[autocomplete=name]");
  const email = form.locator("input[type=email]");
  const bono = form.getByRole("checkbox");
  const view = id => page.locator('[data-view="' + id + '"]');
  const scenario = id => page.locator('[data-scenario="' + id + '"]');
  const layout = async () => assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "Horizontal overflow at " + width,
  );
  const choose = async index => {
    await times.nth(index).click();
    await primary.click();
    await form.waitFor();
    assert.equal(await booking.locator(".pnb-heading").evaluate(el => el === document.activeElement), true);
    await layout();
  };
  const submit = async () => {
    await name.fill("Alex Example");
    await email.fill("alex@example.test");
    await form.locator("input[type=tel]").fill("+34 600 000 000");
    await primary.click();
  };
  try {
    await page.goto(preview.href);
    await times.first().waitFor();
    await layout();
    const calendar = booking.getByRole("group", { name: "Available dates" });
    assert.equal(await calendar.getAttribute("aria-busy"), "false");
    const date = calendar.getByRole("button", { pressed: true });
    await date.focus();
    await page.keyboard.press("Enter");
    assert.ok(await date.evaluate(el => el === document.activeElement));
    await booking.getByRole("button", { name: "Next month" }).click();
    await calendar.getByRole("button", { pressed: true }).waitFor();
    await booking.getByRole("button", { name: "Previous month" }).click();
    await times.first().waitFor();
    assert.equal(await duration.count(), 3);
    assert.ok(await duration.first().isChecked());
    assert.ok(await primary.isDisabled());
    await duration.first().focus();
    await page.keyboard.press("ArrowRight");
    assert.ok(await duration.nth(1).isChecked());
    await choose(0);
    await primary.click();
    assert.ok(await name.evaluate(el => el.validity.valueMissing));
    assert.ok(await name.evaluate(el => document.activeElement === el));
    await email.fill("invalid");
    assert.ok(await email.evaluate(el => el.validity.typeMismatch));
    await bono.focus();
    await page.keyboard.press("Space");
    assert.ok(await bono.isChecked());
    await booking.locator(".pnb-back").click();
    await times.first().waitFor();
    await duration.nth(1).focus();
    await page.keyboard.press("ArrowRight");
    assert.ok(await duration.last().isChecked());
    assert.ok(await primary.isDisabled(), "Duration change clears the time");
    await choose(0);
    assert.equal(await bono.count(), 0, "Session passes are unavailable at 120 minutes");
    await booking.locator(".pnb-back").click();
    await times.first().waitFor();
    await duration.last().focus();
    await page.keyboard.press("ArrowLeft");
    await booking.locator(".pnb-language [lang=es]").click();
    await choose(0);
    assert.ok(!(await bono.isChecked()), "Leaving 120 minutes clears the previous pass selection");
    assert.match(await booking.locator(".pnb-heading").innerText(), /Tus datos/);
    await submit();
    await booking.getByRole("heading", { name: "Tu masaje está reservado" }).waitFor();
    await layout();
    await page.getByTestId("restart").click();
    await scenario("empty").click();
    await booking.getByText(/No times are available|No hay horas disponibles/).waitFor();
    assert.ok(await primary.isDisabled());
    await scenario("error").click();
    const retry = booking.locator(".pnb-status button");
    await retry.waitFor();
    const loading = booking.locator('.pnb-grid[aria-busy="true"]').waitFor({ state: "attached" });
    await retry.click();
    await loading;
    await times.first().waitFor();
    await scenario("unavailable").click();
    await choose(0);
    await submit();
    await booking.locator(".pnb-error").waitFor();
    assert.ok(await primary.isDisabled());
    await choose(1);
    await submit();
    await booking.locator(".pnb-result .pnb-check").waitFor();
    await scenario("phone").click();
    await choose(0);
    await submit();
    await booking.locator(".pnb-error").waitFor();
    assert.equal(await name.inputValue(), "Alex Example");
    await form.locator("input[type=tel]").fill("+34 600 000 001");
    await primary.click();
    await booking.locator(".pnb-result .pnb-check").waitFor();
    await scenario("checking").click();
    await choose(0);
    await submit();
    await booking.locator(".pnb-result .pnb-primary").click();
    await booking.locator(".pnb-result .pnb-check").waitFor();
    await scenario("normal").click();
    await times.first().waitFor();
    if (width === 1280 && axePath) {
      await page.addScriptTag({ path: axePath });
      await scan(page, "Workflow");
    }

    await view("components").click();
    for (const runtime of ["native", "react"]) {
      const sample = page.locator('[data-runtime="' + runtime + '"]');
      const output = sample.getByTestId("sample-result");
      const initial = await output.textContent();
      await sample.locator(".pluma-input").fill("Alex Example");
      await sample.locator(".pluma-choice").first().click();
      await sample.locator(".pluma-check").click();
      await sample.locator(".pluma-action").click();
      assert.notEqual(await output.textContent(), initial, runtime + " sample must respond to its controls");
      await sample.locator(".pluma-choice").last().click();
      assert.equal(await sample.getByRole("checkbox").count(), 0);
      await sample.locator(".pluma-choice").first().click();
      assert.equal(await sample.getByRole("checkbox").isChecked(), false);
    }
    await layout();
    if (width === 1280 && axePath) await scan(page, "Components");
    await view("tokens").click();
    await page.getByRole("button", { name: "Compact spacing" }).click();
    assert.equal(await page.locator('[data-token="--pluma-target"]').innerText(), "--pluma-target\n36px");
    for (const [token, expected] of Object.entries({
      "--pluma-action": "#cf430c", "--pluma-action-text": "#fffbf5", "--pluma-brand": "#ff5e20",
    })) {
      const row = page.locator('[data-token="' + token + '"]');
      await row.waitFor();
      assert.equal(await row.evaluate((el, name) => getComputedStyle(el).getPropertyValue(name).trim().toLowerCase(), token), expected);
    }
    await layout();
    if (width === 1280 && axePath) await scan(page, "Tokens");
    await view("workflow").click();
    await booking.waitFor();
    console.log(width + "px: booking, recovery, native and React controls, and tokens passed.");
  } finally {
    await context.close();
  }
}

async function checkSite(width, modal) {
  const touch = width === 390;
  const language = touch ? "es" : "en";
  const page = await browser.newPage({
    viewport: { width, height: 844 }, locale: touch ? "es-ES" : "en-GB", hasTouch: touch, offline: true,
  });
  page.on("pageerror", error => errors.push(error.message));
  const dist = new URL("../dist/", import.meta.url);
  const submissions = [];
  const statuses = [];
  const links = [];
  const fixedTime = new Date("2026-03-10T08:00:00Z");
  let releaseCalendar;
  const firstCalendar = new Promise(resolve => { releaseCalendar = resolve; });
  const managementUrl = "https://pluma.life/book/#manage=abc123";
  const times = ["2026-03-12T12:00:00.000Z", "2026-03-12T14:00:00.000Z"];
  const pending = () => page.evaluate(() => JSON.parse(sessionStorage.getItem("pluma-public-booking-pending")));
  const headers = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "POST",
  };
  await page.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === "https://review.test") {
      const file = new URL("." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""), dist);
      if (file.href.startsWith(dist.href) && existsSync(file)) return route.fulfill({ path: fileURLToPath(file) });
    }
    if (url.origin !== "https://pluma-wallet-studio-pilot.pluma-life.workers.dev" ||
        !url.pathname.startsWith("/public-booking/v1/")) return route.abort();
    if (request.method() === "OPTIONS") return route.fulfill({ headers });
    if (request.method() !== "POST") return route.abort();
    if (url.pathname.endsWith("/slots")) {
      if (releaseCalendar) {
        await firstCalendar;
        return route.fulfill({ headers, json: { error: "unavailable" } });
      }
      return route.fulfill({ headers, json: { times } });
    }
    if (url.pathname.endsWith("/book")) {
      submissions.push(request.postDataJSON());
      if (touch && submissions.length === 1) return route.fulfill({ headers, json: { state: "slot_unavailable" } });
      if (width === 320) return route.fulfill({ headers, json: { state: "checking" } });
    }
    if (url.pathname.endsWith("/status")) statuses.push(request.postDataJSON());
    if (url.pathname.endsWith("/manage-link")) {
      links.push(request.postDataJSON());
      const link = links.length === 1 ? undefined : managementUrl;
      return route.fulfill({ headers, json: { mailEnabled: true, url: link } });
    }
    if (!url.pathname.endsWith("/book") && !url.pathname.endsWith("/status")) return route.abort();
    return route.fulfill({ headers, json: { ...submissions.at(-1), state: "confirmed" } });
  });

  const booking = page.locator(".pluma-native-booking");
  const opener = page.locator("button.psl-booking-cta:visible").nth(1);
  const dialog = page.locator("dialog[open]");
  const tree = await page.context().newCDPSession(page);
  const nodes = async () => (await tree.send("Accessibility.getFullAXTree")).nodes.filter(node => !node.ignored);
  const layout = async () => assert.ok(await page.evaluate(() => {
    const panel = document.querySelector("dialog[open] .psl-booking-dialog__body");
    return document.documentElement.scrollWidth <= innerWidth && (!panel || panel.scrollWidth <= panel.clientWidth);
  }));
  try {
    page.setDefaultTimeout(5000);
    await page.clock.setFixedTime(fixedTime);
    await page.goto("https://review.test/" + (modal ? "pricing/" : "book/?duration=90"));
    if (modal) {
      await opener.click();
      await dialog.waitFor();
      assert.ok(await dialog.locator(".psl-booking-dialog__close").evaluate(el => el === document.activeElement));
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.ok(await opener.evaluate(el => el === document.activeElement));
      await opener.click();
      if (width === 1280) {
        await dialog.waitFor();
        const panel = await dialog.boundingBox();
        assert.ok(panel.x > 0);
        await page.mouse.move(panel.x + 30, panel.y + 30);
        await page.mouse.down();
        await page.mouse.move(1, 1);
        await page.mouse.up();
        assert.ok(await dialog.isVisible(), "A drag starting inside must keep the dialog open");
        await page.mouse.click(1, 1);
        await dialog.waitFor({ state: "hidden" });
        assert.ok(await opener.evaluate(el => el === document.activeElement));
        await opener.click();
      }
    }
    const loading = booking.getByRole("status");
    await loading.waitFor();
    assert.equal(await loading.innerText(), touch ? "Cargando el calendario…" : "Loading the calendar…");
    assert.equal(await booking.locator(".pnb-grid").getAttribute("aria-busy"), "true");
    releaseCalendar();
    releaseCalendar = undefined;
    await booking.getByRole("alert").waitFor();
    assert.equal(await booking.getByRole("alert").innerText(), touch
      ? "No he podido cargar el calendario. Inténtalo de nuevo."
      : "I couldn’t load the calendar. Please try again.");
    await booking.locator(".pnb-status button").click();
    const time = booking.locator(".pnb-times button").first();
    await time.waitFor();
    assert.equal(await booking.getByRole("status").count(), 1);
    assert.equal(await booking.getByRole("status").textContent(), "");
    await layout();
    const choices = await nodes();
    assert.ok(choices.some(node => node.role.value === "group" &&
      node.name.value === (touch ? "Fechas disponibles" : "Available dates")));
    if (modal) assert.ok(choices.some(node => node.role.value === "dialog" && node.name.value));
    if (touch) {
      await time.tap();
    } else {
      await time.focus();
      await page.keyboard.press("Enter");
    }
    await booking.locator(".pnb-primary").click();
    await booking.locator(".pnb-form").waitFor();
    await layout();
    const fields = await nodes();
    assert.ok(fields.filter(node => node.role.value === "textbox" && node.name.value).length >= 4);
    await booking.locator("input[autocomplete=name]").fill("Alex Example");
    await booking.locator("input[type=email]").fill("alex@example.test");
    await booking.locator("input[type=tel]").fill("+34 600 000 000");
    await page.keyboard.press("Tab");
    const notes = booking.locator("textarea");
    assert.ok(await notes.evaluate(el => el === document.activeElement));
    if (modal) {
      await page.waitForFunction(() => {
        const rect = document.activeElement.getBoundingClientRect();
        const body = document.querySelector(".psl-booking-dialog__body").getBoundingClientRect();
        return rect.top >= body.top && rect.bottom <= body.bottom;
      });
    }
    await notes.fill("Sample notes");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    // Two synchronous submits must produce only one booking request.
    await booking.locator(".pnb-form").evaluate(form => {
      form.requestSubmit();
      form.requestSubmit();
    });
    if (touch) {
      await booking.locator(".pnb-error").waitFor();
      assert.equal(await booking.getByRole("alert").count(), 1);
      assert.equal(submissions.length, 1);
      assert.equal(await pending(), null);
      assert.ok(await booking.locator(".pnb-primary").isDisabled());
      await booking.locator(".pnb-times button").last().tap();
      await booking.locator(".pnb-primary").tap();
      assert.equal(await notes.inputValue(), "Sample notes");
      await booking.locator(".pnb-primary").tap();
    }
    if (width === 320) {
      await booking.locator(".pnb-result .pnb-primary").waitFor();
      assert.ok(await booking.getByRole("status").innerText());
      const { id, start, duration, useBono } = submissions[0];
      assert.deepEqual(await pending(), { id, start, duration, useBono, language, created: fixedTime.getTime() });
      await page.reload();
      if (modal) await opener.click();
      await booking.locator(".pnb-result .pnb-primary").click();
    }
    await booking.locator(".pnb-result .pnb-check").waitFor();
    assert.ok(await booking.getByRole("status").innerText());
    const panel = booking.locator(".pnb-summary");
    assert.equal(await panel.evaluate(el => getComputedStyle(el).padding), "16px");
    assert.equal(await panel.evaluate(el => getComputedStyle(el).borderRadius), "8px");
    const submission = submissions.at(-1);
    assert.equal(submissions.length, touch ? 2 : 1);
    assert.equal(submission.language, language);
    assert.equal(submission.start, times[touch ? 1 : 0]);
    assert.match(submission.id, /^[a-f0-9-]{36}$/);
    if (touch) assert.notEqual(submission.id, submissions[0].id);
    assert.deepEqual(statuses, width === 320 ? [{ id: submission.id }] : []);
    assert.equal(await pending(), null);
    const link = booking.locator(".pnb-manage-link");
    await link.waitFor({ timeout: 8000 });
    assert.equal(await link.getAttribute("href"), managementUrl);
    assert.deepEqual(links, [{ id: submission.id }, { id: submission.id }]);
    assert.equal(submission.duration, 90);
    assert.equal(submission.useBono, true);
    assert.equal(submission.notes, "Sample notes");
    await layout();
    if (modal) {
      await dialog.locator(".psl-booking-dialog__close").click();
      await dialog.waitFor({ state: "hidden" });
      assert.ok(await opener.evaluate(el => el === document.activeElement));
    }
    console.log("Site", width, language, modal ? "modal" : "page",
      touch ? "touch and slot conflict" : width === 320 ? "pending status recovery" : "confirmation",
      "and delayed management link passed");
  } finally {
    releaseCalendar?.();
    await page.context().close();
  }
}

try {
  if (process.argv.includes("--site")) {
    for (const width of [1280, 390, 320]) {
      await checkSite(width, false);
      await checkSite(width, true);
    }
  } else {
    console.log("Reviewing", fileURLToPath(preview));
    await check(1280);
    await check(390);
  }
  assert.deepEqual(requests, [], "External requests attempted");
  assert.deepEqual(errors, [], "Page errors");
  console.log("No external requests or runtime errors.");
} finally {
  await browser.close();
}
