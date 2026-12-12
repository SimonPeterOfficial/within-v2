export function validateTestDatabaseUrl(input: {
  testDatabaseUrl: string | undefined;
  configuredDatabaseUrl?: string;
  knownApplicationDatabaseUrls?: Array<string | undefined>;
}): string {
  const testDatabaseUrl = input.testDatabaseUrl?.trim();
  if (!testDatabaseUrl) {
    throw new Error("TEST_DATABASE_URL is required for database-backed tests.");
  }

  const applicationUrls = [
    input.configuredDatabaseUrl,
    ...(input.knownApplicationDatabaseUrls ?? []),
  ].filter((url): url is string => Boolean(url?.trim()));

  const testTarget = databaseTarget(testDatabaseUrl);
  if (applicationUrls.some((url) => databaseTarget(url) === testTarget)) {
    throw new Error("TEST_DATABASE_URL must be separate from application database configuration.");
  }

  // This proves only that the URL differs from known application settings.
  // It does not verify who owns the target or whether it is disposable.
  return testDatabaseUrl;
}

function databaseTarget(value: string): string {
  try {
    const url = new URL(value);
    const protocol = url.protocol.toLowerCase();
    if (protocol !== "postgres:" && protocol !== "postgresql:") throw new Error("Unsupported database URL.");
    const port = url.port || "5432";
    return `${protocol === "postgresql:" ? "postgres:" : protocol}//${url.hostname.toLowerCase()}:${port}${decodeURIComponent(url.pathname)}`;
  } catch {
    throw new Error("Unable to verify database target identity from its configured URL.");
  }
}
