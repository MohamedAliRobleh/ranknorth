// Signed OAuth state: carries the organizationId through the Google redirect
// without trusting the client. HMAC-signed with the server secret + short TTL.

import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env.js";

const TTL_MS = 10 * 60 * 1000; // 10 minutes

function sign(payload: string): string {
  return createHmac("sha256", env.CLERK_SECRET_KEY).update(payload).digest("base64url");
}

export function createState(organizationId: string): string {
  const payload = `${organizationId}.${Date.now()}`;
  return `${Buffer.from(payload).toString("base64url")}.${sign(payload)}`;
}

export function verifyState(state: string): string | null {
  const [encoded, sig] = state.split(".");
  if (!encoded || !sig) return null;

  const payload = Buffer.from(encoded, "base64url").toString("utf8");
  const expected = sign(payload);

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  const [organizationId, ts] = payload.split(".");
  if (!organizationId || !ts) return null;
  if (Date.now() - Number(ts) > TTL_MS) return null;

  return organizationId;
}
