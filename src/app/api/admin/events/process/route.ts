/**
 * POST /api/admin/events/process
 *
 * Processes pending outbox events by dispatching them to registered
 * handlers. Intended to be invoked on demand (e.g. by a cron job or admin
 * action) to drive the event loop: recorded events are picked up, delivered
 * to their handlers, and marked completed or failed accordingly.
 *
 * Rate limited to prevent abuse. Only an authenticated admin may trigger it.
 */

export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { processBatch } from "@/lib/events/outbox";
import { cookies } from "next/headers";
import {
  ADMIN_SESSION_COOKIE,
  validateAdminAuthConfig,
  verifyAdminSession,
} from "@/lib/admin/auth";
import { rateLimitHeaders, rateLimitRequest } from "@/lib/auth/rate-limit";

export async function POST(request: Request) {
  // Use the same dedicated admin session as the other admin event endpoint.
  const cookieStore = await cookies();
  const session = await verifyAdminSession(
    cookieStore.get(ADMIN_SESSION_COOKIE)?.value ?? "",
  );
  if (!session) {
    return NextResponse.json({ ok: false, error: "Admin authentication required." }, { status: 401 });
  }

  const rateResult = await rateLimitRequest(request, {
    namespace: "admin-events-process", limit: 30, windowMs: 60 * 60_000,
    fallbackLimit: 120, fallbackWindowMs: 60 * 60_000,
  });
  if (!rateResult.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please try again later." },
      { status: 429, headers: rateLimitHeaders(rateResult) },
    );
  }
  try {
    validateAdminAuthConfig();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Admin authentication is not configured." },
      { status: 503 },
    );
  }

  try {
    const result = await processBatch();
    return NextResponse.json({
      ok: true,
      processed: result.processed,
      completed: result.completed,
      failed: result.failed,
      errors: result.errors,
    });
  } catch (error) {
    console.error("[EVENTS PROCESS] Unexpected error:", error);
    return NextResponse.json(
      { ok: false, error: "An error occurred while processing events." },
      { status: 500 }
    );
  }
}
