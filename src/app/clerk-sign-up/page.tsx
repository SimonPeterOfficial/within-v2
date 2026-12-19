"use client";

import { SignUp } from "@clerk/nextjs";
import Link from "next/link";

export const dynamic = "force-dynamic";

/**
 * Clerk sign-up page — only functional when Clerk keys are configured.
 * When Clerk is not configured, shows a graceful message and links back
 * to the legacy sign-up form.
 */

const clerkConfigured = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
);

export default function ClerkSignUpPage() {
  if (!clerkConfigured) {
    return (
      <div className="min-h-svh flex items-center justify-center bg-[var(--ely-bg)] text-[var(--ely-text-primary)] p-6">
        <div className="max-w-md text-center">
          <h1 className="font-display text-2xl font-medium mb-4 text-[var(--ely-text-primary)]">
            Clerk sign-up not yet configured
          </h1>
          <p className="mb-6 text-[var(--ely-text-secondary)]">
            Please set up Clerk keys to use this sign-up method.
          </p>
          <Link
            href="/signup"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--ely-border-subtle)] bg-[var(--ely-surface-clear)] px-4 py-2 text-[13px] font-medium text-[var(--ely-text-secondary)] hover:bg-[var(--ely-surface-soft)] hover:text-[var(--ely-text-primary)] transition-all duration-200"
          >
            <span>←</span> Use legacy sign-up
          </Link>
        </div>
      </div>
    );
  }

  return <SignUp />;
}
