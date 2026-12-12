/**
 * Server-side sessions — the real authentication boundary.
 *
 * Everything authenticated flows through here:
 *   - `getSessionUser()` verifies the HMAC cookie, checks its server-side
 *     session record, then loads the user fresh and rejects inactive accounts.
 *   - API routes call `requireUser()`; server components call
 *     `getSessionUser()`. Both return null when unauthenticated.
 *
 * Security properties:
 *   - httpOnly + secure (production) + SameSite=Lax cookie
 *   - HMAC-SHA256 signed, expiring after 12 hours (ordinary) or 30 days (remembered)
 *   - Suspended accounts are rejected even with a valid token
 *   - No secrets in client JavaScript
 */

import "server-only";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, auditLogs, notifications, users, type AuditTargetType, type NewAuditLog, type NewNotification, type User } from "@/lib/db";
import {
  SESSION_COOKIE,
  verifySessionToken,
} from "./session-token";
import { sessionCookieOptions } from "./session-cookie";
import { resolveClerkUser } from "./clerk";
import { isLegacySessionActive, issueLegacySession, revokeAllLegacySessions as revokeAllSessions, revokePresentedLegacySession } from "./sessions";

type ClerkResolvedUser = { user: User } | null;

type SessionUserDeps = {
  /** Test seam / explicit resolver override. Defaults to legacy cookie lookup. */
  getLegacy?: () => Promise<User | null>;
  /** Test seam / explicit resolver override. Defaults to Clerk mapping resolver. */
  resolveClerk?: () => Promise<ClerkResolvedUser>;
  /** Credential-presence overrides distinguish absent from invalid credentials. */
  hasLegacyCredential?: () => Promise<boolean>;
  hasClerkCredential?: () => Promise<boolean>;
};

/** Reads the authenticated user from the legacy session cookie, or null. */
export async function resolveLegacySessionToken(token: string): Promise<User | null> {
  const payload = await verifySessionToken(token);
  if (!payload) return null;

  const active = await isLegacySessionActive({ id: payload.sid, userId: payload.sub });
  if (!active) return null;

  const user = await db.select().from(users).where(eq(users.id, payload.sub)).limit(1);
  const found = user[0];
  if (!found) return null;
  // A suspended or deleted account must not keep using an old session.
  if (found.status !== "active") {
    await revokeAllSessions(found.id);
    return null;
  }

  return found;
}

async function getLegacySessionUser(): Promise<User | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  return token ? resolveLegacySessionToken(token) : null;
}

/**
 * Resolves the current request's local WITHIN user.
 *
 * Supports both auth paths during coexistence:
 *   1. Legacy signed `within-session` cookie -> local active user.
 *   2. Clerk-authenticated identity -> mapped local active user (by clerkId).
 *
 * Returns null when unauthenticated, unmapped, suspended, deleted, or missing.
 * Never silently links/merges accounts; Clerk mapping is explicit only.
 */
export async function getSessionUser(deps: SessionUserDeps = {}): Promise<User | null> {
  let store: Awaited<ReturnType<typeof cookies>> | null = null;
  try {
    store = await cookies();
  } catch {
    // Explicit dependency overrides allow the resolver to be tested outside
    // a Next request scope; production requests always have a cookie store.
  }

  // Presence is evaluated independently from successful verification. An
  // invalid presented credential must never silently fall back to another
  // identity on the same request.
  const legacyCookiePresent = Boolean(store?.get(SESSION_COOKIE)?.value);
  const clerkCookiePresent = Boolean(store?.get("__session")?.value);
  const legacy = deps.getLegacy
    ? await deps.getLegacy()
    : legacyCookiePresent
      ? await getLegacySessionUser()
      : null;
  const clerkResolved = deps.resolveClerk
    ? await deps.resolveClerk()
    : clerkCookiePresent
      ? await resolveClerkUser()
      : null;
  const legacyPresent = deps.hasLegacyCredential
    ? await deps.hasLegacyCredential()
    : deps.getLegacy
      ? legacy !== null
      : legacyCookiePresent;
  const clerkPresent = deps.hasClerkCredential
    ? await deps.hasClerkCredential()
    : deps.resolveClerk
      ? clerkResolved !== null
      : clerkCookiePresent;

  if (!legacyPresent && !clerkPresent) return null;
  if (legacyPresent && !legacy) return null;
  if (clerkPresent && !clerkResolved) return null;
  if (legacyPresent && clerkPresent) {
    return legacy!.id === clerkResolved!.user.id ? legacy : null;
  }
  return legacyPresent ? legacy : clerkResolved!.user;
}

/** For API routes: the authenticated user, or null (caller returns 401). */
export async function requireUser(deps: SessionUserDeps = {}): Promise<User | null> {
  return getSessionUser(deps);
}

/** Creates the session cookie for a user — called right after sign in/up. */
export async function createUserSession(
  user: User,
  options: { remember?: boolean } = {},
): Promise<void> {
  const store = await cookies();
  const remember = options.remember !== false;
  const { token } = await issueLegacySession({
    userId: user.id,
    role: user.role,
    remember,
  });
  store.set(SESSION_COOKIE, token, sessionCookieOptions({
    remember,
    secure: process.env.NODE_ENV === "production",
  }));
}

/** Revoke one presented legacy session, then clear its browser cookie. */
export async function destroyUserSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  try {
    if (token) await revokePresentedLegacySession(token);
  } finally {
    store.delete(SESSION_COOKIE);
  }
}

/** Revoke every legacy session after a password or account-security change. */
export async function revokeAllLegacySessions(userId: string): Promise<void> {
  await revokeAllSessions(userId);
}

/** Touches last_active_at — cheap, done on authenticated mutations. */
export async function touchUserActivity(userId: string): Promise<void> {
  await db
    .update(users)
    .set({ lastActiveAt: new Date() })
    .where(eq(users.id, userId))
    .catch(() => undefined); // activity tracking never blocks the request
}

/* ── Audit log — every privileged action leaves a trace ─────────────── */

export async function writeAuditLog(input: Omit<NewAuditLog, "createdAt">): Promise<void> {
  await db.insert(auditLogs).values(input).catch(() => undefined);
}

export const auditAction = {
  userSuspended: "USER_SUSPENDED",
  userRestored: "USER_RESTORED",
  roleChanged: "ROLE_CHANGED",
  contentApproved: "CONTENT_APPROVED",
  contentRejected: "CONTENT_REJECTED",
  contentHidden: "CONTENT_HIDDEN",
  reportResolved: "REPORT_RESOLVED",
  settingsChanged: "SETTINGS_CHANGED",
} as const;

export type AuditAction = (typeof auditAction)[keyof typeof auditAction];

/** Typed wrapper so callers never pass a malformed action string. */
export async function logAdminAction(input: {
  actorId: string;
  action: AuditAction;
  targetType?: AuditTargetType;
  targetId?: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  await writeAuditLog({
    actorId: input.actorId,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    details: input.details ?? {},
  });
}

/* ── Notifications — real rows, fired by real events ────────────────── */

export async function createNotification(input: Omit<NewNotification, "read" | "createdAt">): Promise<void> {
  await db.insert(notifications).values({ ...input, read: false }).catch(() => undefined);
}
