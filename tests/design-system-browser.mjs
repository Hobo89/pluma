import assert from "node:assert/strict";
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
    await booking.locator(".pnb-status button").click();
    await times.first().waitFor();
    await scenario("unavailable").click();
    await choose(0);
    await submit();
    await booking.locator(".pnb-error").waitFor();
    assert.ok(await primary.isDisabled());
    await choose(1);
    await submit();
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

try {
  console.log("Reviewing", fileURLToPath(preview));
  await check(1280);
  await check(390);
  assert.deepEqual(requests, [], "External requests attempted");
  assert.deepEqual(errors, [], "Page errors");
  console.log("No external requests or runtime errors.");
} finally {
  await browser.close();
}
