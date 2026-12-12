import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { middleware } from "../../middleware";
import { verifyAdminSession } from "../admin/auth";
import { createSignedToken } from "../auth/session-token";

test("Clerk identity alone cannot enter admin pages", async () => {
  const request = new NextRequest("https://within.test/admin", {
    headers: { cookie: "__session=clerk-session-placeholder" },
  });
  const response = await middleware(request);
  assert.equal(response.status, 307);
  assert.equal(response.headers.get("location"), "https://within.test/admin/login");
});

test("valid admin session admits page access; expired or invalid sessions do not", async () => {
  const previousSecret = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = "isolated-admin-boundary-test-secret";
  try {
    const validToken = await createSignedToken({ authenticated: true, loginTime: Date.now() });
    const validResponse = await middleware(
      new NextRequest("https://within.test/admin", {
        headers: { cookie: `within-admin-session=admin_${validToken}` },
      }),
    );
    assert.equal(validResponse.status, 200);

    const expiredToken = await createSignedToken({
      authenticated: true,
      loginTime: Date.now() - 25 * 60 * 60 * 1000,
    });
    const expiredResponse = await middleware(
      new NextRequest("https://within.test/admin", {
        headers: { cookie: `within-admin-session=admin_${expiredToken}` },
      }),
    );
    assert.equal(expiredResponse.status, 307);
    assert.equal(await verifyAdminSession(`admin_${expiredToken}`), null);
    assert.equal(await verifyAdminSession("admin_invalid"), null);
    // Admin APIs authenticate through this same verifier; a Clerk session
    // cookie alone supplies no admin-session value.
    assert.equal(await verifyAdminSession(""), null);
    assert.ok(await verifyAdminSession(`admin_${validToken}`));
  } finally {
    if (previousSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = previousSecret;
  }
});
