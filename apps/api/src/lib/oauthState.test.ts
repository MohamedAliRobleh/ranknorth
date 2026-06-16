import { test } from "node:test";
import assert from "node:assert/strict";
import { createState, verifyState } from "./oauthState.js";

test("createState → verifyState round-trips the organizationId", () => {
  const state = createState("org_123");
  assert.equal(verifyState(state), "org_123");
});

test("verifyState rejects a tampered payload", () => {
  const state = createState("org_123");
  const [encoded, sig] = state.split(".");
  const forged = `${Buffer.from("org_evil.0").toString("base64url")}.${sig}`;
  assert.equal(verifyState(forged), null);
  assert.ok(encoded);
});

test("verifyState rejects garbage", () => {
  assert.equal(verifyState("not-a-valid-state"), null);
  assert.equal(verifyState(""), null);
});
