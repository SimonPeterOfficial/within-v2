"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import CoverArt from "@/components/ui/cards/CoverArt";
import Badge from "@/components/ui/cards/Badge";
import type { UniverseEntry } from "@/lib/search";
import { useEnvironment } from "@/lib/environment";
import { useAtlasTime } from "@/lib/atlas/useAtlasTime";

/**
 * HomeHero — the opening room of Home.
 *
 * A calm ELYSIAN welcome: real time-aware greeting, strong typographic
 * hierarchy, restrained violet atmosphere, and an optional featured work.
 * No fabricated personalization.
 */

type HomeHeroProps = {
  featured?: UniverseEntry | null;
};

export default function HomeHero({ featured }: HomeHeroProps) {
  const { greeting } = useEnvironment();
  const now = useAtlasTime();
  const today = now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <section aria-label="Welcome to WithIn" className="relative z-10">
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-[12px] font-medium tracking-[0.14em] text-[var(--ely-text-secondary)]">
          {greeting}
        </span>
        <span className="text-[11px] text-[var(--ely-text-muted)]/70" aria-hidden="true">
          /
        </span>
        <span className="text-[12px] text-[var(--ely-text-muted)]">{today}</span>
      </div>

      <div className="relative mt-4 overflow-hidden rounded-[30px] border border-[var(--ely-border)] bg-[linear-gradient(145deg,rgba(18,15,28,0.88),rgba(7,6,12,0.92))] shadow-[0_28px_90px_rgba(0,0,0,0.34)]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 62% 58% at 72% 28%, rgba(139,92,246,0.22), transparent 72%), radial-gradient(ellipse 40% 34% at 18% 72%, rgba(216,199,161,0.08), transparent 72%), linear-gradient(180deg, rgba(246,240,229,0.03), transparent 38%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(246,240,229,0.28),transparent)]"
        />

        <div className="relative z-10 grid min-h-[340px] gap-8 p-6 sm:p-8 md:min-h-[440px] md:p-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)] lg:items-end">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.34em] text-[rgba(167,139,250,0.78)]">
              Your space within
            </p>
            <h1 className="mt-4 font-display text-[clamp(2.4rem,6vw,4.6rem)] font-medium leading-[0.96] tracking-[-0.04em] text-[var(--ely-text-primary)]">
              Welcome home,
              <span className="block text-[var(--ely-text-secondary)]">to what matters.</span>
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-[var(--ely-text-secondary)] sm:text-[16px]">
              A calm place to explore, create, and return to yourself.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/explore"
                className="inline-flex items-center rounded-full border border-[rgba(167,139,250,0.28)] bg-[rgba(139,92,246,0.16)] px-5 py-2.5 text-[13px] font-medium text-[var(--ely-text-primary)] transition hover:bg-[rgba(139,92,246,0.24)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ely-focus-ring)]"
              >
                Explore
              </Link>
              <Link
                href="/studio"
                className="inline-flex items-center rounded-full border border-[var(--ely-border-subtle)] bg-[rgba(246,240,229,0.03)] px-5 py-2.5 text-[13px] font-medium text-[var(--ely-text-secondary)] transition hover:border-[var(--ely-border)] hover:text-[var(--ely-text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ely-focus-ring)]"
              >
                Open Studio
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="lg:justify-self-end lg:w-full lg:max-w-[360px]"
          >
            {featured ? (
              <Link
                href={featured.href}
                className="group block overflow-hidden rounded-[24px] border border-[var(--ely-border-subtle)] bg-[rgba(246,240,229,0.03)] backdrop-blur-sm transition duration-300 hover:-translate-y-1 hover:border-[var(--ely-border)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ely-focus-ring)]"
              >
                <div className="flex items-center justify-between px-4 pt-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--ely-text-muted)]">
                    Featured now
                  </p>
                  <span className="text-[11px] text-[var(--ely-text-muted)] transition group-hover:text-[var(--ely-text-secondary)]">
                    Open
                  </span>
                </div>
                <div className="p-3 pt-3">
                  <div className="overflow-hidden rounded-[18px] border border-[rgba(246,240,229,0.08)]">
                    <CoverArt
                      gradient={featured.gradient}
                      emoji={featured.emoji}
                      tag={featured.category}
                      className="h-44"
                    />
                  </div>
                  <div className="px-1 pb-2 pt-4">
                    <div className="flex items-center gap-2">
                      {featured.category ? <Badge tone="neutral">{featured.category}</Badge> : null}
                      {featured.meta ? <span className="text-[11px] text-[var(--ely-text-muted)]">{featured.meta}</span> : null}
                    </div>
                    <p className="mt-3 font-display text-xl leading-tight text-[var(--ely-text-primary)]">
                      {featured.title}
                    </p>
                  </div>
                </div>
              </Link>
            ) : (
              <div className="rounded-[24px] border border-[var(--ely-border-subtle)] bg-[rgba(246,240,229,0.03)] p-6 backdrop-blur-sm">
                <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--ely-text-muted)]">
                  A quiet beginning
                </p>
                <p className="mt-4 font-display text-2xl leading-tight text-[var(--ely-text-primary)]">
                  Your world is ready when you are.
                </p>
                <p className="mt-3 text-[14px] leading-relaxed text-[var(--ely-text-secondary)]">
                  Explore a room, open the studio, or simply take a moment in Sanctuary.
                </p>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
