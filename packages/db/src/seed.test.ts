// Validates the ranking-series generator that feeds the dashboard trend chart
// and top-movers widget. No database required.

import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSeries } from "./seed.js";

const spec = {
  term: "x",
  searchVolume: 100,
  difficulty: 30,
  intent: "transactional",
  cluster: "c",
  startPos: 30,
  endPos: 5,
};

test("series has the expected number of points", () => {
  const s = buildSeries(spec);
  assert.equal(s.length, 28 / 2 + 1); // DAYS/STEP_DAYS + 1
});

test("all positions are clamped to 1..100", () => {
  for (const p of buildSeries(spec)) {
    assert.ok(p.position >= 1 && p.position <= 100, `out of range: ${p.position}`);
  }
});

test("series trends from startPos toward endPos", () => {
  const s = buildSeries(spec);
  // first point near start, last near end (allowing for ±noise)
  assert.ok(Math.abs(s[0]!.position - spec.startPos) <= 3);
  assert.ok(Math.abs(s[s.length - 1]!.position - spec.endPos) <= 3);
});

test("checkedAt is chronological (oldest first, newest last)", () => {
  const s = buildSeries(spec);
  for (let i = 1; i < s.length; i++) {
    assert.ok(s[i]!.checkedAt.getTime() > s[i - 1]!.checkedAt.getTime());
  }
});
