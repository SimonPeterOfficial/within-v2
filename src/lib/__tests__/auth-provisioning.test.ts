import "./test-database";
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { eq } from "drizzle-orm";

const PREFIX = `test-provision-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

async function bootstrap() {
  const { db, users, profiles } = await import("@/lib/db");
  const { registerLocalUser } = await import("@/lib/auth/registration");
  const { deriveUsername } = await import("@/lib/auth/validation");
  const { syncLocalUserFromClerk, linkClerkToLocalUser } = await import("@/lib/auth/clerk");
  return { db, users, profiles, registerLocalUser, deriveUsername, syncLocalUserFromClerk, linkClerkToLocalUser };
}

describe("atomic account provisioning", async () => {
  const { db, users, profiles, registerLocalUser, deriveUsername, syncLocalUserFromClerk, linkClerkToLocalUser } = await bootstrap();

  await test("concurrent signups return one account and one controlled email conflict", async () => {
    const email = `${PREFIX}-concurrent@example.invalid`;
    try {
      const results = await Promise.all([
        registerLocalUser({ name: "Concurrent Sign Up", email, password: "password-one" }),
        registerLocalUser({ name: "Concurrent Sign Up", email, password: "password-two" }),
      ]);
      assert.equal(results.filter((result) => result.ok).length, 1);
      assert.deepEqual(results.filter((result) => !result.ok).map((result) => result.reason), ["email_conflict"]);

      const userRows = await db.select().from(users).where(eq(users.email, email));
      assert.equal(userRows.length, 1);
      const profileRows = await db.select().from(profiles).where(eq(profiles.userId, userRows[0].id));
      assert.equal(profileRows.length, 1);
    } finally {
      await db.delete(users).where(eq(users.email, email));
    }
  });

  await test("Clerk provisioning retries username collisions without leaving a partial user", async () => {
    const blockerEmail = `${PREFIX}-username-blocker@example.invalid`;
    const clerkEmail = `${PREFIX}-username-clerk@example.invalid`;
    const clerkId = `${PREFIX}-username-clerk-id`;
    const baseUsername = deriveUsername("Collision Name", clerkEmail);
    const [blocker] = await db
      .insert(users)
      .values({ email: blockerEmail, name: "Collision Name", passwordHash: null, passwordSalt: null })
      .returning();
    await db.insert(profiles).values({ userId: blocker.id, username: baseUsername, displayName: blocker.name });

    try {
      const result = await syncLocalUserFromClerk({
        clerkUserId: clerkId,
        email: clerkEmail,
        firstName: "Collision",
        lastName: "Name",
      });
      const userRows = await db.select().from(users).where(eq(users.email, clerkEmail));
      const profileRows = await db.select().from(profiles).where(eq(profiles.userId, result.user.id));
      assert.equal(result.created, true);
      assert.equal(userRows.length, 1, "failed username insert must roll back its user insert");
      assert.equal(profileRows.length, 1);
      assert.notEqual(profileRows[0].username, baseUsername);
    } finally {
      await db.delete(users).where(eq(users.id, blocker.id));
      await db.delete(users).where(eq(users.clerkId, clerkId));
    }
  });

  await test("concurrent repeated Clerk delivery converges on one user and profile", async () => {
    const email = `${PREFIX}-webhook-replay@example.invalid`;
    const clerkId = `${PREFIX}-webhook-replay-id`;
    try {
      const results = await Promise.all([
        syncLocalUserFromClerk({ clerkUserId: clerkId, email, firstName: "Replay", lastName: "User" }),
        syncLocalUserFromClerk({ clerkUserId: clerkId, email, firstName: "Replay", lastName: "User" }),
      ]);
      assert.equal(results.filter((result) => result.created).length, 1);
      const userRows = await db.select().from(users).where(eq(users.clerkId, clerkId));
      assert.equal(userRows.length, 1);
      const profileRows = await db.select().from(profiles).where(eq(profiles.userId, userRows[0].id));
      assert.equal(profileRows.length, 1);
    } finally {
      await db.delete(users).where(eq(users.clerkId, clerkId));
    }
  });

  await test("repeated sync repairs an existing Clerk user with a missing profile", async () => {
    const email = `${PREFIX}-repair-profile@example.invalid`;
    const clerkId = `${PREFIX}-repair-profile-id`;
    const [user] = await db
      .insert(users)
      .values({ clerkId, email, name: "Profile Repair", passwordHash: null, passwordSalt: null })
      .returning();
    try {
      const result = await syncLocalUserFromClerk({
        clerkUserId: clerkId,
        email,
        firstName: "Profile",
        lastName: "Repair",
      });
      const profileRows = await db.select().from(profiles).where(eq(profiles.userId, user.id));
      assert.equal(result.created, false);
      assert.equal(profileRows.length, 1);
      assert.equal(profileRows[0].displayName, "Profile Repair");
    } finally {
      await db.delete(users).where(eq(users.id, user.id));
    }
  });

  await test("concurrent account links cannot overwrite the first Clerk identity", async () => {
    const email = `${PREFIX}-link-race@example.invalid`;
    const [user] = await db
      .insert(users)
      .values({ email, name: "Link Race", passwordHash: null, passwordSalt: null })
      .returning();
    const clerkIds = [`${PREFIX}-link-a`, `${PREFIX}-link-b`];
    try {
      const results = await Promise.allSettled(
        clerkIds.map((clerkId) => linkClerkToLocalUser(clerkId, user.id)),
      );
      assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
      assert.equal(results.filter((result) => result.status === "rejected").length, 1);
      const [updated] = await db.select().from(users).where(eq(users.id, user.id));
      assert.ok(clerkIds.includes(updated.clerkId ?? ""));
    } finally {
      await db.delete(users).where(eq(users.id, user.id));
      for (const clerkId of clerkIds) {
        await db.delete(users).where(eq(users.clerkId, clerkId));
      }
    }
  });
});
