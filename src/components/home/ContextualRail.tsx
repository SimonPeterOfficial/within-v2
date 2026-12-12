"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import Icon, { type IconName } from "@/components/ui/Icon";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";

/**
 * ContextualRail — related destinations and contextual navigation.
 *
 * Shows the user where they can go from here. Uses only actual routes.
 * The rail is quiet — it doesn't compete with the main content.
 *
 * This is part of the WITHIN THREAD — the user should feel that
 * everything connects.
 */

type RelatedDestination = {
  label: string;
  href: string;
  icon: IconName;
  line: string;
};

export default function ContextualRail({
  title = "Continue exploring",
  destinations,
}: {
  title?: string;
  destinations: RelatedDestination[];
}) {
  const prefersReducedMotion = useReducedMotionSafe();

  if (destinations.length === 0) return null;

  return (
    <motion.aside
      initial={prefersReducedMotion ? undefined : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-3xl border border-[var(--ely-border-subtle)] bg-[linear-gradient(180deg,rgba(246,240,229,0.05),rgba(246,240,229,0.02))] p-5 shadow-[0_14px_40px_rgba(0,0,0,0.18)] backdrop-blur-md"
      aria-label={title}
    >
      <p className="text-[13px] font-semibold text-[var(--ely-text-primary)]">{title}</p>
      <ul className="mt-3 flex flex-col">
        {destinations.map((dest) => (
          <li key={dest.label}>
            <Link
              href={dest.href}
              className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-[rgba(246,240,229,0.05)]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[rgba(246,240,229,0.04)] text-[var(--ely-text-muted)] ring-1 ring-[var(--ely-border-subtle)] transition-colors group-hover:text-[var(--ely-text-primary)]">
                <Icon name={dest.icon} size={14} strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-[var(--ely-text-secondary)] group-hover:text-[var(--ely-text-primary)]">
                  {dest.label}
                </span>
                <span className="block truncate text-[10.5px] text-[var(--ely-text-muted)]">{dest.line}</span>
              </span>
              <Icon
                name="chevronRight"
                size={13}
                className="text-[var(--ely-text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--ely-text-secondary)]"
              />
            </Link>
          </li>
        ))}
      </ul>
    </motion.aside>
  );
}
