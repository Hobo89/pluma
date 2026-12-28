import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, sep } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const baseline = resolve(process.env.VOUCHER_BASELINE || "/tmp/pluma-voucher-60-baseline");
const candidate = resolve("dist");
const origin = "https://review.test";
const endpoint = "https://pluma-vouchers.pluma-life.workers.dev/api/vouchers";
const reference = "PL-00000000000000000001";

async function exercise(browser, root, width, gift, spanish) {
  const page = await browser.newPage({
    viewport: { width, height: 844 },
    offline: true,
    serviceWorkers: "block",
    reducedMotion: "reduce",
    locale: spanish ? "es-ES" : "en-GB",
    hasTouch: width === 390,
  });
  const errors = [];
  const submissions = [];
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin) {
      const file = resolve(root, "." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""));
      if (file.startsWith(root + sep) && existsSync(file)) return route.fulfill({ path: file });
    }
    if (url.origin === "https://challenges.cloudflare.com" && url.pathname === "/turnstile/v0/api.js") {
      return route.fulfill({
        contentType: "application/javascript",
        body: "window.turnstile = { render(_, options) { options.callback('review-token'); return 'fixture'; }, remove() {} }; window.plumaVoucherTurnstileReady();",
      });
    }
    if (url.href === endpoint && request.method() === "POST") {
      const { order, token } = request.postDataJSON();
      submissions.push({ order, token, key: request.headers()["idempotency-key"] });
      const notification = gift ? "sent" : "queued";
      return route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: { reference, notification, buyerConfirmation: notification },
      });
    }
    return route.abort();
  });

  const text = (en, es) => spanish ? es : en;
  const flow = page.locator(".vflow");
  const heading = flow.locator("#voucher-step");
  const next = flow.locator('button[type="submit"]');
  const alert = flow.locator(".vflow-error");
  const field = value => flow.locator('input[autocomplete="' + value + '"]');
  const phone = field("tel");
  const consent = flow.getByRole("checkbox");
  const details = text("Your details", "Tus datos");
  const layout = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  try {
    await page.goto(origin + "/member-card/");
    if (!gift) await flow.locator(".vflow-tabs button").last().click();
    await flow.locator(".vflow-rates .vflow-cta").click();
    await flow.locator(".vflow-field input").first().fill("sea, sun");
    await next.click();
    assert.equal(await heading.innerText(), details);
    assert.ok(await heading.evaluate(el => el === document.activeElement));
    await layout();
    assert.equal(await consent.count(), gift ? 0 : 1);
    assert.equal(await flow.locator("select").count(), gift ? 2 : 1);
    if (root === candidate) {
      assert.equal(await flow.locator(".pluma-input").count(), 4);
      assert.equal(await flow.locator(".pluma-check").count(), gift ? 0 : 1);
      assert.equal(await flow.locator("button.pluma-action[type=submit]").count(), 1);
      assert.ok(await flow.locator(".pluma-input").evaluateAll(inputs => inputs.every(input => input.labels.length > 0)));
    }
    for (const [name, length] of [["given-name", 80], ["family-name", 80], ["email", 254], ["tel", 32]]) {
      assert.equal(await field(name).getAttribute("maxlength"), String(length));
    }

    await next.click();
    assert.equal(await alert.innerText(), text("Add your first and last name.", "Añade tu nombre y tus apellidos."));
    await field("given-name").fill("Alex");
    await field("family-name").fill("Example");
    await field("email").fill("alex@invalid");
    await next.click();
    assert.equal(await alert.innerText(), text("Add a valid email address.", "Añade un correo válido."));
    await field("email").fill("alex@example.test");
    await phone.fill("123");
    await next.click();
    assert.equal(await alert.innerText(), text("Check your phone number, or leave it blank.", "Revisa tu teléfono o déjalo en blanco."));
    await phone.fill(gift ? "+34 600 000 000" : "");
    const languages = flow.locator("select");
    if (gift) await languages.first().selectOption("Español");
    else {
      assert.equal(await consent.isChecked(), false);
      if (spanish) {
        await consent.focus();
        await page.keyboard.press("Space");
        assert.ok(await consent.isChecked());
      }
    }
    await languages.last().selectOption("Français");
    await next.click();
    assert.equal(await flow.locator(".pluma-input").count(), 0);
    if (gift) {
      assert.equal(await heading.innerText(), text("Gift delivery", "Entrega del regalo"));
      const delivery = flow.locator(".vflow-field input");
      await delivery.first().fill("Morgan");
      await flow.locator('.vflow-field input[maxlength="240"]').fill("Alex");
      await next.click();
    }
    await flow.locator(".vflow-group").filter({ hasText: details }).getByRole("button").click();
    assert.equal(await heading.innerText(), details);
    assert.equal(await languages.last().inputValue(), "Français");
    if (!gift) assert.equal(await consent.isChecked(), spanish);
    await field("given-name").fill("Alicia");
    await next.click();
    await flow.locator(".vflow-group").filter({ hasText: details }).getByText(/Alicia Example/).waitFor();
    assert.equal(submissions.length, 0);
    await next.click();
    await flow.locator(".vflow-result").waitFor();
    assert.ok(await flow.locator(".vflow-result-email").isVisible());
    assert.equal(submissions.length, 1);
    const { order, token, key } = submissions[0];
    assert.match(key, /^[a-f0-9-]{36}$/);
    assert.equal(token, "review-token");
    assert.deepEqual(order, {
      kind: gift ? "gift" : "self",
      count: gift ? 1 : 5,
      minutes: 60,
      cents: gift ? 4500 : 20250,
      lang: spanish ? "es" : "en",
      design: gift ? "Fire Sea" : "Tree Light",
      words: "sea, sun",
      colors: [],
      first: "Alicia",
      last: "Example",
      email: "alex@example.test",
      phone: gift ? "+34 600 000 000" : "",
      language: "Français",
      buyerLanguage: gift ? "es" : "fr",
      ...(gift ? {
        recipient: "Morgan", surname: "", destination: "buyer", recipientPhone: "",
        message: "", gifters: "Alex", multiple: "No", date: "",
      } : {
        similarServiceEmail: { notice: "pluma-similar-services-v1", objected: spanish },
      }),
    });
    assert.deepEqual(errors, []);
    return order;
  } finally {
    await page.context().close();
  }
}

for (const root of [baseline, candidate]) {
  assert.ok(existsSync(resolve(root, "member-card/index.html")), "Missing built /member-card/ in " + root);
}
const browser = await chromium.launch({
  executablePath: process.env.CHROME_EXECUTABLE || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  for (const width of [390, 1280]) {
    for (const gift of [true, false]) {
      for (const spanish of [false, true]) {
        const previous = await exercise(browser, baseline, width, gift, spanish);
        const current = await exercise(browser, candidate, width, gift, spanish);
        assert.deepEqual(current, previous);
        console.log(width, gift ? "gift" : "self", spanish ? "es" : "en", "payload parity passed");
      }
    }
  }
} finally {
  await browser.close();
}
