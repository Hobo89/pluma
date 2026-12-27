import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const testimonials = readFileSync(
  new URL("../src/components/Testimonials.tsx", import.meta.url),
  "utf8",
);
const safety = readFileSync(
  new URL("../src/components/SafetyControl.tsx", import.meta.url),
  "utf8",
);
const footer = readFileSync(
  new URL("../src/components/Footer.tsx", import.meta.url),
  "utf8",
);
const tokens = readFileSync(
  new URL("../src/styles/tokens.css", import.meta.url),
  "utf8",
);
const studio = readFileSync(
  new URL("../src/styles/pluma-studio.css", import.meta.url),
  "utf8",
);
const overrides = readFileSync(
  new URL("../src/styles/pluma-studio-overrides.css", import.meta.url),
  "utf8",
);
const meet = readFileSync(
  new URL("../src/components/MeetStephen.tsx", import.meta.url),
  "utf8",
);
const hero = readFileSync(
  new URL("../src/pluma-hero/hero.css", import.meta.url),
  "utf8",
);
const pricingInvite = readFileSync(
  new URL("../src/components/PricingVoucherInvite.tsx", import.meta.url),
  "utf8",
);
const voucherFlow = readFileSync(
  new URL("../src/components/voucher/VoucherFlow.tsx", import.meta.url),
  "utf8",
);

test("homepage review and safety headings stay visible", () => {
  assert.match(testimonials, /psl-testimonial-wall__title/);
  assert.doesNotMatch(
    testimonials,
    /testimonials-heading" className="psl-sr-only"/,
  );
  assert.match(safety, /id="safety-heading" className="psl-title"/);
  assert.doesNotMatch(safety, /safety-heading" className="psl-sr-only"/);
});

test("footer separates page navigation from legal links", () => {
  assert.match(footer, /psl-footer__navs/);
  assert.match(footer, /Footer navigation/);
  assert.match(footer, /Navegación del pie de página/);
  assert.doesNotMatch(footer, /aria-label=\{t\("nav.navigation"\)\}/);
  assert.match(footer, /aria-label=\{t\("footer.legalTitle"\)\}/);
});

test("phone centered titles keep equal inset beside the home mark", () => {
  assert.match(
    overrides,
    /main \.psl-section-head--stack \.psl-page-title,/,
  );
  assert.match(overrides, /main \.psl-feature__body \.psl-title,/);
  assert.match(
    overrides,
    /main \.psl-page:not\(:has\(\.psl-legal\)\):not\(\.psl-events\) > \.psl-page-title,/,
  );
  assert.match(
    overrides,
    /padding-inline: 4.5rem;/,
  );
});

test("pricing invite reuses the current Gifts and Passes card artwork", () => {
  assert.match(voucherFlow, /\/vouchers\/card\$\{index\}\.webp/);
  assert.match(pricingInvite, /\/vouchers\/card4\.webp/);
  assert.match(pricingInvite, /\/vouchers\/card0\.webp/);
  assert.match(pricingInvite, /\/vouchers\/card3\.webp/);
  assert.match(pricingInvite, /\/vouchers\/card1\.webp/);
  assert.doesNotMatch(pricingInvite, /pluma-bono-/);
  assert.doesNotMatch(pricingInvite, /bonoStripCards/);
  assert.match(pricingInvite, /to="\/member-card"/);
});

test("pricing page uses the spacing scale between cards, tables, and notes", () => {
  assert.match(
    overrides,
    /\.psl-pricing-section \.psl-session-cards \{\s*gap: var\(--psl-space-6\);/,
  );
  assert.match(
    overrides,
    /\.psl-pricing-section \.psl-legal__table-wrap \{\s*margin-block-start: var\(--psl-space-12\);/,
  );
  assert.match(
    overrides,
    /\.psl-pricing-terms \{\s*margin-top: var\(--psl-space-12\);/,
  );
});

test("spacing role tokens follow the 4px scale", () => {
  assert.match(tokens, /--psl-space-inline: var\(--psl-space-2\);/);
  assert.match(tokens, /--psl-space-column: var\(--psl-space-12\);/);
  assert.match(tokens, /--psl-space-chapter: var\(--psl-space-30\);/);
  assert.match(tokens, /--psl-space-aside: var\(--psl-space-8\);/);
});

test("desktop containers keep a usable floor before the large-screen measure", () => {
  assert.match(tokens, /--psl-container-floor: 60rem;/);
  assert.match(tokens, /max\(67%, var\(--psl-container-floor\)\)/);
  assert.match(tokens, /calc\(100% - 2 \* var\(--psl-gutter\)\)/);
  assert.match(studio, /\.psl-container \{ width: var\(--psl-container-width\);/);
  assert.match(overrides, /width: var\(--psl-container-width\);/);
});

test("Meet heading shares the centered chapter alignment", () => {
  assert.match(meet, /className="psl-title psl-meet__title"/);
  assert.match(overrides, /\.psl-meet__title \{/);
  assert.doesNotMatch(
    meet,
    /psl-meet__body">\s*<BrandMarkedHeading/,
  );
});

test("session cards stay three-up only when the column can hold them", () => {
  assert.match(
    overrides,
    /@media \(max-width: 991px\) \{\s*\.psl-session-cards \{\s*grid-template-columns: minmax\(0, 1fr\);/,
  );
  assert.match(
    overrides,
    /@media \(max-width: 991px\) \{[\s\S]*?\.psl-session-card:not\(\.psl-session-card--recommended\) \.psl-session-card__badge-row \{\s*display: none;/,
  );
  assert.doesNotMatch(overrides, /#durations \.psl-session-cards/);
});

test("hero photo locks to the body column and CTA uses chapter spacing", () => {
  assert.match(hero, /width:min\(100%,var\(--ph-body-column,940px\)\)/);
  assert.match(hero, /67cqw/);
  assert.match(hero, /padding-bottom: var\(--psl-space-chapter, 120px\);/);
});
