import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, verifyPassword } from "../auth/password";
import { SESSION_BROWSER_MAX_AGE_MS, SESSION_MAX_AGE_MS, createSessionToken, createSignedToken, verifySessionToken } from "../auth/session-token";
import { sessionCookieOptions } from "../auth/session-cookie";

test("password hashes are salted and verify only the matching password", async () => {
  const first = await hashPassword("correct horse battery staple");
  const second = await hashPassword("correct horse battery staple");

  assert.notEqual(first.salt, second.salt);
  assert.notEqual(first.hash, second.hash);
  assert.equal(await verifyPassword("correct horse battery staple", first.salt, first.hash), true);
  assert.equal(await verifyPassword("incorrect password", first.salt, first.hash), false);
});

test("session tokens validate, reject tampering, malformed input, and expiry", async () => {
  const previousSecret = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = "isolated-auth-unit-test-secret";

  try {
    const now = Date.now();
    const token = await createSessionToken("test-user-id", "user", now);
    const payload = await verifySessionToken(token);
    assert.equal(payload?.sub, "test-user-id");
    assert.equal(payload?.role, "user");
    assert.equal(await verifySessionToken(`${token}x`), null);
    assert.equal(await verifySessionToken("malformed"), null);

    const expired = await createSessionToken("test-user-id", "user", now - SESSION_MAX_AGE_MS - 1);
    assert.equal(await verifySessionToken(expired), null);

    const browserSession = await createSessionToken("test-user-id", "user", now, { remember: false });
    const browserPayload = await verifySessionToken(browserSession, now + SESSION_BROWSER_MAX_AGE_MS - 1);
    assert.equal(browserPayload?.remember, false);
    assert.equal(browserPayload?.exp, now + SESSION_BROWSER_MAX_AGE_MS);
    assert.equal(await verifySessionToken(browserSession, now + SESSION_BROWSER_MAX_AGE_MS), null);

    const legacyPayload = await createSignedToken({ sub: "old-user", role: "user", iat: now, exp: now + SESSION_MAX_AGE_MS });
    assert.equal(await verifySessionToken(legacyPayload), null, "pre-session-id tokens require reauthentication");
  } finally {
    if (previousSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = previousSecret;
  }
});

test("remember choice selects persistent versus browser-session cookie options", () => {
  const persistent = sessionCookieOptions({ remember: true, secure: true });
  assert.equal(persistent.maxAge, SESSION_MAX_AGE_MS / 1000);
  assert.equal(persistent.httpOnly, true);
  assert.equal(persistent.secure, true);

  const browserSession = sessionCookieOptions({ remember: false, secure: false });
  assert.equal(browserSession.maxAge, undefined);
  assert.equal(browserSession.httpOnly, true);
  assert.equal(browserSession.secure, false);
  assert.equal(browserSession.sameSite, "lax");
});
