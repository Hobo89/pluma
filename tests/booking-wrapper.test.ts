import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { durationFromRange } from "../src/lib/bookingDuration.ts";
import { parseDuration } from "../src/config/pricing.ts";
import { site } from "../src/config/site.ts";
import { EVENT_ENQUIRY_INBOX } from "../src/lib/eventEnquiry.ts";
import { translate } from "../src/i18n/translations.ts";

describe("booking duration authority", () => {
  it("keeps 60, 90 and 120 deep-link durations and infers a confirmed length", () => {
    assert.equal(parseDuration("60"), 60);
    assert.equal(parseDuration("90"), 90);
    assert.equal(parseDuration("120"), 120);
    assert.equal(parseDuration("30"), null);

    assert.equal(
      durationFromRange("2026-12-20T10:00:00.000Z", "2026-12-20T11:00:00.000Z"),
      60,
    );
    assert.equal(
      durationFromRange("2026-12-20T10:00:00.000Z", "2026-12-20T11:30:00.000Z"),
      90,
    );
    assert.equal(
      durationFromRange("2026-12-20T10:00:00.000Z", "2026-12-20T12:00:00.000Z"),
      120,
    );
    assert.equal(durationFromRange("2026-12-20T10:00:00.000Z"), undefined);
  });
});

describe("booking wrapper copy", () => {
  it("uses the shared three-minute, stairs, sender and inbox lines", () => {
    assert.equal(translate("en", "booking.dialogTitle"), "book your massage");
    assert.equal(translate("es", "booking.dialogTitle"), "reserva tu masaje");
    assert.match(translate("en", "booking.intro"), /three-minute walk/);
    assert.match(translate("es", "booking.intro"), /tres minutos a pie/);
    assert.equal(translate("en", "booking.access"), "Third floor, stairs only.");
    assert.equal(translate("es", "booking.access"), "Tercer piso, solo escaleras.");
    assert.match(translate("en", "booking.confirmation"), /hello@cal\.com/);
    assert.match(translate("es", "booking.confirmation"), /hello@cal\.com/);
    for (const language of ["en", "es"] as const) {
      assert.match(translate(language, "booking.nativeConfirmation"), /stephen@pluma\.life/);
      assert.match(translate(language, "booking.calendarInvitation"), /hello@cal\.com/);
    }
    assert.match(translate("en", "booking.timeoutBody"), /\{email\}/);
    assert.equal(translate("en", "booking.emailFallback"), "Email {email}");
    assert.doesNotMatch(translate("en", "booking.intro"), /five-minute/);
    assert.doesNotMatch(translate("es", "booking.intro"), /cinco minutos/);
    assert.equal(EVENT_ENQUIRY_INBOX, site.email);
  });
});
