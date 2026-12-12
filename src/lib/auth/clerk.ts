"use server";

import { auth } from "@clerk/nextjs/server";
import { and, eq, isNull } from "drizzle-orm";
import { db, users, profiles, userSessions, type User, type Profile } from "@/lib/db";
import { isUniqueConstraintViolation } from "./db-errors";
import { createUserWithProfile, ensureUserProfile } from "./provisioning";
import { deriveUsername, validateEmail } from "./validation";
import { revokeAllLegacySessions } from "./sessions";
/**
 * Reads the Clerk-authenticated userId, or null when Clerk is not usable.
 *
 * `auth()` throws when clerkMiddleware() has not run (or Clerk keys are
 * missing) rather than resolving to "no session". During the Clerk
 * coexistence period the product must keep working on the legacy session
 * in exactly that state - so a Clerk wiring problem is treated as "no Clerk
 * identity" and legacy authentication proceeds unchanged. This never
 * fabricates a user; it only declines to claim one.
 */
export async function currentClerkUserId(): Promise<string | null> {
  try {
    const { userId } = await auth();
    return userId ?? null;
  } catch {
    // Clerk not configured / clerkMiddleware not mounted - legacy auth continues.
    return null;
  }
}


/**
 * Resolves the current Clerk-authenticated identity to a local WITHIN user.
 *
 * Clerk establishes who is authenticated; WITHIN determines what that person
 * may do. This function maps a Clerk userId -> local WITHIN user via the
 * clerkId column, preserving existing internal UUIDs.
 *
 * Returns null when:
 *   - Not authenticated via Clerk
 *   - No local mapping exists (clerkId is null) - account linking required
 *   - The mapped local account is suspended or deleted
 */
export async function resolveClerkUser(clerkUserId?: string | null): Promise<{
  user: User;
  profile: Profile | null;
} | null> {
  const resolvedClerkUserId = clerkUserId === undefined ? await currentClerkUserId() : clerkUserId;
  if (!resolvedClerkUserId) return null;

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.clerkId, resolvedClerkUserId))
    .limit(1);
  if (existing.length === 0) return null;

  const user = existing[0];
  // A suspended or deleted account must not gain access via Clerk.
  if (user.status !== "active") {
    await revokeAllLegacySessions(user.id);
    return null;
  }

  const profile = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, user.id))
    .limit(1);

  return { user, profile: profile[0] ?? null };
}

/**
 * Finds a local user by email. Used for account-linking conflict detection:
 * when a Clerk user's email matches an existing WITHIN account, we never
 * silently merge — we require explicit verification via the linking flow.
 */
export async function findLocalUserByEmail(email: string): Promise<User | null> {
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return rows[0] ?? null;
}

/**
 * Links a Clerk identity to an existing local user after verification.
 *
 * Used by the account-linking flow when a Clerk-authenticated user's email
 * matches an existing WITHIN account. The caller must have already verified
 * the user's ownership of the existing account (e.g., by validating the
 * legacy password) before calling this.
 *
 * Fails safely if:
 *   - The Clerk identity is already mapped to a different local account
 *   - The local user doesn't exist
 *   - The local account is suspended or deleted
 */
export async function linkClerkToLocalUser(
  clerkUserId: string,
  localUserId: string,
): Promise<void> {
  // Friendly precheck; the unique index and conditional update below are the
  // concurrency-safe authorities.
  const existingMapping = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkId, clerkUserId))
    .limit(1);
  if (existingMapping.length > 0) {
    throw new Error("This Clerk identity is already linked to another account.");
  }

  const userRows = await db.select().from(users).where(eq(users.id, localUserId)).limit(1);
  if (userRows.length === 0) {
    throw new Error("Local user not found.");
  }
  if (userRows[0].status !== "active") {
    throw new Error("Account is not active.");
  }

  try {
    const linked = await db
      .update(users)
      .set({ clerkId: clerkUserId, updatedAt: new Date() })
      .where(and(eq(users.id, localUserId), eq(users.status, "active"), isNull(users.clerkId)))
      .returning({ id: users.id });
    if (linked.length > 0) return;
  } catch (error) {
    if (isUniqueConstraintViolation(error, "users_clerk_id_unique")) {
      throw new Error("This Clerk identity is already linked to another account.");
    }
    throw error;
  }

  const current = await db.select().from(users).where(eq(users.id, localUserId)).limit(1);
  if (current.length === 0) throw new Error("Local user not found.");
  if (current[0].status !== "active") throw new Error("Account is not active.");
  throw new Error("This local account is already linked to a Clerk identity.");
}

/**
 * Creates a new local user and profile from a Clerk identity.
 *
 * Used when a Clerk user signs up and no local WITHIN account exists.
 * Fails safely if the email already belongs to another local account —
 * never silently merges.
 */
