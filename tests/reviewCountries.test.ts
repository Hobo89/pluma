import assert from "node:assert/strict";
import { test } from "node:test";
import { testimonials } from "../src/content/testimonials.ts";
import { countries, reviewsFor } from "../src/pages/reviewCountries.ts";

test("every published review is reachable, including regional and dual attributions", () => {
  const groups = countries.map(([key]) => reviewsFor(key));
  assert.ok(groups.every(group => group.length));
  assert.deepEqual(new Set(groups.flat()), new Set(testimonials));
  assert.ok(reviewsFor("spain").some(r => r.countriesKey === "catalonia"));
  for (const key of ["india", "unitedStates"] as const) {
    assert.ok(reviewsFor(key).some(r => r.countriesKey === "unitedStatesIndia"));
  }
});
