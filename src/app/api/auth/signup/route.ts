/**
 * POST /api/auth/signup
 *
 * Creates a real user + profile record and starts an httpOnly session.
 * Server-side only: passwords are scrypt-hashed with a per-user salt, and
 * the session cookie is signed — nothing credential-bearing touches the
 * client beyond the cookie itself.
 */

export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import type { User } from "@/lib/db";
import { createUserSession, touchUserActivity } from "@/lib/auth/server";
import { rateLimit, rateLimitIdentityKey, rateLimitRequest, rateLimitResponse } from "@/lib/auth/rate-limit";
import { readBoundedJson } from "@/lib/auth/request-body";
import { registerLocalUser } from "@/lib/auth/registration";
import {
  validateEmail,
  validateName,
  validatePassword,
} from "@/lib/auth/validation";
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
    namespace: "signup",
    limit: 10,
    windowMs: 60_000,
    fallbackLimit: 120,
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
  const body = parsed.value as { name?: unknown; email?: unknown; password?: unknown };

  const name = typeof body.name === "string" ? body.name : "";
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  const nameError = validateName(name);
  const emailError = validateEmail(email);
  const passwordError = validatePassword(password);
  if (nameError || emailError || passwordError) {
    return NextResponse.json(
      { ok: false, error: nameError ?? emailError ?? passwordError },
      { status: 400 },
    );
  }

  const emailLimit = await rateLimit(rateLimitIdentityKey("signup-email", email), 5, 60 * 60_000);
  const emailLimitedResponse = rateLimitResponse(emailLimit, "Too many attempts. Please try again later.");
  if (emailLimitedResponse) return emailLimitedResponse;

  const registration = await registerLocalUser({ name, email, password });
  if (!registration.ok) {
    return NextResponse.json(
      { ok: false, error: "An account with this email already exists." },
      { status: 409 },
    );
  }
  const createdUser = registration.user;

  // Session creation is outside the transaction. If it fails, the account
  // still exists — the user can sign in normally. We do not delete the
  // account merely because session issuance failed.
  await createUserSession(createdUser);
  await touchUserActivity(createdUser.id);

  return NextResponse.json({
    ok: true,
    session: {
      user: toAuthUser(createdUser),
      token: "session",
      createdAt: Date.now(),
    } satisfies AuthSession,
  });
}
