import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  eventEnquiryErrors,
  submitEventEnquiry,
  validGuestCount,
} from "../src/lib/eventEnquiry.ts";
import {
  carouselActiveIndex,
  carouselRotationDegrees,
} from "../src/lib/testimonialCarousel.ts";
import { translate } from "../src/i18n/translations.ts";

const copyKeys = [
  "events.hero.region",
  "events.hero.title",
  "events.hero.support",
  "events.hero.facts",
  "events.planning.title",
  "events.planning.space.title",
  "events.planning.space.body",
  "events.planning.quote.title",
  "events.planning.quote.body",
  "events.planning.schedule.title",
  "events.planning.schedule.body",
  "events.planning.policy",
  "events.organiser.quote",
  "events.organiser.role",
  "events.organiser.instagram",
  "events.organiser.facebook",
  "events.organiser.website",
  "events.request.title",
  "events.request.body",
  "events.request.button",
  "events.form.plans",
  "events.form.emailDraft",
  "events.form.submit",
  "events.home.title",
  "events.home.link",
  "nav.events",
  "meta.pages.events.title",
  "legal.retreatTerms",
  "legalPages.retreatTerms.title",
  "legalPages.retreatTerms.summary",
];

describe("retreats page copy", () => {
  it("keeps the supplied English lines and a Spanish equivalent", () => {
    assert.equal(
      translate("en", "events.hero.title"),
      "Massage for retreats and villa stays",
    );
    assert.equal(
      translate("en", "events.hero.support"),
      "I bring everything to your venue and fit sessions around your programme, with private massages tailored to each guest.",
    );
    assert.equal(translate("en", "events.request.button"), "request a proposal");
    assert.equal(translate("es", "events.request.button"), "pedir una propuesta");
    assert.match(translate("en", "events.planning.quote.body"), /25%/);
    assert.match(translate("en", "events.planning.quote.body"), /14 days/);
    assert.match(translate("en", "events.hero.facts"), /120 minutes/);
    assert.equal(
      translate("en", "events.organiser.quote"),
      "“Stephen provided holistic massage treatments for some of the retreat participants, which were greatly appreciated.”",
    );

    for (const key of copyKeys) {
      assert.notEqual(translate("en", key), key);
      assert.notEqual(translate("es", key), key);
    }
  });
});

describe("event testimonial carousel", () => {
  it("continues forward from the last face to the first", () => {
    const count = 5;
    const from = carouselRotationDegrees(4, count);
    const to = carouselRotationDegrees(5, count);
    assert.equal(to - from, 72);
    assert.equal(carouselActiveIndex(4, count), 4);
    assert.equal(carouselActiveIndex(5, count), 0);
    assert.equal(carouselActiveIndex(-1, count), 4);
  });
});

describe("event enquiry email draft", () => {
  it("requires three or more whole guests, allows empty notes, and opens a labelled draft", () => {
    assert.equal(validGuestCount("3"), true);
    assert.equal(validGuestCount("2"), false);
    assert.equal(validGuestCount("3.5"), false);
    assert.equal(validGuestCount(""), false);

    const invalid = eventEnquiryErrors({
      name: "",
      email: "not-an-email",
      location: "",
      when: "",
      guests: "2",
      gathering: "",
      plans: "",
    });
    assert.ok(invalid.name);
    assert.ok(invalid.email);
    assert.ok(invalid.guests);
    assert.equal(invalid.plans, undefined);

    const input = {
      name: "Ada Organiser",
      email: "ada@example.com",
      location: "A villa near Jávea",
      when: "undecided",
      guests: "6",
      gathering: "",
      plans: "",
    };
    assert.deepEqual(eventEnquiryErrors(input), {});

    const submission = submitEventEnquiry(
      input,
      "en",
      "2026-11-04T12:00:00.000Z",
    );
    assert.equal(submission.delivered, false);
    assert.equal(submission.reason, "email-draft");
    assert.equal(submission.inbox, "hello@pluma.life");
    assert.match(submission.mailto, /^mailto:hello@pluma\.life\?/);
    assert.match(submission.mailto, /Retreat/);
    assert.equal(submission.record.status, "New enquiry");
    assert.equal(submission.record.guests, 6);
    assert.equal(submission.record.submittedAt, "2026-11-04T12:00:00.000Z");
    assert.equal(submission.record.plans, "");
  });
});
