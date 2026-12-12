"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import Icon, { type IconName } from "@/components/ui/Icon";
import { AURI_OPEN_EVENT } from "@/components/sanctuary/AuriOrb";
import { blurUp, staggerContainer } from "@/lib/animations";

/**
 * SanctuaryPanel — "Sanctuary — A space for your inner world."
 *
 * The reference's right-side Sanctuary glass: five calm rooms, each a
 * real door into the quiet spaces. Private Auri opens her presence
 * directly. The UI almost disappears — soft rows, generous light.
 */

type Room = {
  icon: IconName;
  title: string;
  sub: string;
  href: string;
  /** Private Auri opens her presence, not a page */
  auri?: boolean;
  accent?: boolean;
};

const ROOMS: Room[] = [
  { icon: "book", title: "Journal", sub: "Write your thoughts", href: "/mirror" },
  { icon: "camera", title: "Memories", sub: "Relive your moments", href: "/photography" },
  // Mission 02 link repair: /mirror#mood was a dead anchor and Voice Notes
  // pointed back into /sanctuary for a feature that does not exist yet.
  // Mood now lands on the Atlas mood instruments (MoodWeather/MoodLab),
  // which are live. A real voice-notes feature remains an open product
  // decision (docs/vision/sanctuary-implementation-plan.md O-6).
  { icon: "sun", title: "Mood", sub: "Moods, in time", href: "/atlas" },
  { icon: "sparkles", title: "Private Auri", sub: "Just for you", href: "/within", auri: true, accent: true },
];

export default function SanctuaryPanel() {
  const openAuri = () => window.dispatchEvent(new Event(AURI_OPEN_EVENT));

  return (
    <section
      aria-label="Sanctuary"
      className="relative overflow-hidden rounded-[26px] border border-[var(--ely-border-subtle)] bg-[linear-gradient(180deg,rgba(246,240,229,0.05),rgba(246,240,229,0.022))] p-5 shadow-[0_18px_50px_rgba(0,0,0,0.2)] backdrop-blur-md"
    >
      {/* The garden light — sanctuary's own soft green through glass */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 45% at 80% 0%, rgba(167,139,250,0.16), transparent 65%), radial-gradient(ellipse 40% 35% at 20% 100%, rgba(216,199,161,0.07), transparent 70%)",
        }}
      />

      <div className="relative">
        <h2 className="font-display text-[17px] font-medium text-[var(--ely-text-primary)]">Sanctuary</h2>
        <p className="mt-0.5 text-[12px] text-[var(--ely-text-muted)]">A space for your inner world.</p>

        <motion.ul
          variants={staggerContainer(0.06, 0.05)}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.2 }}
          className="mt-4 flex flex-col gap-2"
        >
          {ROOMS.map((room) => {
            const inner = (
              <>
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-1 transition ${
                    room.accent
                      ? "text-white ring-white/40"
                      : "bg-[rgba(246,240,229,0.05)] text-[var(--ely-text-secondary)] ring-[var(--ely-border-subtle)] group-hover:bg-[rgba(246,240,229,0.09)] group-hover:text-[var(--ely-text-primary)]"
                  }`}
                  style={
                    room.accent
                      ? {
                          background:
                            "linear-gradient(135deg, rgba(139,125,235,0.95), rgba(108,92,220,0.85))",
                          boxShadow: "0 3px 12px rgba(120,100,230,0.4)",
                        }
                      : undefined
                  }
                >
                  <Icon name={room.icon} size={15} strokeWidth={1.8} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-[var(--ely-text-primary)]">
                    {room.title}
                  </span>
                  <span className="block truncate text-[11px] text-[var(--ely-text-muted)]">{room.sub}</span>
                </span>
                <Icon
                  name="chevronRight"
                  size={13}
                  className="shrink-0 text-[var(--ely-text-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--ely-text-secondary)]"
                />
              </>
            );

            return (
              <motion.li key={room.title} variants={blurUp}>
                {room.auri ? (
                  <button
                    type="button"
                    onClick={openAuri}
                    className="group flex w-full items-center gap-3 rounded-[18px] border border-[var(--ely-border-subtle)] bg-[rgba(246,240,229,0.03)] px-3 py-2.5 text-left transition hover:bg-[rgba(246,240,229,0.06)] hover:border-[var(--ely-border)]"
                  >
                    {inner}
                  </button>
                ) : (
                  <Link
                    href={room.href}
                    className="group flex items-center gap-3 rounded-[18px] border border-[var(--ely-border-subtle)] bg-[rgba(246,240,229,0.03)] px-3 py-2.5 transition hover:bg-[rgba(246,240,229,0.06)] hover:border-[var(--ely-border)]"
                  >
                    {inner}
                  </Link>
                )}
              </motion.li>
            );
          })}
        </motion.ul>
      </div>
    </section>
  );
}
