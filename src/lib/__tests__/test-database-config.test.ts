import assert from "node:assert/strict";
import { test } from "node:test";
import { validateTestDatabaseUrl } from "./test-database-config";

test("database guard fails closed when TEST_DATABASE_URL is missing", () => {
  assert.throws(
    () => validateTestDatabaseUrl({ testDatabaseUrl: undefined }),
    /TEST_DATABASE_URL is required/,
  );
});

test("DATABASE_URL alone cannot satisfy the test database requirement", () => {
  assert.throws(
    () => validateTestDatabaseUrl({
      testDatabaseUrl: undefined,
      configuredDatabaseUrl: "postgres://application-db",
    }),
    /TEST_DATABASE_URL is required/,
  );
});

test("test URL matching DATABASE_URL is rejected", () => {
  assert.throws(
    () => validateTestDatabaseUrl({
      testDatabaseUrl: "postgres://application-db",
      configuredDatabaseUrl: "postgres://application-db",
    }),
    /must be separate/,
  );
});

test("matching host and database cannot be bypassed by different credentials", () => {
  assert.throws(
    () => validateTestDatabaseUrl({
      testDatabaseUrl: "postgres://different-user:different-password@application-db:5432/within?sslmode=require",
      configuredDatabaseUrl: "postgres://app-user:app-password@application-db/within",
    }),
    /must be separate/,
  );
});

test("test URL matching a known local application target is rejected", () => {
  assert.throws(
    () => validateTestDatabaseUrl({
      testDatabaseUrl: "postgres://application-db",
      knownApplicationDatabaseUrls: ["postgres://application-db"],
    }),
    /must be separate/,
  );
});

test("distinct test URL passes configuration checks without asserting target safety", () => {
  const result = validateTestDatabaseUrl({
    testDatabaseUrl: "postgres://distinct-test-db",
    configuredDatabaseUrl: "postgres://application-db",
    knownApplicationDatabaseUrls: ["postgres://application-db"],
  });
  assert.equal(result, "postgres://distinct-test-db");
});
