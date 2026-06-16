import { test } from "node:test";
import assert from "node:assert/strict";
import { mapStatus } from "./stripe.js";

test("mapStatus maps Stripe statuses to our enum", () => {
  assert.equal(mapStatus("trialing"), "TRIALING");
  assert.equal(mapStatus("active"), "ACTIVE");
  assert.equal(mapStatus("past_due"), "PAST_DUE");
  assert.equal(mapStatus("unpaid"), "UNPAID");
  assert.equal(mapStatus("canceled"), "CANCELED");
  assert.equal(mapStatus("incomplete_expired"), "CANCELED");
});

test("mapStatus defaults unknown statuses to PAST_DUE", () => {
  assert.equal(mapStatus("incomplete"), "PAST_DUE");
});
