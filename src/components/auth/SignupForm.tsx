"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import AuthInput from "@/components/auth/AuthInput";
import FormStatus from "@/components/auth/FormStatus";
import PasswordStrength from "@/components/auth/PasswordStrength";
import { useSession } from "@/lib/auth/session";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

type Errors = { name?: string; email?: string; password?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** OAuth button — architecturally ready, clearly communicates availability. */
function OAuthButton({
  provider,
  icon,
  onClick,
  disabled,
}: {
  provider: string;
  icon: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-full px-5 py-3 text-[13px] font-medium text-[var(--ely-text-secondary)] border border-[var(--ely-border-subtle)] rounded-full bg-[var(--ely-surface-clear)] hover:bg-[var(--ely-surface-soft)] hover:text-[var(--ely-text-primary)] transition-all duration-200 disabled:opacity-40 disabled:pointer-events-none"
    >
      <span aria-hidden className="h-7 w-7 flex items-center justify-center rounded-full bg-[var(--ely-surface-soft)] text-[var(--ely-text-muted)] text-[11px]">
        {icon}
      </span>
      Continue with {provider}
    </button>
  );
}

/** Divider between OAuth and email */
function AuthDivider() {
  return (
    <div className="relative flex items-center gap-4">
      <div className="h-px flex-1 bg-[var(--ely-border-subtle)]" />
      <span className="tagline-caps text-[8.5px] text-[var(--ely-text-muted)]">or</span>
      <div className="h-px flex-1 bg-[var(--ely-border-subtle)]" />
    </div>
  );
}

/** Create an account — validation, strength feedback, then straight to onboarding. */
export default function SignupForm() {
  const router = useRouter();
  const { signUp } = useSession();
  const prefersReducedMotion = useReducedMotionSafe();
  const errorRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);

  const clearError = (field: keyof Errors) =>
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const nextErrors: Errors = {};
    if (name.trim().length < 2) nextErrors.name = "Tell us a name (at least 2 characters).";
    if (!EMAIL_RE.test(email)) nextErrors.email = "Enter a valid email address.";
    if (password.length < 8) nextErrors.password = "Password must be at least 8 characters.";
    setErrors(nextErrors);
    if (nextErrors.name || nextErrors.email || nextErrors.password) return;

    setLoading(true);
    try {
      const result = await signUp({ name, email, password });

      if (!result.ok) {
        setFormError(result.error);
        requestAnimationFrame(() => errorRef.current?.focus());
        return;
      }
      router.push("/onboarding");
    } catch {
      setFormError("Account creation could not be completed. Please try again.");
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: string) => {
    setOauthLoading(provider);
    try {
      const result = await fetch(`/api/auth/oauth/${provider}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callbackUrl: window.location.pathname }),
      });
      const data = (await result.json()) as { ok: boolean; error?: string };
      if (!result.ok || !data.ok) {
        setFormError(data.error ?? `${provider} sign-up is not available.`);
      }
    } catch {
      setFormError(`${provider} sign-up is not available.`);
    } finally {
      setOauthLoading(null);
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {/* Heading */}
      <motion.div
        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="text-center"
      >
        <h1 className="font-display text-[30px] font-medium leading-[1.12] tracking-[-0.02em] text-[var(--ely-text-primary)]">
          Begin your <span className="italic text-[var(--ely-accent-lilac)]">story</span>.
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-[var(--ely-text-secondary)]">
          Every voice adds a world.
        </p>
      </motion.div>

      <AnimatePresence>
        {formError && (
          <div ref={errorRef} tabIndex={-1} className="outline-none">
            <FormStatus variant="error">{formError}</FormStatus>
          </div>
        )}
      </AnimatePresence>

      {/* OAuth buttons — architecturally ready */}
      <motion.div
        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        className="space-y-2.5"
      >
        <OAuthButton
          provider="Google"
          icon="🌐"
          disabled={!!oauthLoading}
          onClick={() => handleOAuth("Google")}
        />
        <OAuthButton
          provider="Apple"
          icon="🍎"
          disabled={!!oauthLoading}
          onClick={() => handleOAuth("Apple")}
        />
        {oauthLoading && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center text-[11px] text-[var(--ely-text-muted)]"
          >
            Connecting to {oauthLoading}…
          </motion.p>
        )}
      </motion.div>

      <AuthDivider />

      <AuthInput
        id="signup-name"
        label="Name"
        autoComplete="name"
        placeholder="Your name"
        required
        value={name}
        onChange={(value) => {
          setName(value);
          clearError("name");
          setFormError(null);
        }}
        error={errors.name}
      />
      <AuthInput
        id="signup-email"
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        required
        value={email}
        onChange={(value) => {
          setEmail(value);
          clearError("email");
          setFormError(null);
        }}
        error={errors.email}
      />
      <div className="space-y-3">
        <AuthInput
          id="signup-password"
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="Create a password"
          required
          value={password}
          onChange={(value) => {
            setPassword(value);
            clearError("password");
            setFormError(null);
          }}
          error={errors.password}
          toggle
        />
        <PasswordStrength value={password} />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="relative mt-2 w-full py-3.5 text-[13px] font-semibold rounded-full border border-[var(--ely-border)] bg-[var(--ely-bg-elevated)] text-[var(--ely-text-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:bg-[var(--ely-surface-soft)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_0_24px_var(--ely-glow-violet)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ely-focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ely-bg)] disabled:opacity-50 disabled:pointer-events-none transition-all duration-200"
      >
        {loading ? (
          <span className="inline-flex items-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--ely-border-subtle)] border-t-[var(--ely-accent-violet)]" />
            Creating your sanctuary…
          </span>
        ) : (
          "Enter WithIn"
        )}
      </button>

      <p className="text-center text-[13px] text-[var(--ely-text-secondary)]">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-[var(--ely-text-primary)] transition hover:text-[var(--ely-accent-violet)]">
          Log in
        </Link>
      </p>
    </form>
  );
}
