import assert from "node:assert/strict";
import { test } from "node:test";
import { madridDay, shiftMonth, monthGrid, groupBookingSlots } from "../src/lib/bookingCalendar.ts";

test("calendar groups provider instants by Madrid date, including summer and winter offsets", () => {
  assert.equal(madridDay("2026-12-19T23:30:00Z"), "2026-12-20");
  assert.equal(madridDay("2027-07-14T22:30:00Z"), "2027-07-15");
  assert.deepEqual([...groupBookingSlots(["2026-12-19T23:30:00Z", "2026-12-19T23:30:00Z", "2026-12-20T08:00:00Z"]).entries()], [["2026-12-20", ["2026-12-19T23:30:00Z", "2026-12-20T08:00:00Z"]]]);
});

test("calendar is Monday-first and handles month and year rollover", () => {
  assert.equal(shiftMonth("2026-12",1),"2027-01");
  assert.equal(shiftMonth("2027-01",-1),"2026-12");
  const grid = monthGrid("2026-12");
  assert.equal(grid[0],null);
  assert.equal(grid[1],"2026-12-01");
  assert.equal(grid.filter(Boolean).length,31);
  assert.equal(monthGrid("2028-02").filter(Boolean).length,29);
});
