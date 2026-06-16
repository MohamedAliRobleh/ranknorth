import { test } from "node:test";
import assert from "node:assert/strict";
import { PLAN_LIMITS, TRIAL_DAYS } from "./plans.js";

test("plan limits match the product spec", () => {
  assert.equal(PLAN_LIMITS.STARTER.maxProjects, 1);
  assert.equal(PLAN_LIMITS.STARTER.maxKeywords, 20);
  assert.equal(PLAN_LIMITS.STARTER.maxUsers, 1);
  assert.equal(PLAN_LIMITS.STARTER.pdfReports, false);

  assert.equal(PLAN_LIMITS.PRO.maxProjects, 5);
  assert.equal(PLAN_LIMITS.PRO.maxKeywords, 100);
  assert.equal(PLAN_LIMITS.PRO.pdfReports, true);
  assert.equal(PLAN_LIMITS.PRO.whiteLabel, false);

  assert.equal(PLAN_LIMITS.AGENCY.maxProjects, 25);
  assert.equal(PLAN_LIMITS.AGENCY.maxKeywords, 500);
  assert.equal(PLAN_LIMITS.AGENCY.maxUsers, Number.POSITIVE_INFINITY);
  assert.equal(PLAN_LIMITS.AGENCY.whiteLabel, true);
});

test("prices are the Canadian monthly amounts", () => {
  assert.equal(PLAN_LIMITS.STARTER.priceMonthly, 49);
  assert.equal(PLAN_LIMITS.PRO.priceMonthly, 99);
  assert.equal(PLAN_LIMITS.AGENCY.priceMonthly, 299);
});

test("trial is 14 days", () => {
  assert.equal(TRIAL_DAYS, 14);
});
