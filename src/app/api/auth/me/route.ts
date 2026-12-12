/**
 * GET /api/auth/me
 *
 * Resolves the current session to a user � called on every client mount so
 * the UI restores real identity (not localStorage) after a refresh.
 *
 * Supports both authentication methods during the Clerk coexistence period:
 *   1. Clerk authentication (auth() from @clerk/nextjs) -> resolves via the
 *      shared Clerk identity mapping to the local WITHIN user.
 *   2. Legacy custom session (within-session cookie) -> existing behavior.
 *
 * Clerk establishes who is authenticated; WITHIN determines the local user
 * and role. Never trusts client-supplied identity.
 */

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSessionUser } from "@/lib/auth/server";
import { currentClerkUserId } from "@/lib/auth/clerk";
import { SESSION_COOKIE } from "@/lib/auth/session-token";
import type { AuthSession } from "@/lib/auth/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    // Preserve the explicit linking prompt for an otherwise valid, unmapped
    // Clerk identity. getSessionUser remains the sole authorization decision;
    // this identifier is only returned as UI context after access was denied.
    const clerkUserId = await currentClerkUserId();
    const legacyCookie = (await cookies()).get(SESSION_COOKIE)?.value;
    if (clerkUserId && !legacyCookie) {
      return NextResponse.json(
        { ok: false, error: "account_linking_required", clerkUserId },
        { status: 401 },
      );
    }
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const session: AuthSession = {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: new Date(user.createdAt).getTime(),
    },
    token: user.clerkId ? "clerk" : "session",
    createdAt: Date.now(),
  };
  return NextResponse.json({ ok: true, session });
}
