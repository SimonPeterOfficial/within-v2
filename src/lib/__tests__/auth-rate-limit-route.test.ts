import "./test-database";
import assert from "node:assert/strict";
import { test } from "node:test";
import { eq } from "drizzle-orm";

test("signin failures and duplicate signup abuse are limited at their route boundaries", async () => {
  const { POST: signIn } = await import("../../app/api/auth/signin/route");
  const { POST: signUp } = await import("../../app/api/auth/signup/route");
  const { db, users } = await import("@/lib/db");
  const { hashPassword } = await import("@/lib/auth/password");

  const previousHeader = process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER;
  process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER = "x-real-ip";
  const email = "test-rate-route-" + Date.now() + "@example.invalid";
  const { hash, salt } = await hashPassword("correct-test-password");
  const [user] = await db.insert(users).values({
    email,
    name: "Rate Limit Route Test",
    passwordHash: hash,
    passwordSalt: salt,
  }).returning({ id: users.id });

  const post = (url: string, body: unknown) => new Request("https://within.invalid" + url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": "198.51.100.42" },
    body: JSON.stringify(body),
  });

  try {
    for (let attempt = 0; attempt < 15; attempt++) {
      const response = await signIn(post("/api/auth/signin", { email, password: "wrong-test-password" }));
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), { ok: false, error: "Incorrect email or password." });
    }
    const blockedSignIn = await signIn(post("/api/auth/signin", { email, password: "wrong-test-password" }));
    assert.equal(blockedSignIn.status, 429);
    assert.ok(Number(blockedSignIn.headers.get("retry-after")) >= 1);

    for (let attempt = 0; attempt < 5; attempt++) {
      const response = await signUp(post("/api/auth/signup", {
        name: "Duplicate Signup",
        email,
        password: "a-strong-test-password",
      }));
      assert.equal(response.status, 409);
    }
    const blockedSignUp = await signUp(post("/api/auth/signup", {
      name: "Duplicate Signup",
      email,
      password: "a-strong-test-password",
    }));
    assert.equal(blockedSignUp.status, 429);
    assert.ok(Number(blockedSignUp.headers.get("retry-after")) >= 1);
  } finally {
    await db.delete(users).where(eq(users.id, user.id));
    if (previousHeader === undefined) delete process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER;
    else process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER = previousHeader;
  }
});
