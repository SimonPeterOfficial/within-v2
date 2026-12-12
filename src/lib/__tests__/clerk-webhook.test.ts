import assert from "node:assert/strict";
import { test } from "node:test";
import { parseClerkEvent } from "../auth/clerk-webhook";

function event(overrides: Record<string, unknown> = {}) {
  return {
    type: "user.created",
    data: {
      id: "user_test",
      primary_email_address_id: "email_primary",
      email_addresses: [
        {
          id: "email_secondary",
          email_address: "other@example.test",
          verification: { status: "verified" },
        },
        {
          id: "email_primary",
          email_address: "Person@Example.test",
          verification: { status: "verified" },
        },
      ],
      first_name: "Person",
      last_name: "Example",
    },
    ...overrides,
  };
}

test("webhook parser chooses only the verified primary email and normalizes it", () => {
  const parsed = parseClerkEvent(event());
  assert.equal(parsed?.type, "user.created");
  if (parsed?.type !== "user.created") assert.fail("expected a user.created event");
  assert.equal(parsed.data.email, "person@example.test");
  assert.equal(parsed.data.emailIssue, null);
});

test("unverified, missing, or invalid primary emails are not provisionable", () => {
  const unverified = event({
    data: {
      id: "user_test",
      primary_email_address_id: "email_primary",
      email_addresses: [{ id: "email_primary", email_address: "person@example.test", verification: { status: "unverified" } }],
    },
  });
  const missing = event({
    data: { id: "user_test", primary_email_address_id: "email_missing", email_addresses: [] },
  });
  const invalid = event({
    data: {
      id: "user_test",
      primary_email_address_id: "email_primary",
      email_addresses: [{ id: "email_primary", email_address: "not-an-email", verification: { status: "verified" } }],
    },
  });

  assert.equal(parseClerkEvent(unverified)?.type === "user.created" && parseClerkEvent(unverified)?.data.emailIssue, "unverified_primary_email");
  assert.equal(parseClerkEvent(missing)?.type === "user.created" && parseClerkEvent(missing)?.data.emailIssue, "missing_primary_email");
  assert.equal(parseClerkEvent(invalid)?.type === "user.created" && parseClerkEvent(invalid)?.data.emailIssue, "invalid_primary_email");
});

test("malformed relevant Clerk event fields are rejected", () => {
  assert.equal(parseClerkEvent({ type: "user.updated", data: { id: "user_test" } }), null);
  assert.equal(parseClerkEvent({ type: "user.deleted", data: {} }), null);
  assert.equal(parseClerkEvent({ data: { id: "user_test" } }), null);
});
