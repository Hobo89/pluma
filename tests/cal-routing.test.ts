import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calDirectUrl, calTargetFor } from "../src/config/cal.ts";

describe("public Cal.com routing", () => {
  it("opens the live public event for a generic booking", () => {
    const target = calTargetFor();
    assert.equal(target?.link, "pluma-massage-studio/60m-massage");
    assert.deepEqual(target?.params, {});
    assert.equal(calDirectUrl(target!), "https://cal.com/pluma-massage-studio/60m-massage");
  });

  it("preselects 60, 90 and 120 on the same public event", () => {
    for (const duration of [60, 90, 120] as const) {
      const target = calTargetFor(duration);
      assert.equal(target?.link, "pluma-massage-studio/60m-massage");
      assert.deepEqual(target?.params, { duration: String(duration) });
      assert.equal(target?.durationMatched, true);
      assert.equal(
        calDirectUrl(target!),
        `https://cal.com/pluma-massage-studio/60m-massage?duration=${duration}`,
      );
    }
  });
});
