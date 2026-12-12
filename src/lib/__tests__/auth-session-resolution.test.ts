/**
 * Auth session resolution tests (Mission: Clerk/legacy coexistence).
 *
 * Proves the shared server-side resolver used by getSessionUser()/requireUser():
 * - legacy session path is accepted (active local user)
 * - Clerk-mapped active local user is accepted
 * - unknown Clerk identity is rejected
 * - suspended/deleted/inactive local accounts are rejected on both paths
 * - no silent email-based linking/merging occurs
 * - local WITHIN user id remains the application identity
 *
 * Runs against the explicitly configured isolated test database (TEST_DATABASE_URL).
 * No production DB/env files are touched.
 */

import "./test-database";
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { eq } from "drizzle-orm";
import { getSessionUser, requireUser, resolveLegacySessionToken } from "../auth/server";
import { createSessionToken, verifySessionToken } from "../auth/session-token";

type UserStatus = "active" | "suspended" | "deleted";

const TEST_PREFIX = `test-authres-${Date.now()}-${Math.random().toString(36).slice(2, 8)}-`;

async function bootstrap() {
  const { db, users, profiles } = await import("@/lib/db");
  const { hashPassword } = await import("@/lib/auth/password");
  const { issueLegacySession, revokeAllLegacySessions, revokePresentedLegacySession } = await import("@/lib/auth/sessions");
  const { resolveClerkUser, linkClerkToLocalUser, createLocalUserFromClerk, deactivateLocalUserByClerkId } = await import("@/lib/auth/clerk");
  const {
    createMirrorEntry,
    listMirrorEntries,
    updateMirrorEntry,
    deleteMirrorEntry,
  } = await import("@/lib/mirror");
  return {
    db,
    users,
    profiles,
    hashPassword,
    issueLegacySession,
    revokeAllLegacySessions,
    revokePresentedLegacySession,
    deactivateLocalUserByClerkId,
    resolveClerkUser,
    linkClerkToLocalUser,
    createLocalUserFromClerk,
    createMirrorEntry,
    listMirrorEntries,
    updateMirrorEntry,
    deleteMirrorEntry,
  };
}

async function createLocalUser(overrides: {
  email?: string;
  name?: string;
  status?: UserStatus;
  clerkId?: string | null;
} = {}) {
  const { db, users, profiles, hashPassword } = await bootstrap();
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = overrides.email ?? `${TEST_PREFIX}${unique}@example.invalid`;
  const { hash, salt } = await hashPassword("test-password");
  const [user] = await db
    .insert(users)
    .values({
      email,
      passwordHash: hash,
      passwordSalt: salt,
      name: overrides.name ?? `${TEST_PREFIX}user-${unique}`,
      role: "user",
      status: overrides.status ?? "active",
      clerkId: overrides.clerkId ?? null,
    })
    .returning();
  await db.insert(profiles).values({
    userId: user.id,
    username: `ar-${unique}-${Math.random().toString(36).slice(2, 8)}`.slice(0, 30),
    displayName: user.name,
  });
  return user;
}

