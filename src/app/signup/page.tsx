import type { Metadata } from "next";
import Link from "next/link";
import AuthSplitLayout from "@/components/auth/AuthSplitLayout";
import SignupForm from "@/components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Create your account — WithIn",
  description: "Create your place Within. A universe built around how you feel.",
};

export default function SignupPage() {
  return (
    <AuthSplitLayout>
      <SignupForm />
      <div className="mt-8 border-t border-[var(--ely-border-subtle)] pt-6">
        <p className="tagline-caps mb-4 text-center text-[8.5px] text-[var(--ely-text-muted)]">Or create with Clerk</p>
        <Link
          href="/clerk-sign-up"
          className="flex w-full items-center justify-center gap-3 rounded-full border border-[var(--ely-border-subtle)] bg-[var(--ely-surface-clear)] py-3 text-[13px] font-medium text-[var(--ely-text-secondary)] hover:bg-[var(--ely-surface-soft)] hover:border-[var(--ely-border)] hover:text-[var(--ely-text-primary)] transition-all duration-200"
        >
          <span className="text-base">🔑</span>
          Sign up with Clerk
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