export async function createLocalUserFromClerk({
  clerkUserId,
  email,
  name,
}: {
  clerkUserId: string;
  email: string;
  name: string;
}): Promise<User> {
  const normalizedEmail = email.trim().toLowerCase();
  if (validateEmail(normalizedEmail)) throw new Error("A valid email address is required.");

  const mapped = await db.select().from(users).where(eq(users.clerkId, clerkUserId)).limit(1);
  if (mapped[0]) {
    await ensureUserProfile({
      userId: mapped[0].id,
      usernameBase: deriveUsername(mapped[0].name, mapped[0].email),
      displayName: mapped[0].name,
    });
    return mapped[0];
  }

  // Detect email conflict — never silently merge accounts.
  const existing = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
  if (existing.length > 0) {
    throw new Error(
      "An account with this email already exists. Please sign in to your existing account and link your Clerk identity instead.",
    );
  }

  try {
    return await createUserWithProfile({
      user: {
        clerkId: clerkUserId,
        email: normalizedEmail,
        name,
        passwordHash: null,
        passwordSalt: null,
        role: "user",
        status: "active",
      },
      usernameBase: deriveUsername(name, normalizedEmail),
      displayName: name,
    });
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      const raced = await db.select().from(users).where(eq(users.clerkId, clerkUserId)).limit(1);
      if (raced[0]) {
        await ensureUserProfile({
          userId: raced[0].id,
          usernameBase: deriveUsername(raced[0].name, raced[0].email),
          displayName: raced[0].name,
        });
        return raced[0];
      }
    }
    if (isUniqueConstraintViolation(error, "users_email_unique")) {
      throw new Error(
        "An account with this email already exists. Please sign in to your existing account and link your Clerk identity instead.",
      );
    }
    throw error;
  }
}

/**
 * Synchronizes a local user record from a Clerk user object (webhook handler).
 *
 * Idempotent — safe to call repeatedly for the same Clerk user (handles
 * duplicate webhook deliveries).
 *
 * Throws on email conflict rather than silently merging.
 */
export async function syncLocalUserFromClerk({
  clerkUserId,
  email,
  firstName,
  lastName,
}: {
  clerkUserId: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
}): Promise<{ user: User; created: boolean }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (validateEmail(normalizedEmail)) throw new Error("A valid email address is required.");
  const name = [firstName, lastName].filter(Boolean).join(" ") || normalizedEmail.split("@")[0];

  const syncExisting = async (clerkId: string): Promise<User | null> => {
    let updated: User | undefined;
    try {
      const rows = await db
        .update(users)
        .set({ email: normalizedEmail, name, updatedAt: new Date() })
        .where(eq(users.clerkId, clerkId))
        .returning();
      updated = rows[0];
    } catch (error) {
      if (isUniqueConstraintViolation(error, "users_email_unique")) {
        throw new Error("Email conflict: a local account already exists for this email.");
      }
      throw error;
    }
    if (!updated) return null;
    await ensureUserProfile({
      userId: updated.id,
      usernameBase: deriveUsername(name, normalizedEmail),
      displayName: name,
    });
    return updated;
  };

  const existing = await db
    .select()
    .from(users)
    .where(eq(users.clerkId, clerkUserId))
    .limit(1);
  if (existing.length > 0) {
    const updated = await syncExisting(clerkUserId);
    if (updated) return { user: updated, created: false };
  }

  // Check for email conflict before creating — never silently merge.
  const emailConflict = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
  if (emailConflict.length > 0) {
    throw new Error(
      "Email conflict: a local account already exists for this email. Account linking is required.",
    );
  }

  try {
    const user = await createUserWithProfile({
      user: {
        clerkId: clerkUserId,
        email: normalizedEmail,
        name,
        passwordHash: null,
        passwordSalt: null,
        role: "user",
        status: "active",
      },
      usernameBase: deriveUsername(name, normalizedEmail),
      displayName: name,
    });
    return { user, created: true };
  } catch (error) {
    if (isUniqueConstraintViolation(error)) {
      const raced = await syncExisting(clerkUserId);
      if (raced) return { user: raced, created: false };
    }
    if (isUniqueConstraintViolation(error, "users_email_unique")) {
      throw new Error("Email conflict: a local account already exists for this email.");
    }
    throw error;
  }
}

/**
 * Marks a local user as deleted when their Clerk account is deleted.
 * Preserves data (cascading relationships remain) but revokes access.
 */
export async function deactivateLocalUserByClerkId(clerkUserId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const deleted = await tx
      .update(users)
      .set({ status: "deleted", clerkId: null, updatedAt: new Date() })
      .where(eq(users.clerkId, clerkUserId))
      .returning({ id: users.id });
    for (const user of deleted) {
      await tx
        .update(userSessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(userSessions.userId, user.id), isNull(userSessions.revokedAt)));
    }
  });
}
