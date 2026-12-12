import { validateEmail } from "./validation";

export type ParsedClerkEvent =
  | {
      type: "user.created" | "user.updated";
      data: {
        id: string;
        email: string | null;
        emailIssue: "missing_primary_email" | "unverified_primary_email" | "invalid_primary_email" | null;
        firstName?: string | null;
        lastName?: string | null;
      };
    }
  | { type: "user.deleted"; data: { id: string } }
  | { type: "unhandled" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalName(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || typeof value === "string";
}

/** Validates the event envelope and resolves only the verified primary email. */
export function parseClerkEvent(value: unknown): ParsedClerkEvent | null {
  if (!isRecord(value)) return null;
  if (value.id !== undefined && typeof value.id !== "string") return null;
  if (typeof value.type !== "string") return null;

  if (value.type !== "user.created" && value.type !== "user.updated" && value.type !== "user.deleted") {
    return { type: "unhandled" };
  }
  if (!isRecord(value.data) || typeof value.data.id !== "string" || !value.data.id) return null;

  if (value.type === "user.deleted") {
    return { type: "user.deleted", data: { id: value.data.id } };
  }

  if (!optionalName(value.data.first_name) || !optionalName(value.data.last_name)) return null;
  if (!Array.isArray(value.data.email_addresses)) return null;

  const emailAddresses: Array<{
    id: string;
    email: string;
    verificationStatus: string | null;
  }> = [];
  for (const entry of value.data.email_addresses) {
    if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.email_address !== "string") {
      return null;
    }
    const verification = entry.verification;
    if (verification !== undefined && verification !== null && !isRecord(verification)) return null;
    const verificationStatus = isRecord(verification) && typeof verification.status === "string"
      ? verification.status
      : null;
    emailAddresses.push({
      id: entry.id,
      email: entry.email_address,
      verificationStatus,
    });
  }

  const primaryId = value.data.primary_email_address_id;
  let email: string | null = null;
  let emailIssue: "missing_primary_email" | "unverified_primary_email" | "invalid_primary_email" | null = null;
  if (typeof primaryId !== "string" || !primaryId) {
    emailIssue = "missing_primary_email";
  } else {
    const primary = emailAddresses.find((item) => item.id === primaryId);
    if (!primary) {
      emailIssue = "missing_primary_email";
    } else if (primary.verificationStatus !== "verified") {
      emailIssue = "unverified_primary_email";
    } else if (validateEmail(primary.email)) {
      emailIssue = "invalid_primary_email";
    } else {
      email = primary.email.trim().toLowerCase();
    }
  }

  return {
    type: value.type,
    data: {
      id: value.data.id,
      email,
      emailIssue,
      firstName: value.data.first_name as string | null | undefined,
      lastName: value.data.last_name as string | null | undefined,
    },
  };
}
