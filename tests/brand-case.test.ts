import assert from "node:assert/strict";
import { test } from "node:test";
import { translations } from "../src/i18n/translations.ts";
import { voucherTermsEn } from "../src/content/voucherTermsEn.ts";
import { translations as heroCopy } from "../src/pluma-hero/hero.js";

test("public brand copy consistently uses lowercase pluma", () => {
  for (const copy of [translations, voucherTermsEn, heroCopy]) {
    assert.doesNotMatch(JSON.stringify(copy), /\b(?:Pluma|PLUMA)\b/);
  }
});
