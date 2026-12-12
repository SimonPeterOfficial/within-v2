"use client";

import { motion } from "framer-motion";

/**
 * WorldHero — the cinematic page hero for secondary worlds.
 *
 * A spatial composition that introduces each world with editorial
 * typography, environmental integration, and a sense of entering
 * a new place. The hero is not a card — it's a window into the world.
 *
 * Composition:
 *   - Full-bleed environmental scene (world-specific gradients)
 *   - Editorial eyebrow + title + subtitle
 *   - The world's personality class shifts the atmosphere
 *   - Optional action buttons
 *   - The world extends beyond the viewport
 */
export default function WorldHero({
  eyebrow,
  title,
  subtitle,
  worldClass = "",
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  worldClass?: string;
  children?: React.ReactNode;
}) {
  return (
    <section aria-label={title} className={`relative z-10 ${worldClass}`}>
      <div className="relative overflow-hidden rounded-[30px] border border-[var(--ely-border-subtle)] bg-[linear-gradient(145deg,rgba(18,15,28,0.82),rgba(7,6,12,0.92))] shadow-[0_24px_80px_rgba(0,0,0,0.28)]">
        {/* The world's atmospheric scene */}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 75% 60% at 50% 35%, var(--world-primary, rgba(139,92,246,0.16)) 0%, transparent 72%), radial-gradient(ellipse 55% 40% at 80% 80%, var(--world-secondary, rgba(216,199,161,0.07)) 0%, transparent 65%), linear-gradient(180deg, rgba(246,240,229,0.025), transparent 40%)",
          }}
        />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(246,240,229,0.24),transparent)]" />

        {/* Content — editorial greeting */}
        <div className="relative flex min-h-[280px] flex-col justify-center px-7 py-10 md:min-h-[340px] md:px-10">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[rgba(167,139,250,0.78)]"
          >
            {eyebrow}
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 20, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 1, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="mt-3 max-w-4xl font-display text-[clamp(2.2rem,5.4vw,4.2rem)] font-medium leading-[0.98] tracking-[-0.035em] text-[var(--ely-text-primary)]"
          >
            {title}
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[var(--ely-text-secondary)] sm:text-[17px]"
          >
            {subtitle}
          </motion.p>

          {children && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="mt-7 flex flex-wrap items-center gap-3"
            >
              {children}
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
}
