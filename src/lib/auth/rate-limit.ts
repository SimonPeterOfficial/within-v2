/** Process-local rate limiting for request handlers. */
import "server-only";
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import type { RateLimitResult } from "./rate-limit-types";

export type RateLimitDecision = RateLimitResult;

export interface RateLimiter {
  consume(key: string, limit: number, windowMs: number): Promise<RateLimitDecision>;
}

type Bucket = { timestamps: number[]; windowMs: number };
const MAX_EVENTS_PER_BUCKET = 500;
const MAX_BUCKETS = 10_000;

/** Sliding-window limiter with synchronous in-process state mutation. */
export class InMemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private operations = 0;
  private readonly maxBuckets: number;

  constructor(maxBuckets = 5_000) {
    this.maxBuckets = Math.max(1, Math.min(MAX_BUCKETS, Math.floor(maxBuckets)));
  }

  get bucketCount(): number {
    return this.buckets.size;
  }

  async consume(key: string, limit: number, windowMs: number, now = Date.now()): Promise<RateLimitDecision> {
    if (
      !key ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > MAX_EVENTS_PER_BUCKET ||
      !Number.isFinite(windowMs) ||
      windowMs < 1
    ) {
      return { ok: false, retryAfterSeconds: 1 };
    }

    const existing = this.buckets.get(key);
    const window = existing?.windowMs === windowMs ? existing : { timestamps: existing?.timestamps ?? [], windowMs };
    const cutoff = now - windowMs;
    window.timestamps = window.timestamps.filter((timestamp) => timestamp > cutoff);

    if (window.timestamps.length >= limit) {
      this.buckets.set(key, window);
      this.maybeSweep(now);
      const oldest = window.timestamps[0] ?? now;
      return {
        ok: false,
        retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
      };
    }

    if (!existing && this.buckets.size >= this.maxBuckets) {
      this.sweepExpired(now);
      if (this.buckets.size >= this.maxBuckets) {
        return { ok: false, retryAfterSeconds: this.capacityRetryAfter(now) };
      }
    }

    window.timestamps.push(now);
    this.buckets.set(key, window);
    this.maybeSweep(now);
    return { ok: true };
  }

  private maybeSweep(now: number): void {
    this.operations++;
    if (this.operations % 128 === 0 || this.buckets.size > this.maxBuckets) {
      this.sweepExpired(now);
    }
  }

  private sweepExpired(now: number): void {
    for (const [key, bucket] of this.buckets) {
      const cutoff = now - bucket.windowMs;
      bucket.timestamps = bucket.timestamps.filter((timestamp) => timestamp > cutoff);
      if (bucket.timestamps.length === 0) this.buckets.delete(key);
    }
  }

  private capacityRetryAfter(now: number): number {
    let earliestExpiry = Number.POSITIVE_INFINITY;
    for (const bucket of this.buckets.values()) {
      const first = bucket.timestamps[0];
      if (first !== undefined) earliestExpiry = Math.min(earliestExpiry, first + bucket.windowMs);
    }
    return Number.isFinite(earliestExpiry)
      ? Math.max(1, Math.ceil((earliestExpiry - now) / 1000))
      : 1;
  }
}

export type TrustedClientIpHeader = "x-forwarded-for" | "x-real-ip";

function configuredTrustedHeader(): TrustedClientIpHeader | null {
  const value = process.env.WITHIN_TRUSTED_CLIENT_IP_HEADER?.trim().toLowerCase();
  return value === "x-forwarded-for" || value === "x-real-ip" ? value : null;
}

/**
 * Returns an IP key only when deployment configuration explicitly names a
 * forwarding header whose proxy contract has been verified. For XFF, use the
 * rightmost address: the trusted proxy must append or overwrite the client IP.
 * An absent, malformed, or unconfigured source returns null.
 */
export function clientKeyFrom(
  request: Request,
  trustedHeader: TrustedClientIpHeader | null = configuredTrustedHeader(),
): string | null {
  if (!trustedHeader) return null;
  const raw = request.headers.get(trustedHeader);
  if (!raw) return null;
  const candidate = (trustedHeader === "x-forwarded-for" ? raw.split(",").at(-1) : raw)?.trim();
  if (!candidate || isIP(candidate) === 0) return null;
  return "ip:" + candidate.toLowerCase();
}

/** Hash identity values so emails and other identifiers are not retained in map keys. */
export function rateLimitIdentityKey(namespace: string, identity: string): string {
  const digest = createHash("sha256").update(identity.trim()).digest("hex");
  return namespace + ":identity:" + digest;
}

/** Default per-process limiter. It is not shared across server instances. */
export const rateLimiter = new InMemoryRateLimiter();

if (
  process.env.NODE_ENV === "production" &&
  process.env.NEXT_PHASE !== "phase-production-build" &&
  !configuredTrustedHeader()
) {
  console.warn(
    "[RATE LIMIT] No trusted client IP header is configured; IP-scoped limits use conservative process-local fallback buckets.",
  );
}

export async function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  return rateLimiter.consume(key, limit, windowMs);
}

/** Apply a source limit and, when supplied, an independent account/identity limit. */
export async function rateLimitRequest(
  request: Request,
  config: {
    namespace: string;
    limit: number;
    windowMs: number;
    fallbackLimit?: number;
    fallbackWindowMs?: number;
    identity?: string;
    identityLimit?: number;
    identityWindowMs?: number;
  },
  limiter: RateLimiter = rateLimiter,
): Promise<RateLimitResult> {
  const clientKey = clientKeyFrom(request);
  const sourceLimit = clientKey ? config.limit : (config.fallbackLimit ?? Math.max(100, config.limit));
  const sourceWindow = clientKey ? config.windowMs : (config.fallbackWindowMs ?? config.windowMs);
  const sourceKey = clientKey
    ? config.namespace + ":" + clientKey
    : config.namespace + ":source-unavailable";
  const sourceResult = await limiter.consume(sourceKey, sourceLimit, sourceWindow);
  if (!sourceResult.ok) return sourceResult;

  if (config.identity) {
    return limiter.consume(
      rateLimitIdentityKey(config.namespace, config.identity),
      config.identityLimit ?? config.limit,
      config.identityWindowMs ?? config.windowMs,
    );
  }
  return { ok: true };
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  return result.ok ? {} : { "Retry-After": String(result.retryAfterSeconds) };
}

/** Standard HTTP response for a blocked request; callers may return it directly from route handlers. */
export function rateLimitResponse(result: RateLimitResult, message: string): Response | null {
  if (result.ok) return null;
  return Response.json(
    { ok: false, error: message },
    { status: 429, headers: rateLimitHeaders(result) },
  );
}
