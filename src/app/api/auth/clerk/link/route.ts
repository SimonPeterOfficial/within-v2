/**
 * POST /api/auth/clerk/link
 *
 * Links a Clerk identity to an existing local WITHIN account after verifying
 * ownership of the existing account via legacy credentials.
 *
 * Security:
 *   - Clerk identity verified server-side via auth() from @clerk/nextjs
 *   - Local account ownership verified via legacy scrypt password check
 *   - Never trusts client-supplied userId or Clerk metadata
 *   - Never silently merges accounts based on email match alone
 *   - Fails safely if the Clerk identity is already mapped elsewhere
 *
 * Request body: { email: string, password: string }
 */

import { NextResponse } from "next/server";
import { currentClerkUserId } from "@/lib/auth/clerk";
import { eq } from "drizzle-orm";
import { db, users } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { linkClerkToLocalUser } from "@/lib/auth/clerk";
import { rateLimitRequest, rateLimitResponse } from "@/lib/auth/rate-limit";
import { readBoundedJson } from "@/lib/auth/request-body";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  // ── 1. Verify Clerk authentication ─────────────────────────────────
  const clerkUserId = await currentClerkUserId();
  if (!clerkUserId) {
    return NextResponse.json(
      { ok: false, error: "Clerk authentication required." },
      { status: 401 },
    );
  }

  // ── 2. Rate limit ──────────────────────────────────────────────────
  const limited = await rateLimitRequest(request, {
    namespace: "clerk-link",
    limit: 10,
    windowMs: 60_000,
    fallbackLimit: 60,
    fallbackWindowMs: 15 * 60_000,
    identity: clerkUserId,
    identityLimit: 10,
    identityWindowMs: 15 * 60_000,
  });
  const limitedResponse = rateLimitResponse(limited, "Too many attempts. Please try again later.");
  if (limitedResponse) return limitedResponse;

  // ── 3. Parse input ─────────────────────────────────────────────────
  const parsed = await readBoundedJson(request, 8 * 1024);
  if (!parsed.ok) {
    if (parsed.reason === "too_large") {
      return NextResponse.json({ ok: false, error: "Request body is too large." }, { status: 413 });
    }
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  if (typeof parsed.value !== "object" || parsed.value === null || Array.isArray(parsed.value)) {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  const body = parsed.value as { email?: unknown; password?: unknown };

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) {
    return NextResponse.json(
      { ok: false, error: "Email and password are required." },
      { status: 400 },
    );
  }

  // ── 4. Find local user by email ────────────────────────────────────
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const user = rows[0];
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Invalid account credentials." },
      { status: 401 },
    );
  }

  // ── 5. Verify legacy password ──────────────────────────────────────
  // Clerk users have no legacy passwordHash — they can't use this flow.
  if (!user.passwordHash || !user.passwordSalt) {
    return NextResponse.json(
      { ok: false, error: "Invalid account credentials." },
      { status: 401 },
    );
  }

  const valid = await verifyPassword(password, user.passwordSalt, user.passwordHash);
  if (!valid) {
    return NextResponse.json(
      { ok: false, error: "Invalid account credentials." },
      { status: 401 },
    );
  }

  // ── 6. Ensure account is active ────────────────────────────────────
  if (user.status !== "active") {
    return NextResponse.json(
      { ok: false, error: "Invalid account credentials." },
      { status: 401 },
    );
  }

  // ── 7. Link Clerk identity to local user ───────────────────────────
  try {
    await linkClerkToLocalUser(clerkUserId, user.id);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error: message }, { status: 409 });
  }

  return NextResponse.json({
    ok: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
}
