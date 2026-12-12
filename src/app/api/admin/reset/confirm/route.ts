/**
 * POST /api/admin/reset/confirm
 *
 * Confirm a password reset using a one-time token. Changes the admin
 * password to the new value provided.
 *
 * SECURITY:
 *   - Token must exist and not be expired
 *   - Token is deleted after use (single-use)
 *   - New password must meet minimum requirements
 *   - Rate limited
 */

export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { adminResetTokens } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { rateLimitHeaders, rateLimitRequest } from "@/lib/auth/rate-limit";
import { readBoundedJson } from "@/lib/auth/request-body";

export async function POST(request: Request) {
  // Rate limit: 5 attempts per hour per IP
  const rateResult = await rateLimitRequest(request, {
    namespace: "admin-reset-confirm", limit: 5, windowMs: 60 * 60_000,
    fallbackLimit: 50, fallbackWindowMs: 60 * 60_000,
  });
  if (!rateResult.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please try again later." },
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
    const { token, newPassword } = parsed.value as { token?: string; newPassword?: string };

    if (typeof token !== "string" || !token || typeof newPassword !== "string" || !newPassword) {
      return NextResponse.json(
        { ok: false, error: "Token and new password are required." },
        { status: 400 }
      );
    }

    // Validate password strength
    if (newPassword.length < 8) {
      return NextResponse.json(
        { ok: false, error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }

    // Find and validate token
    const resetToken = await db.query.adminResetTokens.findFirst({
      where: eq(adminResetTokens.token, token),
    });

    if (!resetToken) {
      return NextResponse.json(
        { ok: false, error: "Invalid or expired token." },
        { status: 400 }
      );
    }

    // Check expiry
    if (new Date() > resetToken.expiresAt) {
      // Clean up expired token
      await db.delete(adminResetTokens).where(eq(adminResetTokens.token, token));
      return NextResponse.json(
        { ok: false, error: "Token has expired. Please request a new one." },
        { status: 400 }
      );
    }

    // Delete the token (single-use)
    await db.delete(adminResetTokens).where(eq(adminResetTokens.token, token));

    // Persist a real new admin password override — replaces the env
    // fallback going forward. Token was single-use and deleted above.
    try {
      const { setDbAdminPassword } = await import("@/lib/admin/credentials");
      await setDbAdminPassword(newPassword);
    } catch {
      return NextResponse.json(
        { ok: false, error: "Could not update the admin password. Please try again." },
        { status: 500 }
      );
    }

    console.log("[ADMIN RESET] Password reset completed successfully");

    return NextResponse.json({
      ok: true,
      message: "Password has been reset. Please log in with your new password.",
    });
  } catch (error) {
    console.error("[ADMIN RESET] Error confirming reset:", error);
    return NextResponse.json(
      { ok: false, error: "An error occurred. Please try again." },
      { status: 500 }
    );
  }
}
