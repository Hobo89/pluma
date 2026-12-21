import assert from "node:assert/strict";
import { test } from "node:test";
import { translations } from "../src/i18n/translations.ts";
import { voucherTermsEn } from "../src/content/voucherTermsEn.ts";
import { translations as heroCopy } from "../src/pluma-hero/hero.js";

test("public brand copy consistently uses lowercase pluma", () => {
  for (const copy of [translations, voucherTermsEn, heroCopy]) {
    JSON.stringify(copy, (key, value) => {
      if (typeof value === "string") {
        for (const word of value.match(/\bpluma\b/gi) ?? []) {
          assert.equal(word, "pluma", `Brand capitalization in ${key}`);
        }
      }
      return value;
    });
  }
});
