"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";

type AuthInputProps = {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  required?: boolean;
  toggle?: boolean;
  /** Inline validation message — turns the field rose and announces the error */
  error?: string;
};

export default function AuthInput({
  id,
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  autoComplete,
  required = false,
  toggle = false,
  error
}: AuthInputProps) {
  const [revealed, setRevealed] = useState(false);
  const inputType = type === "password" && revealed ? "text" : type;

  return (
    <div className="text-left">
      <label htmlFor={id} className="tagline-caps mb-2 block text-[9px] text-[var(--ely-text-muted)]">
        {label}
      </label>
      <span className="relative block">
        <input
          id={id}
          type={inputType}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full rounded-full px-5 py-3 pr-14 text-sm text-[var(--ui-ink)] placeholder-[var(--ui-ink-soft)] outline-none backdrop-blur transition focus:bg-[var(--ui-surface)] ${
            error
              ? "border border-[var(--ely-danger)] hover:border-[var(--ely-danger)] focus:border-[var(--ely-danger)] focus-visible:ring-1 focus-visible:ring-[var(--ely-focus-ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--ely-bg)]"
              : "border border-[var(--ely-border-subtle)] hover:border-[var(--ely-border)] focus:border-[var(--ely-border)] focus-visible:ring-1 focus-visible:ring-[var(--ely-focus-ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--ely-bg)]"
          }`}
          style={{
            background: "rgba(var(--ely-ivory-rgb), 0.04)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06), 0 0 0 1px transparent"
          }}
        />
        {toggle && (
          <button
            type="button"
            onClick={() => setRevealed((current) => !current)}
            aria-label={revealed ? "Hide password" : "Show password"}
            className="text-[var(--ely-text-muted)] absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full transition hover:bg-[var(--ely-surface-soft)] hover:text-[var(--ely-text-primary)]"
          >
            {revealed ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          </button>
        )}
      </span>
      {error && (
        <motion.p
          id={`${id}-error`}
          role="alert"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="mt-2 px-5 text-xs text-[var(--ely-danger)]"
        >
          {error}
        </motion.p>
      )}
    </div>
  );
}
