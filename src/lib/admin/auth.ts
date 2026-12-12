/**
 * Admin auth — server-side credential verification.
 *
 * SECURITY ARCHITECTURE:
 *   1. Admin password is read from process.env.ADMIN_PASSWORD (server-only)
 *   2. Passwords are verified with timing-safe comparison
 *   3. Sessions are signed with a server-side secret (not just base64)
 *   4. Middleware reads the session cookie and verifies the signature
 *   5. No admin credentials are ever exposed to client-side JavaScript
 *
 * PRODUCTION NOTE:
 *   This is a development-grade implementation. For production, replace with:
 *   - Clerk, NextAuth, or a custom JWT system
 *   - Server-side session store (Redis, database)
 *   - Signed/encrypted JWTs instead of HMAC-signed tokens
 */

import { cookies } from "next/headers";
import { createSignedToken, verifySignedToken } from "@/lib/auth/session-token";
import { verifyPassword } from "@/lib/auth/password";

/* ── Configuration ───────────────────────────────────────────────────── */

const COOKIE_NAME = "within-admin-session";
const COOKIE_MAX_AGE = 60 * 60 * 24; // 24 hours
const TOKEN_PREFIX = "admin_";

/**
 * The admin password — read from environment variables only.
 * NEVER hardcode, NEVER expose to client, NEVER log.
 * No development fallback is provided. An administrator password must be
 * configured explicitly via ADMIN_PASSWORD or the admin_credentials table.
 */
function getAdminPassword(): string {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    throw new Error("ADMIN_PASSWORD environment variable is required.");
  }
  return password;
}

/**
 * Startup validation for admin authentication configuration.
 * Throws if the admin password is not configured in production.
 * Call this during application boot to fail closed rather than silently
 * allowing an insecure fallback.
 */
export function validateAdminAuthConfig(): void {
  const password = process.env.ADMIN_PASSWORD;
  if (process.env.NODE_ENV === "production" && !password) {
    throw new Error(
      "ADMIN_PASSWORD is required in production. Admin access is unavailable until configured."
    );
  }
}

/* ── Timing-safe comparison ──────────────────────────────────────────── */

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

/* ── Session management ──────────────────────────────────────────────── */

export type AdminSession = {
  authenticated: boolean;
  loginTime: number;
};

/**
 * Verify admin credentials — server-side only.
 * Prefers the database-backed override (set via change-password or
 * reset-confirm); falls back to ADMIN_PASSWORD so first boot still works.
 */
export async function verifyAdminCredentials(password: string): Promise<boolean> {
  const { getDbAdminCredential } = await import("@/lib/admin/credentials");
  const override = await getDbAdminCredential();
  if (override) {
    return verifyPassword(password, override.salt, override.hash);
  }
  const adminPassword = getAdminPassword();
  return timingSafeEqual(password, adminPassword);
}

/**
 * Create an admin session cookie — called after successful authentication.
 * The cookie contains a signed token that middleware can verify.
 */
export async function createAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  // HMAC-SHA256 signed via the shared session-token module (edge-safe).
  const token = await createSignedToken({
    authenticated: true,
    loginTime: Date.now(),
  });

  cookieStore.set(COOKIE_NAME, `${TOKEN_PREFIX}${token}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
}

/**
 * Verify the admin session from a cookie value.
 * Used by middleware for server-side route protection.
 * Now signed with the shared HMAC-SHA256 token util (was a weak custom hash).
 */
export async function verifyAdminSession(cookieValue: string): Promise<AdminSession | null> {
  if (!cookieValue.startsWith(TOKEN_PREFIX)) return null;

  const token = cookieValue.slice(TOKEN_PREFIX.length);
  const payload = await verifySignedToken<AdminSession>(token);

  if (!payload?.authenticated) return null;
  // Session expires after COOKIE_MAX_AGE
  if (Date.now() - payload.loginTime > COOKIE_MAX_AGE * 1000) return null;
  return payload;
}

/**
 * Clear the admin session cookie — called on logout.
 */
export async function clearAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export { COOKIE_NAME as ADMIN_SESSION_COOKIE };
