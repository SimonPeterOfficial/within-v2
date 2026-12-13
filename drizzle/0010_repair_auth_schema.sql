-- Auth schema reconciliation (idempotent, additive).
--
-- Purpose: bring a database whose auth objects are missing or only partially
-- present into the shape required by src/lib/db/schema.ts. This is a repair
-- layer for deployments where migrations 0007-0009 were never applied, or
-- where the migration ledger and the real schema drifted apart.
--
-- Safety: every statement is additive or relaxes a constraint. No column,
-- table, row, password, session, role, or account status is deleted or
-- rewritten. Postgres DDL is transactional, so any failure rolls back the
-- whole migration.

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "clerk_id" text;--> statement-breakpoint

-- Postgres allows multiple NULLs in a unique index, so every existing local
-- account stays valid and untouched. This fails loudly and rolls back if the
-- column somehow already contains duplicate non-null Clerk identities.
CREATE UNIQUE INDEX IF NOT EXISTS "users_clerk_id_unique" ON "users" USING btree ("clerk_id");--> statement-breakpoint

-- Clerk-only accounts have no local password. Existing hashes and salts are
-- preserved; only the NOT NULL constraint is relaxed.
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "password_salt" DROP NOT NULL;--> statement-breakpoint

CREATE TABLE IF NOT EXISTS "user_sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"remember" boolean NOT NULL
);--> statement-breakpoint

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1
		FROM pg_constraint
		WHERE conname = 'user_sessions_user_id_users_id_fk'
			AND conrelid = 'public.user_sessions'::regclass
	) THEN
		ALTER TABLE "user_sessions"
			ADD CONSTRAINT "user_sessions_user_id_users_id_fk"
			FOREIGN KEY ("user_id") REFERENCES "public"."users"("id")
			ON DELETE cascade ON UPDATE no action;
	END IF;
END $$;--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "user_sessions_user_id_idx" ON "user_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_sessions_expires_at_idx" ON "user_sessions" USING btree ("expires_at");
