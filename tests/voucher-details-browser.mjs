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
const prices = [
  [1, 60, "€45"], [1, 90, "€65"], [1, 120, "€85"],
  [5, 60, "€202.50"], [5, 90, "€292.50"],
  [10, 60, "€382.50"], [10, 90, "€552.50"],
];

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
  let holdResponse;
  const directGift = gift && spanish && width === 390;
  const recovery = width === 1280 && spanish;
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.route("**/*", async route => {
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
      const failure = gift ? { code: "checking", reference } : { editable: true, code: "invalid" };
      await holdResponse;
      return route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: recovery && submissions.length === 1
          ? failure
          : { reference, notification, buyerConfirmation: notification },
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
  const choices = flow.locator(".vflow-choices, .pluma-choices");
  const sharedFields = flow.locator("input.pluma-input:not([type=date]), textarea.pluma-input");
  const choose = (group, index) => choices.nth(group).locator("label").nth(index).click();
  const edit = title => flow.locator(".vflow-group").filter({ hasText: title }).getByRole("button").click();
  const submit = async action => {
    if (root !== candidate) return action();
    let release;
    holdResponse = new Promise(resolve => { release = resolve; });
    try {
      await action();
      await flow.locator('[aria-busy="true"]').waitFor();
      const status = flow.getByRole("status");
      assert.equal(await status.textContent(), text("Sending request…", "Enviando solicitud…"));
      assert.ok(await status.evaluate(el => !el.closest('[aria-busy="true"]')));
    } finally {
      release();
    }
  };
  const checkResult = async () => {
    assert.equal(await flow.getByRole("status").textContent(), "");
    assert.ok(await flow.locator("#voucher-result-heading").evaluate(el => el === document.activeElement));
    assert.equal(await flow.locator(".vflow-result").getAttribute("aria-busy"), "false");
  };
  try {
    await page.goto(origin + "/member-card/");
    if (!gift) await flow.locator(".vflow-tabs button").last().click();
    if (root === candidate) {
      assert.equal(await flow.locator(".vflow-rates .pluma-choices").count(), 2);
      assert.equal(await flow.locator(".vflow-rates .pluma-action").count(), 1);
    }
    if (!spanish && width === 1280) {
      const counts = gift ? [1, 5, 10] : [5, 10];
      assert.equal(await choices.first().getByRole("radio").count(), counts.length);
      for (const [count, minutes, price] of prices) {
        if (!counts.includes(count)) continue;
        await choose(0, counts.indexOf(count));
        assert.equal(await choices.nth(1).getByRole("radio").count(), count === 1 ? 3 : 2);
        await choose(1, [60, 90, 120].indexOf(minutes));
        assert.equal(await flow.locator(".vflow-total strong").innerText(), price);
      }
      await choose(0, 0);
      await choose(1, 0);
      console.log(gift ? "Seven gift prices passed" : "Four self-pass prices passed");
    }
    await layout();
    await flow.locator(".vflow-rates .vflow-cta").click();
    const design = flow.locator(".vflow-designs button");
    const words = flow.locator('input[maxlength="240"]');
    if (!spanish && width === 1280) {
      assert.equal(await design.count(), 5);
      for (const card of await design.all()) {
        await card.click();
        assert.equal(await card.getAttribute("aria-pressed"), "true");
        assert.equal(await flow.locator(".vflow-sample").getAttribute("alt"), await card.getAttribute("aria-label"));
      }
      await design.nth(gift ? 0 : 2).click();
      await next.click();
      assert.equal(await alert.innerText(), "Add a word or two for the design.");
    }
    if (directGift) {
      await flow.locator("select").first().selectOption("custom");
      await flow.locator('input[maxlength="40"]').fill("#ac3410");
      await flow.locator("select").last().selectOption("Blue");
    }
    await words.fill("sea, sun");
    await layout();
    await next.click();
    assert.equal(await heading.innerText(), details);
    assert.ok(await heading.evaluate(el => el === document.activeElement));
    await layout();
    assert.equal(await consent.count(), gift ? 0 : 1);
    assert.equal(await flow.locator("select").count(), gift ? 2 : 1);
    if (root === candidate) {
      assert.equal(await sharedFields.count(), 4);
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
    if (gift) {
      assert.equal(await heading.innerText(), text("Gift delivery", "Entrega del regalo"));
      if (root === candidate) {
        assert.equal(await flow.locator(".pluma-choices").count(), 2);
        assert.equal(await sharedFields.count(), 5);
      }
      await flow.locator('input[maxlength="80"]').first().fill("Morgan");
      await words.fill("Alex");
      if (directGift) {
        await choose(0, 1);
        await flow.locator('input[type="email"]').fill("morgan@example.test");
        await choose(1, 1);
        await choose(2, 1);
        const cc = flow.locator('textarea[maxlength="1800"]');
        await cc.fill("morgan@example.test");
        await next.click();
        assert.equal(await alert.innerText(), "Añade correos de copia válidos y excluye la dirección de entrega.");
        await cc.fill("first@example.test, second@example.test");
        await flow.locator('textarea[maxlength="800"]').fill("Enjoy!");
        const date = flow.locator('input[type="date"]');
        assert.equal(await date.getAttribute("min"), new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date()));
        await date.fill("2099-01-01");
      }
      await layout();
      await next.click();
    }
    await layout();
    await edit(details);
    assert.equal(await heading.innerText(), details);
    assert.equal(await languages.last().inputValue(), "Français");
    if (!gift) assert.equal(await consent.isChecked(), spanish);
    await field("given-name").fill("Alicia");
    await next.click();
    await flow.locator(".vflow-group").filter({ hasText: details }).getByText(/Alicia Example/).waitFor();
    assert.equal(submissions.length, 0);
    if (recovery) {
      await submit(() => next.evaluate(button => {
        button.form.requestSubmit();
        button.form.requestSubmit();
      }));
      await flow.locator(".vflow-result.is-error").waitFor();
      if (root === candidate) await checkResult();
      assert.equal(submissions.length, 1, "Duplicate submit must be suppressed");
      const review = flow.locator(".vflow-result-actions button").nth(1);
      assert.equal(await review.count(), gift ? 0 : 1);
      if (gift) {
        await submit(() => flow.locator(".vflow-result-actions button").first().click());
      } else {
        await review.click();
        await edit(details);
        await field("given-name").fill("Alice");
        await next.click();
        await submit(() => next.click());
      }
    } else {
      await submit(() => next.click());
    }
    await flow.locator(".vflow-result-email").waitFor();
    if (root === candidate) {
      await checkResult();
      const panel = flow.locator(".vflow-result-summary");
      assert.equal(await panel.evaluate(el => getComputedStyle(el).padding), width === 390 ? "12px" : "16px");
      assert.equal(await panel.evaluate(el => getComputedStyle(el).borderRadius), "8px");
    }
    await layout();
    assert.equal(submissions.length, recovery ? 2 : 1);
    const { order, token, key } = submissions.at(-1);
    if (recovery && gift) assert.deepEqual(submissions[0], submissions[1], "Uncertain retry must preserve order and key");
    if (recovery && !gift) {
      assert.notEqual(key, submissions[0].key);
      assert.equal(submissions[0].order.first, "Alicia");
    }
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
      colors: directGift ? ["#ac3410", "Blue"] : [],
      first: recovery && !gift ? "Alice" : "Alicia",
      last: "Example",
      email: "alex@example.test",
      phone: gift ? "+34 600 000 000" : "",
      language: "Français",
      buyerLanguage: gift ? "es" : "fr",
      ...(gift ? {
        recipient: "Morgan", surname: "", destination: "buyer", recipientPhone: "",
        message: "", gifters: "Alex", multiple: "No", date: "",
        ...(directGift ? {
          destination: "direct", recipientEmail: "morgan@example.test", message: "Enjoy!",
          multiple: "Yes", include: "Yes", cc: "first@example.test, second@example.test", date: "2099-01-01",
        } : {}),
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
