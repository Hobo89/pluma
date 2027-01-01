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
  assert.match(voucher, /name="Check" size=\{28\}/);
  assert.doesNotMatch(read("src/styles/voucher-flow.css"), /content: "✓/);
  for (const [file, join] of [["menu-01", "miter"], ["close", "round"]]) {
    const svg = read("public/pluma-hero/assets/" + file + ".svg");
    assert.ok(svg.includes('stroke-width="1.75"'));
    assert.ok(svg.includes('stroke-linejoin="' + join + '"'));
  }
});
