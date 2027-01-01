import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, sep } from "node:path";
import { translate } from "../src/i18n/translations.ts";

const require = createRequire(import.meta.url);
const pilot = createRequire(resolve("../../../outputs/pluma-design-system-phase2/pilot/package.json"));
const { chromium } = require.resolve.paths("playwright").some(path => existsSync(resolve(path, "playwright")))
  ? require("playwright") : pilot("playwright");
const axePath = pilot.resolve("axe-core/axe.min.js");
const root = resolve(process.env.SITE_NAV_DIST || "dist");
const origin = "https://review.test";

async function exercise(browser, width, language) {
  const mobile = width < 900;
  const touch = width < 700;
  const page = await browser.newPage({
    viewport: { width, height: 844 },
    locale: language === "en" ? "en-GB" : "es-ES",
    offline: true,
    serviceWorkers: "block",
    reducedMotion: "reduce",
    hasTouch: touch,
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === origin && route.request().method() === "GET") {
      const file = resolve(root, "." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""));
      if (file.startsWith(root + sep) && existsSync(file)) return route.fulfill({ path: file });
    }
    if (url.origin === "https://pluma-wallet-studio-pilot.pluma-life.workers.dev" &&
        url.pathname === "/public-booking/v1/slots") {
      return route.fulfill({
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-headers": "content-type",
          "access-control-allow-methods": "POST",
        },
        json: { times: [] },
      });
    }
    return route.abort();
  });

  const nav = page.locator(".ph-nav--site");
  const menu = nav.locator(".ph-menu");
  const drawer = nav.locator(".ph-drawer");
  const links = nav.locator(mobile ? ".ph-drawer nav" : ".ph-desktop-links");
  const languages = nav.locator(".ph-languages");
  const action = nav.locator(".ph-book");
  const press = control => touch ? control.tap() : control.click();
  const focus = control => control.evaluate(node => node === document.activeElement);
  const scan = async () => {
    const violations = await page.evaluate(async () => {
      const report = await window.axe.run(document.querySelector(".ph-nav--site"), {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
      });
      return report.violations.map(rule => [rule.id, rule.nodes[0].target]);
    });
    assert.deepEqual(violations, [], "Navigation accessibility");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await nav.evaluate(node => node.scrollWidth <= node.clientWidth + 1), "Navigation fits");
    if (mobile) {
      const gaps = await nav.locator(".ph-bar").evaluate(bar => {
        const { left, right } = bar.getBoundingClientRect();
        const { paddingLeft, paddingRight, columnGap } = getComputedStyle(bar);
        const controls = [...bar.children].map(node => node.getBoundingClientRect()).filter(box => box.width);
        const spaces = [controls[0].left - left - parseFloat(paddingLeft)];
        for (let i = 1; i < controls.length; i++) {
          spaces.push(controls[i].left - controls[i - 1].right - parseFloat(columnGap));
        }
        spaces.push(right - controls.at(-1).right - parseFloat(paddingRight));
        return spaces;
      });
      assert.ok(Math.max(...gaps) - Math.min(...gaps) <= 1, `Even spacing at ${width}px: ${gaps}`);
    }
  };
  const checkLanguage = async code => {
    await page.waitForFunction(code => document.documentElement.lang.startsWith(code), code);
    assert.deepEqual(await languages.locator("button").evaluateAll(nodes =>
      nodes.filter(node => node.ariaPressed === "true").map(node => node.lang)), [code]);
    assert.equal(await languages.getAttribute("aria-label"), translate(code, "language.label"));
    assert.equal(await links.getAttribute("aria-label"), translate(code, "nav.navigation"));
  };
  const checkCurrent = async path => {
    const active = links.locator('[aria-current="page"]');
    await links.locator(`[aria-current="page"][href="${path}"]`).waitFor({ state: "attached" });
    assert.equal(await active.count(), 1);
    assert.equal(await active.getAttribute("href"), path);
  };
  const openMenu = async () => {
    await press(menu);
    await drawer.waitFor();
    assert.equal(await menu.getAttribute("aria-expanded"), "true");
    assert.equal(await menu.getAttribute("aria-controls"), await drawer.getAttribute("id"));
    assert.equal(await menu.getAttribute("aria-label"), translate(language, "nav.closeMenu"));
    assert.ok(await focus(links.getByRole("link").first()), "Focus enters the drawer");
  };
  const closed = async () => {
    await drawer.waitFor({ state: "hidden" });
    assert.equal(await menu.getAttribute("aria-expanded"), "false");
    assert.equal(await menu.getAttribute("aria-label"), translate(language, "nav.openMenu"));
  };
  try {
    await page.goto(origin + "/pricing/");
    await nav.waitFor();
    await page.addScriptTag({ path: axePath });
    await page.evaluate(() => document.fonts.ready);
    await checkLanguage(language);
    await checkCurrent("/pricing");
    await scan();
    const other = language === "en" ? "es" : "en";
    await press(languages.locator(`button[lang="${other}"]`));
    await checkLanguage(other);
    await page.reload();
    await checkLanguage(other);
    await languages.locator(`button[lang="${language}"]`).press("Space");
    await checkLanguage(language);
    assert.ok(await focus(languages.locator(`button[lang="${language}"]`)));
    await page.addScriptTag({ path: axePath });
    if (mobile) {
      await closed();
      await menu.press("Enter");
      await drawer.waitFor();
      assert.ok(await focus(links.getByRole("link").first()));
      await page.keyboard.press("Escape");
      await closed();
      assert.ok(await focus(menu), "Escape returns focus to opener");
      await openMenu();
      await scan();
      if (touch) await page.touchscreen.tap(10, 10);
      else await page.mouse.click(10, 10);
      await closed();
      await openMenu();
    } else {
      assert.ok(await menu.isHidden());
      assert.ok(await links.isVisible());
    }
    await press(links.locator('a[href="/retreats"]'));
    await page.waitForURL(origin + "/retreats");
    if (mobile) await closed();
    await checkCurrent("/retreats");
    await checkLanguage(language);
    await scan();
    await press(action);
    await page.waitForFunction(() => document.activeElement?.id === "events-name");
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await page.keyboard.press("Escape");
    await page.locator(".psl-events__form").waitFor({ state: "hidden" });
    assert.ok(await focus(action));
    await page.goBack();
    await checkCurrent("/pricing");
    await checkLanguage(language);
    await press(action);
    const dialog = page.locator("dialog.psl-booking-dialog[open]");
    await dialog.waitFor();
    assert.ok(await focus(dialog.locator(".psl-booking-dialog__close")));
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await focus(action));
    assert.deepEqual(errors, []);
    console.log(width, language, "navigation, language, focus, booking and retreat checks passed");
  } finally {
    await page.context().close();
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  for (const width of [320, 390, 428, 699, 700, 768, 899, 900, 1280]) {
    for (const language of ["en", "es"]) await exercise(browser, width, language);
  }
} finally {
  await browser.close();
}