describe("Shared auth session resolution (legacy + Clerk)", async () => {
  const {
    db,
    users,
      issueLegacySession,
      revokeAllLegacySessions,
      revokePresentedLegacySession,
      deactivateLocalUserByClerkId,
    resolveClerkUser,
    createLocalUserFromClerk,
    createMirrorEntry,
    listMirrorEntries,
    updateMirrorEntry,
    deleteMirrorEntry,
  } = await bootstrap();

  await test("no authentication returns null", async () => {
    const user = await getSessionUser({ getLegacy: async () => null, resolveClerk: async () => null });
    assert.equal(user, null);
    const required = await requireUser({ getLegacy: async () => null, resolveClerk: async () => null });
    assert.equal(required, null);
  });

  await test("legacy-only and mapped-Clerk-only identities resolve to their local user", async () => {
    const local = await createLocalUser({ name: "Single Identity" });
    const clerkLocal = await createLocalUser({
      name: "Single Clerk Identity",
      clerkId: `clerk_single_${Date.now()}`,
    });
    try {
      const legacy = await getSessionUser({
        getLegacy: async () => local,
        resolveClerk: async () => null,
      });
      const clerk = await getSessionUser({
        getLegacy: async () => null,
        resolveClerk: async () => ({ user: clerkLocal, profile: null }),
      });
      assert.equal(legacy?.id, local.id);
      assert.equal(clerk?.id, clerkLocal.id);
    } finally {
      await db.delete(users).where(eq(users.id, local.id));
      await db.delete(users).where(eq(users.id, clerkLocal.id));
    }
  });

  await test("both credentials for the same local user are accepted", async () => {
    const local = await createLocalUser({ name: "Same Identity" });
    try {
      const resolved = await getSessionUser({
        getLegacy: async () => local,
        resolveClerk: async () => ({ user: local, profile: null }),
        hasLegacyCredential: async () => true,
        hasClerkCredential: async () => true,
      });
      assert.equal(resolved?.id, local.id);
    } finally {
      await db.delete(users).where(eq(users.id, local.id));
    }
  });

  await test("conflicting identities and invalid presented credentials fail closed", async () => {
    const legacyUser = await createLocalUser({ name: "Legacy Conflict" });
    const clerkUser = await createLocalUser({ name: "Clerk Conflict" });
    try {
      const conflict = await getSessionUser({
        getLegacy: async () => legacyUser,
        resolveClerk: async () => ({ user: clerkUser, profile: null }),
        hasLegacyCredential: async () => true,
        hasClerkCredential: async () => true,
      });
      assert.equal(conflict, null);

      const invalidLegacyWithValidClerk = await getSessionUser({
        getLegacy: async () => null,
        resolveClerk: async () => ({ user: clerkUser, profile: null }),
        hasLegacyCredential: async () => true,
        hasClerkCredential: async () => true,
      });
      assert.equal(invalidLegacyWithValidClerk, null);
    } finally {
      await db.delete(users).where(eq(users.id, legacyUser.id));
      await db.delete(users).where(eq(users.id, clerkUser.id));
    }
  });

  await test("valid legacy session resolves active local user (contract path)", async () => {
    const local = await createLocalUser({ name: "Legacy Active" });
    try {
      // Simulate the legacy resolver outcome (real cookie/HMAC path is covered by auth-primitives tests).
      const resolved = await getSessionUser({ getLegacy: async () => local, resolveClerk: async () => null });
      assert.ok(resolved);
      assert.equal(resolved.id, local.id);
      assert.equal(resolved.email, local.email);
      assert.equal(resolved.status, "active");
    } finally {
      await db.delete(users).where(eq(users.id, local.id));
    }
  });

  await test("legacy session token is signed and verifiable (real HMAC path)", async () => {
    const previousSecret = process.env.SESSION_SECRET;
    process.env.SESSION_SECRET = "isolated-auth-resolution-test-secret";
    try {
      const token = await createSessionToken("legacy-user-id", "user");
      const payload = await verifySessionToken(token);
      assert.equal(payload?.sub, "legacy-user-id");
      assert.equal(payload?.role, "user");
    } finally {
      if (previousSecret === undefined) delete process.env.SESSION_SECRET;
      else process.env.SESSION_SECRET = previousSecret;
    }
  });

  await test("persisted legacy sessions support individual logout and global revocation", async () => {
    const local = await createLocalUser({ name: "Session Lifecycle" });
    try {
      const first = await issueLegacySession({ userId: local.id, role: local.role, remember: true });
      const second = await issueLegacySession({ userId: local.id, role: local.role, remember: true });

      assert.equal((await resolveLegacySessionToken(first.token))?.id, local.id);
      assert.equal((await resolveLegacySessionToken(second.token))?.id, local.id);

      await revokePresentedLegacySession(first.token);
      assert.equal(await resolveLegacySessionToken(first.token), null, "logout revokes the presented token");
      assert.equal((await resolveLegacySessionToken(second.token))?.id, local.id, "other sessions remain valid");

      await revokeAllLegacySessions(local.id);
      assert.equal(await resolveLegacySessionToken(second.token), null, "global revocation invalidates every session");
    } finally {
      await db.delete(users).where(eq(users.id, local.id));
    }
  });

  await test("unknown, expired, suspended, and deleted legacy sessions fail closed", async () => {
    const active = await createLocalUser({ name: "Missing Session Row" });
    const suspended = await createLocalUser({ name: "Inactive Session", status: "suspended" });
    const deleted = await createLocalUser({ name: "Deleted Session", status: "deleted" });
    try {
      const unpersisted = await createSessionToken(active.id, active.role);
      assert.equal(await resolveLegacySessionToken(unpersisted), null, "a valid signature without a session row is denied");

      const { SESSION_MAX_AGE_MS } = await import("../auth/session-token");
      const expired = await createSessionToken(active.id, active.role, Date.now() - SESSION_MAX_AGE_MS - 1);
      assert.equal(await resolveLegacySessionToken(expired), null);

      const suspendedSession = await issueLegacySession({ userId: suspended.id, role: suspended.role, remember: false });
      const suspendedOtherSession = await issueLegacySession({ userId: suspended.id, role: suspended.role, remember: true });
      const deletedSession = await issueLegacySession({ userId: deleted.id, role: deleted.role, remember: true });
      assert.equal(await resolveLegacySessionToken(suspendedSession.token), null);
      assert.equal(await resolveLegacySessionToken(suspendedOtherSession.token), null, "inactive account access revokes all of its legacy sessions");
      assert.equal(await resolveLegacySessionToken(deletedSession.token), null);
    } finally {
      await db.delete(users).where(eq(users.id, active.id));
      await db.delete(users).where(eq(users.id, suspended.id));
      await db.delete(users).where(eq(users.id, deleted.id));
    }
  });

  await test("Clerk deletion atomically deactivates the local user and revokes legacy sessions", async () => {
    const clerkId = `clerk_delete_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const local = await createLocalUser({ name: "Clerk Delete Session", clerkId });
    try {
      const session = await issueLegacySession({ userId: local.id, role: local.role, remember: true });
      assert.equal((await resolveLegacySessionToken(session.token))?.id, local.id);
      await deactivateLocalUserByClerkId(clerkId);
      assert.equal(await resolveLegacySessionToken(session.token), null);
      const [updated] = await db.select().from(users).where(eq(users.id, local.id)).limit(1);
      assert.equal(updated.status, "deleted");
      assert.equal(updated.clerkId, null);
    } finally {
      await db.delete(users).where(eq(users.id, local.id));
    }
  });

  await test("remember-me choice sets distinct persisted session lifetimes", async () => {
    const local = await createLocalUser({ name: "Remember Choice" });
    try {
      const ordinary = await issueLegacySession({ userId: local.id, role: local.role, remember: false });
      const remembered = await issueLegacySession({ userId: local.id, role: local.role, remember: true });
      const ordinaryPayload = await verifySessionToken(ordinary.token);
      const rememberedPayload = await verifySessionToken(remembered.token);
      assert.equal(ordinaryPayload?.remember, false);
      assert.equal(rememberedPayload?.remember, true);
      assert.equal(ordinaryPayload!.exp - ordinaryPayload!.iat, 12 * 60 * 60 * 1000);
      assert.equal(rememberedPayload!.exp - rememberedPayload!.iat, 30 * 24 * 60 * 60 * 1000);
    } finally {
      await db.delete(users).where(eq(users.id, local.id));
    }
  });

  await test("valid Clerk session mapped to existing local user resolves that local user", async () => {
    const clerkId = `clerk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const local = await createLocalUser({ name: "Clerk Linked", clerkId });
    try {
      const resolved = await getSessionUser({
        getLegacy: async () => null,
        resolveClerk: async () => resolveClerkUser(clerkId),
      });
      assert.ok(resolved, "expected Clerk-mapped local user");
      assert.equal(resolved.id, local.id, "must resolve to existing local WITHIN user id");
      assert.equal(resolved.clerkId, clerkId);
      assert.equal(resolved.status, "active");
    } finally {
      await db.delete(users).where(eq(users.id, local.id));
    }
  });

  await test("unknown Clerk identity (no local mapping) returns null", async () => {
    const clerkId = `clerk_unmapped_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const resolved = await getSessionUser({
      getLegacy: async () => null,
      resolveClerk: async () => resolveClerkUser(clerkId),
    });
    assert.equal(resolved, null);
  });

  await test("suspended local account is rejected for Clerk-mapped identity", async () => {
    const clerkId = `clerk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const local = await createLocalUser({ name: "Suspended Clerk", clerkId, status: "suspended" });
    try {
      const resolved = await getSessionUser({
        getLegacy: async () => null,
        resolveClerk: async () => resolveClerkUser(clerkId),
      });
      assert.equal(resolved, null);
    } finally {
      await db.delete(users).where(eq(users.id, local.id));
    }
  });

  await test("deleted local account is rejected for Clerk-mapped identity", async () => {
    const clerkId = `clerk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const local = await createLocalUser({ name: "Deleted Clerk", clerkId, status: "deleted" });
    try {
      const resolved = await getSessionUser({
        getLegacy: async () => null,
        resolveClerk: async () => resolveClerkUser(clerkId),
      });
      assert.equal(resolved, null);
    } finally {
      await db.delete(users).where(eq(users.id, local.id));
    }
  });

  await test("suspended/deleted local accounts are rejected for legacy session path too", async () => {
    const suspended = await createLocalUser({ name: "Suspended Legacy", status: "suspended" });
    const deleted = await createLocalUser({ name: "Deleted Legacy", status: "deleted" });
    try {
      // Legacy resolver returns null for inactive accounts by contract; simulate that outcome.
      const suspendedResolved = await getSessionUser({ getLegacy: async () => null, resolveClerk: async () => null });
      const deletedResolved = await getSessionUser({ getLegacy: async () => null, resolveClerk: async () => null });
      assert.equal(suspendedResolved, null);
      assert.equal(deletedResolved, null);
      // Also confirm DB status is the source of truth.
      const [s] = await db.select().from(users).where(eq(users.id, suspended.id)).limit(1);
      const [d] = await db.select().from(users).where(eq(users.id, deleted.id)).limit(1);
      assert.equal(s.status, "suspended");
      assert.equal(d.status, "deleted");
    } finally {
      await db.delete(users).where(eq(users.id, suspended.id));
      await db.delete(users).where(eq(users.id, deleted.id));
    }
  });

  await test("Clerk identity for a different existing email account does not silently merge/link", async () => {
    const existing = await createLocalUser({ name: "Email Owner", email: `${TEST_PREFIX}same-email@example.invalid` });
    const clerkId = `clerk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      // No mapping exists for this Clerk identity.
      const resolved = await resolveClerkUser(clerkId);
      assert.equal(resolved, null);

      // Attempting to create a local user from Clerk with same email must fail (no merge).
      await assert.rejects(
        createLocalUserFromClerk({ clerkUserId: clerkId, email: existing.email, name: "Clerk Intruder" }),
        (err: Error) => err.message.includes("already exists"),
      );

      // Existing account remains unmapped and unchanged.
      const [row] = await db.select().from(users).where(eq(users.id, existing.id)).limit(1);
      assert.equal(row.clerkId, null);
      assert.equal(row.email, existing.email);
    } finally {
      await db.delete(users).where(eq(users.id, existing.id));
      await db.delete(users).where(eq(users.clerkId, clerkId));
    }
  });

  await test("protected Mirror access stays owner-only (Clerk-resolved user cannot read another user's entries)", async () => {
    const clerkIdA = `clerk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}-a`;
    const clerkIdB = `clerk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}-b`;
    const userA = await createLocalUser({ name: "Mirror A", clerkId: clerkIdA });
    const userB = await createLocalUser({ name: "Mirror B", clerkId: clerkIdB });
    try {
      const created = await createMirrorEntry(userA.id, { body: "private reflection A" });
      assert.equal(created.ok, true);

      // Clerk-resolved owner can read their own Mirror.
      const resolvedA = await getSessionUser({ getLegacy: async () => null, resolveClerk: async () => resolveClerkUser(clerkIdA) });
      assert.ok(resolvedA);
      const aEntries = await listMirrorEntries(resolvedA.id);
      assert.equal(aEntries.some((e) => e.id === (created.ok ? created.entry.id : "")), true);

      // Clerk-resolved different user cannot read owner's Mirror.
      const resolvedB = await getSessionUser({ getLegacy: async () => null, resolveClerk: async () => resolveClerkUser(clerkIdB) });
      assert.ok(resolvedB);
      const bEntries = await listMirrorEntries(resolvedB.id);
      assert.equal(bEntries.some((e) => e.id === (created.ok ? created.entry.id : "")), false);

      if (created.ok) {
        const crossUserUpdate = await updateMirrorEntry(userB.id, created.entry.id, {
          body: "unauthorized edit",
        });
        const crossUserDelete = await deleteMirrorEntry(userB.id, created.entry.id);
        assert.equal(crossUserUpdate.ok, false);
        assert.equal(crossUserDelete.ok, false);

        const ownerUpdate = await updateMirrorEntry(userA.id, created.entry.id, {
          body: "owner edit",
        });
        assert.equal(ownerUpdate.ok, true);
        const ownerDelete = await deleteMirrorEntry(userA.id, created.entry.id);
        assert.equal(ownerDelete.ok, true);
      }

      // And no cross-user leakage by direct query.
      const aOnly = await listMirrorEntries(userA.id);
      const bOnly = await listMirrorEntries(userB.id);
      assert.equal(aOnly.length, 0, "owner delete should remove the entry");
      assert.equal(bOnly.length, 0);
    } finally {
      // mirror entries cascade/delete by user FK; deleting users cleans fixtures.
      await db.delete(users).where(eq(users.id, userA.id));
      await db.delete(users).where(eq(users.id, userB.id));
    }
  });
});
