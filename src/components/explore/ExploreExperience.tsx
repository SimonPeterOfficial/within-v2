"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useReducedMotionSafe } from "@/lib/useReducedMotionSafe";
import { useEnvironment } from "@/lib/environment";
import {
  explore,
  takeMeSomewhere,
  unexpectedDoor,
  addToJourney,
  reasonLabel,
  createExploreContext,
  type ExploreItem,
  type ExploreContext,
  type ExploreResult,
} from "@/lib/explore";
import { getThread, getAnotherDoor, type ThreadConnection } from "@/lib/explore/thread";
import { fireRipple } from "@/lib/ripple";
import CrystalAtmosphere from "@/components/effects/CrystalAtmosphere";
import StarField from "@/components/sanctuary/StarField";
import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import GradientText from "@/components/ui/GradientText";
import { blurUp, staggerContainer } from "@/lib/animations";
import HiddenDoor from "@/components/explore/HiddenDoor";
import FilterRail, { type FilterOption } from "@/components/ui/FilterRail";
import { GlowTrailCard } from "@/components/ui/GlowTrail";
import { recordExplorationDepth } from "@/lib/universe/state";
import { saveScroll } from "@/lib/scrollMemory";

/* ── Filter options for the Explore feed ───────────────────────────── */

const EXPLORE_FILTERS: FilterOption[] = [
  { id: "original", label: "Originals", icon: "🎬" },
  { id: "book", label: "Books", icon: "📚" },
  { id: "music", label: "Music", icon: "🎧" },
  { id: "photo", label: "Photography", icon: "📷" },
  { id: "creator", label: "Creators", icon: "✨" },
  { id: "community", label: "Communities", icon: "🤝" },
];

/* ── Discovery card ──────────────────────────────────────────────────── */

