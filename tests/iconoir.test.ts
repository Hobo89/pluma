import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (file: string) => readFileSync(new URL("../" + file, import.meta.url), "utf8");

test("reviewed icons retain the approved size and stroke", () => {
  const icon = read("src/components/LineIcon.tsx");
  assert.match(icon, /strokeWidth=\{1.75\}/);
  assert.match(icon, /aria-hidden="true"/);
  const voucher = read("src/components/voucher/VoucherFlow.tsx");
  assert.match(voucher, /name=\{playing \? "Pause" : "Play"\} size=\{16\}/);
  assert.equal(voucher.match(/name="Check" size=\{16\}/g)?.length, 2);
  assert.match(voucher, /name=\{result.ok \? "Check" : "WarningCircle"\} size=\{28\}/);
  assert.doesNotMatch(read("src/styles/voucher-flow.css"), /content: "✓/);
  for (const [file, join] of [["menu-01", "miter"], ["close", "round"]]) {
    const svg = read("public/pluma-hero/assets/" + file + ".svg");
    assert.ok(svg.includes('stroke-width="1.75"'));
    assert.ok(svg.includes('stroke-linejoin="' + join + '"'));
  }
});

test("studio heat lines and all retreat marks use their intended artwork", () => {
  const studio = read("src/components/StudioIcons.tsx");
  assert.match(studio, /M8.1 8.35.*M12 8.35.*M15.9 8.35/);
  const retreat = read("src/pages/EventsPage.tsx");
  for (const name of ["Home", "PageStar", "CalendarCheck", "Instagram", "Facebook", "Globe", "Xmark"]) {
    assert.ok(retreat.includes('"' + name + '"'), name);
  }
  assert.doesNotMatch(read("src/styles/events.css"), /stroke-width: 1.65/);
});

test("approved controls use Iconoir and preserve both FAQ states", () => {
  const faq = read("src/components/FAQ.tsx");
  for (const name of ["Plus", "Minus"]) {
    assert.ok(faq.includes('name="' + name + '" size={20}'));
  }
  assert.match(read("src/pages/ReviewsPage.tsx"), /<FaqIcon \/>/);
  const voucher = read("src/components/voucher/VoucherFlow.tsx");
  assert.equal(voucher.match(/name="ArrowRight" size=\{18\}/g)?.length, 2);
  assert.doesNotMatch(voucher, /→/);
});
