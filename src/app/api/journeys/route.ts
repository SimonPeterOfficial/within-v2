/**
 * GET  /api/journeys — public list of published, public Journeys
 * POST /api/journeys — create a draft Journey (auth required)
 */

import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/server";
import { createJourney, listPublicJourneys } from "@/lib/journeys";
import { rateLimit, rateLimitResponse } from "@/lib/auth/rate-limit";

export async function GET(request: Request) {
  const limit = Number(new URL(request.url).searchParams.get("limit")) || 24;
  const journeys = await listPublicJourneys(limit);
  return NextResponse.json({ ok: true, journeys });
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ ok: false, error: "Sign in required." }, { status: 401 });

  const limited = await rateLimit(`journeys:create:${user.id}`, 20, 60_000);
  const limitedResponse = rateLimitResponse(limited, "Slow down — try again shortly.");
  if (limitedResponse) return limitedResponse;

  let body: { title?: string; description?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const result = await createJourney(user.id, body);
  if (!result.ok) return NextResponse.json(result, { status: 422 });
  return NextResponse.json(result, { status: 201 });
}
