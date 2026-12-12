import "server-only";

import { hashPassword } from "./password";
import { isUniqueConstraintViolation } from "./db-errors";
import { createUserWithProfile } from "./provisioning";
import { deriveUsername } from "./validation";
import type { User } from "@/lib/db";

export type RegistrationResult =
  | { ok: true; user: User }
  | { ok: false; reason: "email_conflict" };

/** Database uniqueness decides concurrent duplicate registrations. */
export async function registerLocalUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<RegistrationResult> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const { hash, salt } = await hashPassword(input.password);

  try {
    const user = await createUserWithProfile({
      user: {
        name,
        email,
        passwordHash: hash,
        passwordSalt: salt,
      },
      usernameBase: deriveUsername(name, email),
      displayName: name,
    });
    return { ok: true, user };
  } catch (error) {
    if (isUniqueConstraintViolation(error, "users_email_unique")) {
      return { ok: false, reason: "email_conflict" };
    }
    throw error;
  }
}
