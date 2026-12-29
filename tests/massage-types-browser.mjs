import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, sep } from "node:path";
import { translate } from "../src/i18n/translations.ts";

const require = createRequire(import.meta.url);
const fallback = resolve("../../../outputs/pluma-design-system-phase2/pilot/node_modules/playwright");
const { chromium } = require(existsSync(fallback) ? fallback : "playwright");
const root = resolve(process.env.MASSAGE_TYPES_DIST || "dist");
const origin = "https://review.test";
const types = ["pregnancy", "relaxingLymphatic", "deepTissue", "sports"];

async function checkHover(page, cards) {
  // Pause only after the homepage settles. Mouse coordinates avoid locator waits on a paused clock.
  const first = cards.nth(0);
  const second = cards.nth(1);
  await first.scrollIntoViewIfNeeded();
  const point = async card => {
    const box = await card.boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const a = await point(first);
  const b = await point(second);
  const expanded = async card => (await card.getAttribute("aria-expanded")) === "true";
  const leave = () => page.mouse.move(1, 1);
  const now = new Date();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await page.mouse.move(...a);
  await page.clock.runFor(119);
  assert.equal(await expanded(first), false, "No preview before 120 ms");
  await leave();
  await page.clock.runFor(120);
  assert.equal(await expanded(first), false, "Leaving cancels pending preview");
  await page.mouse.move(...a);
  await page.clock.runFor(120);
  await page.clock.resume();
  await page.waitForFunction(() => document.querySelector(".psl-types button").ariaExpanded === "true");
  await leave();
  assert.equal(await expanded(first), false, "Preview closes on leave");
  await first.click();
  await leave();
  assert.equal(await expanded(first), true, "Press persists after leave");
  await page.mouse.move(...b);
  await page.waitForFunction(() => document.querySelectorAll(".psl-types button")[1].ariaExpanded === "true");
  await leave();
  assert.equal(await expanded(first), true, "Preview preserves the selected card");
  assert.equal(await expanded(second), false);
  await first.click();
  await page.waitForTimeout(160);
  assert.equal(await expanded(first), false, "Closing suppresses hover until pointer leaves");
  await leave();
}

async function exercise(browser, width, language) {
  const touch = width < 768;
  const page = await browser.newPage({
    viewport: { width, height: 900 },
    hasTouch: touch,
    locale: language === "en" ? "en-GB" : "es-ES",
    offline: true,
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(5000);
  const cdp = await page.context().newCDPSession(page);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || route.request().method() !== "GET") return route.abort();
    const file = resolve(root, "." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""));
    if (!file.startsWith(root + sep) || !existsSync(file)) return route.abort();
    return route.fulfill({ path: file });
  });
  try {
    await page.goto(origin + "/");
    const cards = page.locator(".psl-types").getByRole("button");
    await cards.first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await cards.count(), 4);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const selected = () => cards.evaluateAll(nodes => nodes.map(node => node.ariaExpanded));
    const collapsed = types.map(() => "false");
    assert.deepEqual(await selected(), collapsed);
    for (const [index, id] of types.entries()) {
      const card = cards.nth(index);
      const title = translate(language, "types." + id);
      const copy = translate(language, "types.copy." + id);
      const back = card.locator(".psl-product__face--back");
      assert.equal(await page.getByRole("button", { name: title, exact: true }).count(), 1);
      assert.equal(await card.getAttribute("aria-describedby"), null);
      assert.equal(await back.getAttribute("aria-hidden"), "true");
      assert.equal(await card.locator(".psl-product__name").innerText(), title);
      assert.equal(await back.locator(".psl-product__copy").innerText(), copy);
      if (touch) await card.tap();
      else await card.click();
      assert.deepEqual(await selected(), types.map(type => String(type === id)));
      assert.equal(await card.getAttribute("aria-describedby"), "technique-" + id + "-copy");
      const { result } = await cdp.send("Runtime.evaluate", {
        expression: `document.querySelectorAll(".psl-types button")[${index}]`,
      });
      const { nodes: [accessible] } = await cdp.send("Accessibility.getPartialAXTree", {
        objectId: result.objectId,
        fetchRelatives: false,
      });
      assert.equal(accessible.role.value, "button");
      assert.equal(accessible.name.value, title);
      assert.equal(accessible.description.value, copy);
      assert.equal(accessible.properties.find(prop => prop.name === "expanded").value.value, true);
      assert.ok(await card.evaluate(node => {
        const face = node.querySelector(".psl-product__face--back");
        const bounds = face.getBoundingClientRect();
        const fits = [...face.children].every(child => {
          const box = child.getBoundingClientRect();
          return box.top >= bounds.top - 1 && box.bottom <= bounds.bottom + 1 &&
            box.left >= bounds.left - 1 && box.right <= bounds.right + 1;
        });
        return fits && face.scrollHeight <= face.clientHeight + 1 && face.scrollWidth <= face.clientWidth + 1;
      }), language + " " + width + " " + id + " back text fits");
      assert.ok(await card.evaluate(node => {
        const flip = getComputedStyle(node.querySelector(".psl-product__flip"));
        const shine = getComputedStyle(node.querySelector(".psl-product__shine"));
        return flip.transform === "none" && flip.transitionDuration === "0s" && shine.animationName === "none";
      }), "Reduced motion removes rotation and animated shine");
    }
    await page.mouse.move(1, 1);
    await cards.last().press("Space");
    assert.deepEqual(await selected(), collapsed);
    await cards.first().focus();
    for (let index = 0; index < types.length; index++) {
      const card = cards.nth(index);
      assert.ok(await card.evaluate(node => node === document.activeElement));
      await page.keyboard.press("Enter");
      assert.equal(await card.getAttribute("aria-expanded"), "true");
      await page.keyboard.press("Space");
      assert.deepEqual(await selected(), collapsed);
      if (index < types.length - 1) await page.keyboard.press("Tab");
    }
    if (!touch) {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await checkHover(page, cards);
    }
    assert.deepEqual(errors, []);
    console.log(width, language, "four massage cards passed");
  } finally {
    await page.context().close();
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  for (const width of [320, 390, 1280]) {
    for (const language of ["en", "es"]) await exercise(browser, width, language);
  }
} finally {
  await browser.close();
}
