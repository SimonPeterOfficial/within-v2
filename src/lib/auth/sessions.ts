import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, userSessions } from "@/lib/db";
import { createSessionToken, verifySessionToken, SESSION_BROWSER_MAX_AGE_MS, SESSION_MAX_AGE_MS } from "./session-token";

/** Create the database record before a caller writes the signed token cookie. */
export async function issueLegacySession(input: {
  userId: string;
  role: string;
  remember: boolean;
  now?: Date;
}): Promise<{ token: string; sessionId: string; expiresAt: Date }> {
  const now = input.now ?? new Date();
  const sessionId = randomUUID();
  const expiresAt = new Date(now.getTime() + (input.remember ? SESSION_MAX_AGE_MS : SESSION_BROWSER_MAX_AGE_MS));
  const token = await createSessionToken(input.userId, input.role, now.getTime(), {
    remember: input.remember,
    sessionId,
  });
  await persistLegacySession({
    id: sessionId,
    userId: input.userId,
    createdAt: now,
    expiresAt,
    remember: input.remember,
  });
  return { token, sessionId, expiresAt };
}

/** Store only opaque session identifiers and lifecycle metadata, never tokens. */
export async function persistLegacySession(input: {
  id: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
  remember: boolean;
}): Promise<void> {
  await db.insert(userSessions).values(input);
}

export async function isLegacySessionActive(input: {
  id: string;
  userId: string;
  now?: Date;
}): Promise<boolean> {
  const now = input.now ?? new Date();
  const rows = await db
    .select({ id: userSessions.id })
    .from(userSessions)
    .where(and(
      eq(userSessions.id, input.id),
      eq(userSessions.userId, input.userId),
      isNull(userSessions.revokedAt),
      gt(userSessions.expiresAt, now),
    ))
    .limit(1);
  return rows.length === 1;
}

/** Revoke one session without affecting any other session belonging to the user. */
export async function revokeLegacySession(input: {
  id: string;
  userId: string;
  now?: Date;
}): Promise<void> {
  await db
    .update(userSessions)
    .set({ revokedAt: input.now ?? new Date() })
    .where(and(
      eq(userSessions.id, input.id),
      eq(userSessions.userId, input.userId),
      isNull(userSessions.revokedAt),
    ));
}

/** Revoke the session represented by a signed token; invalid tokens do nothing. */
export async function revokePresentedLegacySession(token: string): Promise<void> {
  const payload = await verifySessionToken(token);
  if (!payload) return;
  await revokeLegacySession({ id: payload.sid, userId: payload.sub });
}

/** Revoke all legacy sessions after a password or account-security change. */
export async function revokeAllLegacySessions(userId: string, now = new Date()): Promise<void> {
  await db
    .update(userSessions)
    .set({ revokedAt: now })
    .where(and(eq(userSessions.userId, userId), isNull(userSessions.revokedAt)));
}
