import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import dotenv from "dotenv";
import { validateTestDatabaseUrl } from "./test-database-config";

dotenv.config({ path: ".env.test", override: false, quiet: true });

const knownApplicationDatabaseUrls: Array<string | undefined> = [];

for (const file of [".env.local", ".env.development.local"]) {
  try {
    const values = dotenv.parse(readFileSync(resolve(process.cwd(), file)));
    knownApplicationDatabaseUrls.push(values.DATABASE_URL);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw new Error(`Unable to verify TEST_DATABASE_URL is separate from ${file}.`);
    }
    // Missing local env files are normal in CI; never load them as a fallback.
  }
}

const testDatabaseUrl = validateTestDatabaseUrl({
  testDatabaseUrl: process.env.TEST_DATABASE_URL,
  configuredDatabaseUrl: process.env.DATABASE_URL,
  knownApplicationDatabaseUrls,
});

// Database modules read DATABASE_URL. Set it only from the explicit test URL;
// never fall back to DATABASE_URL, .env.local, or .env.development.local.
process.env.DATABASE_URL = testDatabaseUrl;
