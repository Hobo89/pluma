import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { translate } from "../src/i18n/translations.ts";
import { sessionRates } from "../src/config/pricing.ts";

const pilot = createRequire(resolve("../../../outputs/pluma-design-system-phase2/pilot/package.json"));
const { chromium } = pilot("playwright");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const preview = "file://" + resolve("../../../outputs/pluma-design-system-phase3/navigation.html");

try {
  for (const width of [320, 390, 1280]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 }, offline: true, reducedMotion: "reduce",
      hasTouch: width < 700, locale: "en-GB",
    });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("request", request => {
      if (request.url().startsWith("http")) errors.push(request.url());
    });
    await page.goto(preview);
    await page.locator(".ph-nav--site").waitFor();
    await page.addScriptTag({path:pilot.resolve("axe-core/axe.min.js")});
    const cards = page.locator(".psl-session-card");
    for (const code of ["en", "es"]) {
      await page.locator(`.ph-languages button[lang="${code}"]`).click();
      await page.waitForFunction(code => document.documentElement.lang.startsWith(code), code);
      assert.equal(await cards.count(), 3);
      assert.equal(await page.locator(".psl-session-card__badge").count(), 1);
      const badge = page.locator(".psl-session-card__badge");
      assert.equal(await badge.textContent(), translate(code,"durations.recommended"));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      for (const [index, rate] of sessionRates.entries()) {
        const card = cards.nth(index);
        const heading = card.getByRole("heading");
        const title = await heading.innerText();
        assert.ok(title.includes(String(rate.minutes)) && title.includes(String(rate.cents / 100)));
        assert.equal(await heading.getAttribute("aria-describedby"), rate.recommended ? await badge.getAttribute("id") : null);
        const action = card.getByRole("button");
        await action.focus();
        await page.keyboard.press("Enter");
        const dialog = page.locator("dialog[open]");
        await dialog.waitFor();
        await dialog.locator(".pnb-times button").first().waitFor();
        assert.ok((await dialog.innerText()).includes(String(rate.minutes)));
        await page.keyboard.press("Escape");
        await dialog.waitFor({state:"hidden"});
        assert.ok(await action.evaluate(el => el === document.activeElement));
      }
      const violations = await page.evaluate(async () => {
        const report = await window.axe.run(document.querySelector(".psl-session-cards"), {
          runOnly: {type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"]},
        });
        return report.violations.map(rule => [rule.id, rule.nodes[0].target]);
      });
      assert.deepEqual(violations, []);
      console.log(width, code, "session cards, recommendation and modal passed");
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
