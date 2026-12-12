import "server-only";

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, profiles, users, type NewUser, type Profile, type User } from "@/lib/db";
import { isUniqueConstraintViolation } from "./db-errors";

const USERNAME_ATTEMPTS = 8;

function usernameCandidate(base: string, attempt: number): string {
  if (attempt === 0) return base;
  const suffix = `-${randomUUID().replaceAll("-", "").slice(0, 10)}`;
  return `${base.slice(0, 30 - suffix.length)}${suffix}`;
}

/** Atomically creates a local user and their profile. */
export async function createUserWithProfile(input: {
  user: NewUser;
  usernameBase: string;
  displayName: string;
}): Promise<User> {
  for (let attempt = 0; attempt < USERNAME_ATTEMPTS; attempt++) {
    const username = usernameCandidate(input.usernameBase, attempt);
    try {
      return await db.transaction(async (tx) => {
        const [user] = await tx.insert(users).values(input.user).returning();
        if (!user) throw new Error("Could not create the user.");

        await tx.insert(profiles).values({
          userId: user.id,
          username,
          displayName: input.displayName,
        });
        return user;
      });
    } catch (error) {
      if (isUniqueConstraintViolation(error, "profiles_username_unique")) continue;
      throw error;
    }
  }

  throw new Error("Could not allocate a unique profile username.");
}

/** Repairs a missing profile after a prior partial/legacy provisioning attempt. */
export async function ensureUserProfile(input: {
  userId: string;
  usernameBase: string;
  displayName: string;
}): Promise<Profile> {
  for (let attempt = 0; attempt < USERNAME_ATTEMPTS; attempt++) {
    const username = usernameCandidate(input.usernameBase, attempt);
    try {
      return await db.transaction(async (tx) => {
        const existing = await tx
          .select()
          .from(profiles)
          .where(eq(profiles.userId, input.userId))
          .limit(1);
        if (existing[0]) {
          if (existing[0].displayName !== input.displayName) {
            const [updated] = await tx
              .update(profiles)
              .set({ displayName: input.displayName, updatedAt: new Date() })
              .where(eq(profiles.id, existing[0].id))
              .returning();
            return updated ?? existing[0];
          }
          return existing[0];
        }

        const [created] = await tx
          .insert(profiles)
          .values({
            userId: input.userId,
            username,
            displayName: input.displayName,
          })
          .returning();
        if (!created) throw new Error("Could not create the profile.");
        return created;
      });
    } catch (error) {
      if (isUniqueConstraintViolation(error, "profiles_username_unique")) continue;
      if (isUniqueConstraintViolation(error, "profiles_user_id_unique")) {
        const existing = await db
          .select()
          .from(profiles)
          .where(eq(profiles.userId, input.userId))
          .limit(1);
        if (existing[0]) return existing[0];
      }
      throw error;
    }
  }

  throw new Error("Could not allocate a unique profile username.");
}