function DiscoveryCard({
  item,
  onSelect,
}: {
  item: ExploreItem;
  onSelect: (item: ExploreItem) => void;
}) {
  const [showThread, setShowThread] = useState(false);
  const thread = getThread(item.type, item.id).slice(0, 3);

  return (
    <motion.div variants={blurUp} className="group">
      <button
        type="button"
        onClick={(e) => { fireRipple(e); onSelect(item); }}
        className="w-full text-left"
      >
        <GlowTrailCard className="crystal-soft crystal-edge depth-medium crystal-press rounded-3xl p-5">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[rgba(246,240,229,0.16)] to-transparent"
          />

          {item.cover && (
            <div
              className={`mb-4 flex h-20 w-full items-center justify-center rounded-xl bg-gradient-to-br ${item.cover.gradient} text-3xl`}
            >
              {item.cover.emoji}
            </div>
          )}

          <div className="mb-2 flex items-center gap-2">
            <span className="rounded-full bg-[rgba(246,240,229,0.06)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ely-text-muted)]">
              {item.type}
            </span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
              item.serendipity === "relevant"
                ? "bg-[rgba(167,139,250,0.12)] text-[var(--ely-accent-lilac)]"
                : item.serendipity === "adjacent"
                ? "bg-[rgba(96,165,250,0.10)] text-[rgba(147,197,253,0.9)]"
                : "bg-[rgba(216,180,254,0.10)] text-[rgba(216,180,254,0.9)]"
            }`}>
              {item.serendipity === "relevant" ? "For you" : item.serendipity === "adjacent" ? "Nearby" : "Surprise"}
            </span>
          </div>

          <h3 className="font-display text-lg font-medium leading-tight tracking-[-0.01em] text-white/90 group-hover:text-white">
            {item.title}
          </h3>
          <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--ely-text-secondary)] line-clamp-2">
            {item.description}
          </p>
          <p className="mt-3 text-[11px] font-medium text-[var(--ely-accent-lilac)]/80">
            {reasonLabel(item.reason)}
          </p>
          <div className="mt-3 flex items-center gap-1.5 text-[12px] text-[var(--ely-text-muted)] group-hover:text-[var(--ely-text-primary)] transition-colors">
            <span>Explore</span>
            <Icon name="forward" size={10} />
          </div>
        </GlowTrailCard>
      </button>

      {/* Thread connections */}
      {thread.length > 0 && (
        <div className="mt-2">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setShowThread(!showThread); }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[11px] text-[var(--ely-text-muted)] transition-colors hover:bg-[rgba(246,240,229,0.04)] hover:text-[var(--ely-text-secondary)]"
          >
            <span className="text-[var(--ely-accent-lilac)]/70">🧵</span>
            <span>{showThread ? "Hide thread" : "Follow the thread"}</span>
            <Icon name={showThread ? "refresh" : "forward"} size={8} />
          </button>

          <AnimatePresence>
            {showThread && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="space-y-1.5 pt-1">
                  {thread.map((conn) => (
                    <ThreadLinkMini key={conn.id} connection={conn} />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}

/* ── Mini thread link ─────────────────────────────────────────────────── */

function ThreadLinkMini({ connection }: { connection: ThreadConnection }) {
  return (
    <a
      href={connection.destination}
      className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-[11px] text-[var(--ely-text-muted)] transition-colors hover:bg-[rgba(246,240,229,0.04)] hover:text-[var(--ely-text-secondary)]"
    >
      {connection.cover && (
        <span className="text-sm">{connection.cover.emoji}</span>
      )}
      <span className="truncate">{connection.label}</span>
      <span className="ml-auto text-[10px] text-[var(--ely-text-muted)]">{connection.reason}</span>
    </a>
  );
}

/* ── Take me somewhere button ────────────────────────────────────────── */

function TakeMeSomewhere({ onDiscover }: { onDiscover: (result: ExploreResult) => void }) {
  const prefersReducedMotion = useReducedMotionSafe();
  const [loading, setLoading] = useState(false);
  const [whisper, setWhisper] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleTap = useCallback(
    (e?: React.MouseEvent) => {
      if (e) fireRipple(e);
      setLoading(true);

      const delay = prefersReducedMotion ? 200 : 600;
      timerRef.current = setTimeout(() => {
        const ctx = createExploreContext();
        const result = takeMeSomewhere(ctx);
        setWhisper(result.auriSuggestion ?? null);
        onDiscover(result);
        setLoading(false);
        setTimeout(() => setWhisper(null), 3000);
      }, delay);
    },
    [onDiscover, prefersReducedMotion]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div className="relative flex flex-col items-center">
      <motion.div
        whileHover={prefersReducedMotion ? undefined : { scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
      >
        <Button
          onClick={handleTap}
          variant="gradient"
          size="xl"
          disabled={loading}
          className="shadow-brand-cta"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <Icon name="loader" size={16} className="animate-spin" />
              Wandering…
            </span>
          ) : (
            "Take me somewhere"
          )}
        </Button>
      </motion.div>

      <AnimatePresence>
        {whisper && (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-3 text-[13px] italic text-[var(--ely-text-muted)]"
          >
            {whisper}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Main experience ─────────────────────────────────────────────────── */

export default function ExploreExperience() {
  const { moodId } = useEnvironment();
  const [context, setContext] = useState<ExploreContext>(() =>
    createExploreContext({ mood: moodId })
  );
  const [allItems, setAllItems] = useState<ExploreItem[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [doorShown, setDoorShown] = useState(false);
  const [anotherDoor, setAnotherDoor] = useState<ThreadConnection | null>(null);
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const initialLoadDone = useRef(false);

  // Initial exploration
  useEffect(() => {
    if (initialLoadDone.current) return;
    initialLoadDone.current = true;
    const ctx = createExploreContext({ mood: moodId });
    const result = explore(ctx);
    setContext(ctx);
    setAllItems(result.items);
    setHasMore(result.hasMore);
  }, [moodId]);

  const loadMore = useCallback(() => {
    const seen = allItems.map((item) => item.id);
    const nextCtx = { ...context, seen, depth: context.depth + 1 };
    const result = explore(nextCtx);

    // Check for unexpected door
    if (!doorShown) {
      const door = unexpectedDoor(nextCtx);
      if (door) {
        result.items.push(...door.items);
        result.auriSuggestion = door.auriSuggestion;
        setDoorShown(true);
      }
    }

    // Show "Another Door" after 3+ explorations
    if (nextCtx.depth >= 3 && !anotherDoor) {
      setAnotherDoor(getAnotherDoor());
    }

    setContext(nextCtx);
    setAllItems((prev) => [...prev, ...result.items]);
    setHasMore(result.hasMore);
  }, [context, allItems, doorShown, anotherDoor]);

  // Record exploration depth for the universe state
  useEffect(() => {
    recordExplorationDepth(context.depth);
  }, [context.depth]);

  // Infinite scroll
  useEffect(() => {
    if (!hasMore) return;
    const el = loadMoreRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: "200px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, allItems.length, loadMore]);

  const handleTakeMeSomewhere = useCallback((result: ExploreResult) => {
    if (result.items.length > 0) {
      const item = result.items[0];
      addToJourney({
        id: item.id,
        title: item.title,
        type: item.type,
        destination: item.destination,
        reason: reasonLabel(item.reason),
        parentId: null,
        cover: item.cover,
      });

      setAllItems((prev) => [item, ...prev]);
      setContext((prev) => ({
        ...prev,
        seen: [...prev.seen, item.id],
        depth: prev.depth + 1,
      }));
    }
  }, []);

  const handleSelect = useCallback((item: ExploreItem) => {
    // Save scroll position before navigating to content
    saveScroll("/explore");
    addToJourney({
      id: item.id,
      title: item.title,
      type: item.type,
      destination: item.destination,
      reason: reasonLabel(item.reason),
      parentId: null,
      cover: item.cover,
    });
  }, []);

  return (
    <div className="crystal-world elysian-app relative min-h-screen overflow-x-clip text-[var(--ely-text-primary)]" data-atmosphere="dusk">
      <CrystalAtmosphere />

      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(0,0,0,0.7)_100%)]"
      />

      <div className="relative z-10 mx-auto max-w-2xl px-6 py-24">
        {/* Header */}
        <motion.div
          variants={staggerContainer(0.15, 0.1)}
          initial="hidden"
          animate="show"
          className="mb-16 text-center"
        >
          <motion.div variants={blurUp} className="mb-8">
            <StarField count={20} seed={42} />
          </motion.div>

          <motion.p variants={blurUp} className="text-[11px] font-semibold uppercase tracking-[0.5em] text-[rgba(167,139,250,0.78)]">
            WithIn
          </motion.p>
          <motion.h1 variants={blurUp} className="mt-5 font-display text-4xl font-medium leading-[1.04] tracking-[-0.02em] md:text-5xl">
            Where do you want to{" "}
            <GradientText className="italic">go</GradientText>?
          </motion.h1>
          <motion.p variants={blurUp} className="mt-4 text-[15px] leading-relaxed text-[var(--ely-text-secondary)]">
            There&apos;s no end here. Only doors.
          </motion.p>
        </motion.div>

        {/* Filter rail */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.5 }}
          className="mb-12"
        >
          <FilterRail
            options={EXPLORE_FILTERS}
            active={activeFilters}
            onChange={setActiveFilters}
          />
        </motion.div>

        {/* Take me somewhere */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.6 }}
          className="mb-16 flex justify-center"
        >
          <TakeMeSomewhere onDiscover={handleTakeMeSomewhere} />
        </motion.div>

        {/* Another Door prompt */}
        <AnimatePresence>
          {anotherDoor && (
            <div className="mb-8">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-3 rounded-xl border border-[var(--ely-border-subtle)] bg-[rgba(246,240,229,0.03)] p-4"
              >
                <div className="relative">
                  <div className="absolute inset-0 rounded-full bg-[rgba(139,92,246,0.18)] blur-xl" />
                  <div className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[var(--ely-border-subtle)] bg-[rgba(246,240,229,0.04)]">
                    <span className="text-lg">🚪</span>
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-medium text-white/70">Another door</p>
                  <p className="text-[11px] text-[var(--ely-text-muted)] truncate">{anotherDoor.reason}</p>
                </div>
                <a
                  href={anotherDoor.destination}
                  onClick={() => {
                    fireRipple(new MouseEvent("click"));
                    addToJourney({
                      id: anotherDoor.id,
                      title: anotherDoor.label,
                      type: anotherDoor.type,
                      destination: anotherDoor.destination,
                      reason: anotherDoor.reason,
                      parentId: null,
                      cover: anotherDoor.cover,
                    });
                    setAnotherDoor(null);
                  }}
                  className="shrink-0 rounded-full border border-[var(--ely-border-subtle)] bg-[rgba(246,240,229,0.04)] px-3 py-1.5 text-[11px] font-medium text-[var(--ely-text-secondary)] transition-all duration-300 hover:border-[var(--ely-border)] hover:bg-[rgba(246,240,229,0.07)] hover:text-[var(--ely-text-primary)]"
                >
                  Go →
                </a>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Discovery feed — organic, filtered */}
        <motion.div
          variants={staggerContainer(0.06, 0.3)}
          initial="hidden"
          animate="show"
          className="space-y-5"
        >
          {allItems
            .filter((item) => activeFilters.length === 0 || activeFilters.includes(item.type))
            .map((item) => (
              <DiscoveryCard
                key={item.id}
                item={item}
                onSelect={handleSelect}
              />
            ))}

          {/* Empty filtered state */}
          {activeFilters.length > 0 &&
            allItems.filter((item) => activeFilters.includes(item.type)).length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-20 text-center"
            >
              <p className="text-[13px] text-[var(--ely-text-muted)]">
                Nothing here yet. Try a different path.
              </p>
              <button
                type="button"
                onClick={() => setActiveFilters([])}
                className="mt-3 text-[12px] text-[var(--ely-accent-lilac)]/80 hover:text-[var(--ely-accent-lilac)] transition-colors"
              >
                Show everything
              </button>
            </motion.div>
          )}
        </motion.div>

        {/* Infinite scroll sentinel */}
        {hasMore && (
          <div ref={loadMoreRef} className="mt-12 flex justify-center py-8">
            <motion.div
              animate={{ opacity: [0.3, 0.7, 0.3] }}
              transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              className="text-[13px] text-[var(--ely-text-muted)]"
            >
              There&apos;s more…
            </motion.div>
          </div>
        )}

        {/* End cap */}
        {!hasMore && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-16 text-center">
            <p className="text-[13px] italic text-[var(--ely-text-muted)]">
              You&apos;ve wandered far. Take a breath.
            </p>
            {/* Hidden door — appears at the end of exploration */}
            <div className="mt-8 flex justify-center">
              <HiddenDoor
                destination="/between"
                label="There is more"
                variant="portal"
                contentType="reflection"
                reason="You found the space between."
                cooldownMs={60 * 60 * 1000}
              />
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
