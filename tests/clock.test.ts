import { test } from "node:test";
import assert from "node:assert/strict";
import { zonedParts } from "../src/lib/local/clock";
import { validTimezone } from "../src/lib/local/model";
test("brand clock uses the selected zone across different calendar days", () => {
  const instant = new Date("2026-12-03T18:00:00Z");
  assert.deepEqual(zonedParts(instant, "Pacific/Kiritimati"), {
    date: "2026-12-04",
    minutes: 480,
  });
  assert.deepEqual(zonedParts(instant, "Europe/Madrid"), {
    date: "2026-12-03",
    minutes: 1140,
  });
  assert.equal(validTimezone("Invalid/Zone"), false);
});
