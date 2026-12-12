/**
 * POST /api/admin/change-password
 *
 * Authenticated admins can rotate the admin password. Verifies the current
 * password (DB override or env fallback), then writes a fresh scrypt hash
 * to the credentials table. Rate limited.
 */

export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyAdminSession, ADMIN_SESSION_COOKIE, verifyAdminCredentials } from "@/lib/admin/auth";
import { setDbAdminPassword } from "@/lib/admin/credentials";
import { rateLimitHeaders, rateLimitRequest } from "@/lib/auth/rate-limit";
import { readBoundedJson } from "@/lib/auth/request-body";

export async function POST(request: Request) {
  const store = await cookies();
  const session = await verifyAdminSession(store.get(ADMIN_SESSION_COOKIE)?.value ?? "");
  if (!session?.authenticated) {
    return NextResponse.json({ ok: false, error: "Not authenticated." }, { status: 401 });
  }

  const limited = await rateLimitRequest(request, {
    namespace: "admin-change-password", limit: 5, windowMs: 15 * 60_000,
    fallbackLimit: 30, fallbackWindowMs: 15 * 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json({ ok: false, error: "Too many attempts." }, { status: 429, headers: rateLimitHeaders(limited) });
  }

  const parsed = await readBoundedJson(request, 8 * 1024);
  if (!parsed.ok) {
    return NextResponse.json(
      { ok: false, error: parsed.reason === "too_large" ? "Request body is too large." : "Invalid JSON." },
      { status: parsed.reason === "too_large" ? 413 : 400 },
    );
  }
  if (typeof parsed.value !== "object" || parsed.value === null || Array.isArray(parsed.value)) {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }
  const body = parsed.value as { currentPassword?: string; newPassword?: string };

  if (typeof body.currentPassword !== "string" || !body.currentPassword || typeof body.newPassword !== "string" || body.newPassword.length < 8) {
    return NextResponse.json(
      { ok: false, error: "Current password and a new password (8+ characters) are required." },
      { status: 400 }
    );
  }

  if (!(await verifyAdminCredentials(body.currentPassword))) {
    return NextResponse.json({ ok: false, error: "Current password is incorrect." }, { status: 401 });
  }

  await setDbAdminPassword(body.newPassword);
  return NextResponse.json({ ok: true });
}
