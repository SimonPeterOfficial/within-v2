import Sidebar, { type SidebarItem } from "@/components/layout/Sidebar";
import BottomNav from "@/components/layout/BottomNav";
import CommandPalette from "@/components/layout/CommandPalette";
import WorldTransition from "@/components/within/crystal/WorldTransition";
import ThreadObserver from "@/components/universe/ThreadObserver";
import AuriGuide from "@/components/universe/AuriGuide";
import WorldScape from "@/components/effects/WorldScape";
import AmbientLight from "@/components/effects/AmbientLight";
import CrystalAtmosphere from "@/components/effects/CrystalAtmosphere";
import AuriContextualPresence from "@/components/auri/AuriContextualPresence";

/** Re-exported so shell consumers can type their nav items in one import. */
export type { SidebarItem } from "@/components/layout/Sidebar";

type AppShellProps = {
  items: SidebarItem[];
  children: React.ReactNode;
  /**
   * The atmosphere is owned here so a page never paints its own background
   * on top of the shell's.
   * - "world" — the painted Crystal World (default rooms)
   * - "calm"  — the same world, veiled for quiet rooms
   * - "dusk"  — the obsidian ELYSIAN environment (public landing); the
   *             painted WorldScape is not mounted at all
   */
  atmosphere?: "world" | "calm" | "dusk";
};

/**
 * The application shell of the Crystal World.
 *
 * One painted world rendered behind everything — the floating-city
 * environment the interface reveals through liquid glass. Navigation
 * floats inside the atmosphere. `atmosphere="calm"` softens the world
 * for the quiet rooms (Sanctuary, Mirror, Messages).
 *
 * WorldScape is the hand-built SVG scene; AmbientLight adds living
 * luminance. The world is visible immediately — the interface exists
 * INSIDE it, not on top of it. `atmosphere="dusk"` swaps the painted
 * scene for the obsidian ELYSIAN atmosphere instead of stacking both.
 */
export default function AppShell({ items, children, atmosphere = "world" }: AppShellProps) {
  const calm = atmosphere === "calm";
  const dusk = atmosphere === "dusk";
  return (
    <div
      className={`${calm ? "crystal-world-calm" : "crystal-world"} ${dusk ? "elysian-app" : ""} relative min-h-screen`}
      data-atmosphere={atmosphere}
    >
      {dusk ? (
        <CrystalAtmosphere />
      ) : (
        <>
          <WorldScape />
          <AmbientLight />
        </>
      )}
      <EnvironmentFade calm={calm} />
      <WorldTransition />
      <Sidebar items={items} />
      <BottomNav />
      <CommandPalette />
      <ThreadObserver />
      <AuriGuide />
      <AuriContextualPresence />
      <div className="relative z-10 pb-20 lg:pb-0 lg:pl-[228px]">
        <main id="main">{children}</main>
      </div>
    </div>
  );
}

/**
 * The calm rooms quiet the world — the scene recedes so presence and
 * speech can hold the room. Implemented with a soft white veil rather
 * than unmounting the world, so the atmosphere never disappears.
 */
function EnvironmentFade({ calm }: { calm: boolean }) {
  if (!calm) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[1] bg-white/40 backdrop-blur-[2px]"
    />
  );
}
