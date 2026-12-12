/**
 * POST /api/auth/signin
 *
 * Verifies credentials server-side (scrypt, timing-safe), rejects
 * suspended/deleted accounts, and starts an httpOnly session.
 * The same error is returned for unknown email and wrong password — the
 * endpoint never reveals which accounts exist.
 */

export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, users, type User } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { createUserSession, touchUserActivity } from "@/lib/auth/server";
import { rateLimit, rateLimitIdentityKey, rateLimitRequest, rateLimitResponse } from "@/lib/auth/rate-limit";
import { readBoundedJson } from "@/lib/auth/request-body";
import { validateEmail } from "@/lib/auth/validation";
import type { AuthSession } from "@/lib/auth/types";

function toAuthUser(user: User): AuthSession["user"] {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: new Date(user.createdAt).getTime(),
  };
}

export async function POST(request: Request) {
  const limited = await rateLimitRequest(request, {
    namespace: "signin",
    limit: 15,
    windowMs: 60_000,
    fallbackLimit: 300,
    fallbackWindowMs: 60_000,
  });
  const limitedResponse = rateLimitResponse(limited, "Too many attempts. Please try again later.");
  if (limitedResponse) return limitedResponse;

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
  const body = parsed.value as { email?: unknown; password?: unknown; remember?: unknown };

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) {
    return NextResponse.json({ ok: false, error: "Email and password are required." }, { status: 400 });
  }

  if (!validateEmail(email)) {
    const accountLimit = await rateLimit(rateLimitIdentityKey("signin-account", email), 50, 15 * 60_000);
    const accountLimitedResponse = rateLimitResponse(accountLimit, "Too many attempts. Please try again later.");
    if (accountLimitedResponse) return accountLimitedResponse;
  }

  try {
    const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = rows[0];

    const valid =
      user && user.passwordSalt && user.passwordHash
        ? await verifyPassword(password, user.passwordSalt, user.passwordHash)
        : false;
    if (!user || !valid) {
      return NextResponse.json({ ok: false, error: "Incorrect email or password." }, { status: 401 });
    }

    if (user.status !== "active") {
      return NextResponse.json(
        { ok: false, error: "This account is not active. Contact support for help." },
        { status: 403 },
      );
    }

    await createUserSession(user, { remember: body.remember !== false });
    await touchUserActivity(user.id);

    return NextResponse.json({
      ok: true,
      session: {
        user: toAuthUser(user),
        token: "session",
        createdAt: Date.now(),
      } satisfies AuthSession,
    });
  } catch {
    // Session issuance and DB lookups can fail for configuration reasons
    // (for example a missing production signing secret). Never let that become
    // a non-JSON 500 that the client cannot interpret.
    console.error("[AUTH SIGNIN] Unexpected failure while completing sign-in.");
    return NextResponse.json(
      { ok: false, error: "Sign-in is temporarily unavailable. Please try again." },
      { status: 500 },
    );
  }
}
