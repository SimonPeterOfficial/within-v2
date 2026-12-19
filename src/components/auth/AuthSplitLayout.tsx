"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import WithinMark from "@/components/ui/WithinMark";
import Icon from "@/components/ui/Icon";
import { blurUp, staggerContainer } from "@/lib/animations";

type AuthSplitLayoutProps = {
  children: React.ReactNode;
  /** Subtitle under the card, shown as a quiet line of trust */
  meta?: string;
};

/**
 * AuthSplitLayout — the obsidian gate into the ELYSIAN universe.
 *
 * One tall pane of elevated obsidian holds the way in. The diamond
 * wordmark crowns the card, the world's promises frame it: Explore ·
 * Connect · Grow on the left, Not just a platform. A place to be. on
 * the right. No painted world scene — the obsidian ground is the
 * atmosphere, continuous with the landing page.
 *
 * (Named for the earlier editorial split it replaced; it is now the
 * single auth chrome for entering, beginning, and finding one's way back.)
 */
export default function AuthSplitLayout({ children, meta }: AuthSplitLayoutProps) {
  return (
    <section
      id="main"
      data-scene="auth"
      className="relative flex min-h-svh overflow-hidden bg-[var(--ely-bg)] text-[var(--ely-text-primary)]"
    >
      {/* The gate's own light — restrained obsidian bloom behind the card */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_62%_46%_at_50%_42%,rgba(139,92,246,0.10),transparent_72%),radial-gradient(ellipse_120%_56%_at_50%_112%,rgba(167,139,250,0.06),transparent_72%)]"
      />

      {/* Back to the world */}
      <Link
        href="/"
        aria-label="Back to WithIn home"
        className="absolute left-4 top-4 z-20 flex h-10 items-center gap-2 rounded-full px-4 text-[12px] font-medium text-[var(--ely-text-secondary)] border border-[var(--ely-border)] bg-[var(--ely-surface-clear)] hover:bg-[var(--ely-surface-soft)] hover:text-[var(--ely-text-primary)] transition-all duration-200"
      >
        <Icon name="back" size={14} />
        Back
      </Link>

      {/* The obsidian gate */}
      <div className="relative z-10 flex w-full items-center justify-center px-4 py-16 sm:px-6">
        <motion.div
          variants={staggerContainer(0.14, 0.18)}
          initial="hidden"
          animate="show"
          className="w-full max-w-[430px] rounded-[32px] px-7 py-9 sm:px-9 border border-[var(--ely-border)] bg-[var(--ely-bg-elevated)] backdrop-blur-sm shadow-[0_24px_70px_rgba(0,0,0,0.28)]"
        >
          {/* The brand — the diamond in white */}
          <motion.div variants={blurUp} className="mb-7 flex flex-col items-center gap-2.5">
            <WithinMark variant="diamond" size={38} tone="white" />
            <span className="tagline-caps text-[9px] text-[var(--ely-text-muted)]">A universe that feels you</span>
          </motion.div>

          <div className="relative z-[2]">{children}</div>

          {/* A quiet line of trust */}
          <motion.p
            variants={blurUp}
            className="mt-7 text-center text-[11px] leading-relaxed text-[var(--ely-text-muted)]"
          >
            {meta ?? (
              <>
                Nothing you write here leaves this device. The light is{" "}
                <span className="font-medium text-[var(--ely-text-secondary)]">keeping your place</span>.
              </>
            )}
          </motion.p>
        </motion.div>
      </div>

      {/* The promises — corners of the gate */}
      <p aria-hidden className="absolute bottom-4 left-5 z-10 hidden text-[9px] sm:block text-[var(--ely-text-muted)]">
        Explore · Connect · Grow
      </p>
      <p aria-hidden className="absolute bottom-4 right-5 z-10 hidden text-[9px] sm:block text-[var(--ely-text-muted)]">
        Not just a platform. A place to be.
      </p>
    </section>
  );
}
