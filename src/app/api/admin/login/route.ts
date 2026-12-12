/**
 * POST /api/admin/login
 *
 * Server-side admin authentication. Verifies the password against
 * the ADMIN_PASSWORD environment variable and creates a signed session cookie.
 *
 * SECURITY:
 *   - Password is compared server-side, never exposed to client
 *   - Session cookie is httpOnly + secure + signed
 *   - No admin credentials in client JavaScript
 *   - Timing-safe comparison prevents timing attacks
 */

import { NextResponse } from "next/server";
import {
  verifyAdminCredentials,
  createAdminSession,
  validateAdminAuthConfig,
} from "@/lib/admin/auth";
import { rateLimitHeaders, rateLimitRequest } from "@/lib/auth/rate-limit";
import { readBoundedJson } from "@/lib/auth/request-body";

export async function POST(request: Request) {
  // Fail closed if admin auth is not configured.
  validateAdminAuthConfig();

  // Rate limit: 5 attempts per 15 minutes per IP
  const rateResult = await rateLimitRequest(request, {
    namespace: "admin-login", limit: 5, windowMs: 15 * 60_000,
    fallbackLimit: 30, fallbackWindowMs: 15 * 60_000,
  });
  if (!rateResult.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please try again later." },
      { status: 429, headers: rateLimitHeaders(rateResult) }
    );
  }

  try {
    const parsed = await readBoundedJson(request, 8 * 1024);
    if (!parsed.ok) {
      return NextResponse.json(
        { ok: false, error: parsed.reason === "too_large" ? "Request body is too large." : "Invalid request." },
        { status: parsed.reason === "too_large" ? 413 : 400 },
      );
    }
    if (typeof parsed.value !== "object" || parsed.value === null || Array.isArray(parsed.value)) {
      return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
    }
    const { password } = parsed.value as { password?: string };

    if (!password || typeof password !== "string") {
      return NextResponse.json(
        { ok: false, error: "Password is required." },
        { status: 400 }
      );
    }

    // Verify against the environment variable — server-side only
    if (!(await verifyAdminCredentials(password))) {
      // Same error for wrong password and missing account — never leak which
      return NextResponse.json(
        { ok: false, error: "Invalid credentials." },
        { status: 401 }
      );
    }

    // Create signed session cookie
    await createAdminSession();

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Authentication failed." },
      { status: 500 }
    );
  }
}
