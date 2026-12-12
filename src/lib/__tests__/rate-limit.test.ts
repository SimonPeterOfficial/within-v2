import assert from "node:assert/strict";
import { test } from "node:test";
import {
  InMemoryRateLimiter,
  clientKeyFrom,
  rateLimitHeaders,
  rateLimitRequest,
  rateLimitResponse,
} from "../auth/rate-limit";
import { readBoundedJson } from "../auth/request-body";

test("X-Forwarded-For is ignored unless a trusted proxy header is explicitly configured", () => {
  const request = new Request("https://within.invalid/api/auth/signin", {
    headers: { "x-forwarded-for": "198.51.100.99, 203.0.113.8" },
  });
  assert.equal(clientKeyFrom(request, null), null);
  assert.equal(clientKeyFrom(request, "x-forwarded-for"), "ip:203.0.113.8");
  assert.equal(clientKeyFrom(request, "x-real-ip"), null);
});

test("missing or malformed client IP data fails closed to no IP identity", () => {
  assert.equal(clientKeyFrom(new Request("https://within.invalid"), "x-forwarded-for"), null);
  const malformed = new Request("https://within.invalid", {
    headers: { "x-real-ip": "not-an-ip" },
  });
  assert.equal(clientKeyFrom(malformed, "x-real-ip"), null);
});

test("sliding-window limits expire correctly and provide an accurate Retry-After", async () => {
  const limiter = new InMemoryRateLimiter();
  assert.deepEqual(await limiter.consume("login", 2, 1_000, 100), { ok: true });
  assert.deepEqual(await limiter.consume("login", 2, 1_000, 200), { ok: true });
  const blocked = await limiter.consume("login", 2, 1_000, 201);
  assert.deepEqual(blocked, { ok: false, retryAfterSeconds: 1 });
  assert.deepEqual(rateLimitHeaders(blocked), { "Retry-After": "1" });
  assert.deepEqual(await limiter.consume("login", 2, 1_000, 1_101), { ok: true });
});

test("concurrent consumes cannot exceed the limit within one process", async () => {
  const limiter = new InMemoryRateLimiter();
  const decisions = await Promise.all(
    Array.from({ length: 40 }, () => limiter.consume("same-client", 6, 60_000, 10_000)),
  );
  assert.equal(decisions.filter((decision) => decision.ok).length, 6);
  assert.equal(decisions.filter((decision) => !decision.ok).length, 34);
});

test("bucket storage stays within capacity and recovers after bucket expiry", async () => {
  const limiter = new InMemoryRateLimiter(2);
  assert.deepEqual(await limiter.consume("a", 1, 1_000, 0), { ok: true });
  assert.deepEqual(await limiter.consume("b", 1, 1_000, 0), { ok: true });
  const capacityDenied = await limiter.consume("c", 1, 1_000, 10);
  assert.equal(capacityDenied.ok, false);
  assert.equal(limiter.bucketCount, 2);
  assert.deepEqual(await limiter.consume("c", 1, 1_000, 1_001), { ok: true });
  assert.equal(limiter.bucketCount, 1);
});

test("request limits use conservative fallback buckets when no trusted IP exists", async () => {
  const previousHeader = process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER;
  delete process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER;
  const limiter = new InMemoryRateLimiter();
  const spoofed = new Request("https://within.invalid", {
    headers: { "x-forwarded-for": "192.0.2.77" },
  });
  const config = {
    namespace: "signin-test",
    limit: 1,
    windowMs: 60_000,
    fallbackLimit: 2,
    fallbackWindowMs: 60_000,
  };
  try {
    assert.deepEqual(await rateLimitRequest(spoofed, config, limiter), { ok: true });
    assert.deepEqual(await rateLimitRequest(spoofed, config, limiter), { ok: true });
    const denied = await rateLimitRequest(spoofed, config, limiter);
    assert.deepEqual(denied, { ok: false, retryAfterSeconds: 60 });
    assert.deepEqual(rateLimitHeaders(denied), { "Retry-After": "60" });
  } finally {
    if (previousHeader === undefined) delete process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER;
    else process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER = previousHeader;
  }
});

test("identity buckets are isolated and do not retain raw account identifiers", async () => {
  const previousHeader = process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER;
  delete process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER;
  const limiter = new InMemoryRateLimiter();
  const request = new Request("https://within.invalid");
  const config = {
    namespace: "clerk-link-test",
    limit: 10,
    windowMs: 60_000,
    fallbackLimit: 10,
    fallbackWindowMs: 60_000,
    identityLimit: 1,
    identityWindowMs: 60_000,
  };
  try {
    assert.equal((await rateLimitRequest(request, { ...config, identity: "clerk-user-a" }, limiter)).ok, true);
    assert.equal((await rateLimitRequest(request, { ...config, identity: "clerk-user-a" }, limiter)).ok, false);
    assert.equal((await rateLimitRequest(request, { ...config, identity: "clerk-user-b" }, limiter)).ok, true);
  } finally {
    if (previousHeader === undefined) delete process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER;
    else process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER = previousHeader;
  }
});

test("a valid request is admitted after its cooldown expires", async () => {
  const limiter = new InMemoryRateLimiter();
  assert.equal((await limiter.consume("cooldown", 1, 500, 0)).ok, true);
  assert.equal((await limiter.consume("cooldown", 1, 500, 1)).ok, false);
  assert.equal((await limiter.consume("cooldown", 1, 500, 501)).ok, true);
});

test("blocked auth-route response uses 429, a generic body, and Retry-After", async () => {
  assert.equal(rateLimitResponse({ ok: true }, "Too many attempts."), null);
  const response = rateLimitResponse({ ok: false, retryAfterSeconds: 17 }, "Too many attempts. Please try again later.");
  assert.ok(response);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "17");
  assert.deepEqual(await response.json(), { ok: false, error: "Too many attempts. Please try again later." });
});

test("bounded JSON parsing accepts small bodies and rejects oversized or malformed input", async () => {
  const valid = await readBoundedJson(
    new Request("https://within.invalid", { method: "POST", body: JSON.stringify({ email: "a@example.invalid" }) }),
    100,
  );
  assert.deepEqual(valid, { ok: true, value: { email: "a@example.invalid" } });

  const oversized = await readBoundedJson(
    new Request("https://within.invalid", { method: "POST", body: "x".repeat(40) }),
    16,
  );
  assert.deepEqual(oversized, { ok: false, reason: "too_large" });

  const malformed = await readBoundedJson(
    new Request("https://within.invalid", { method: "POST", body: "{" }),
    16,
  );
  assert.deepEqual(malformed, { ok: false, reason: "invalid" });
});
