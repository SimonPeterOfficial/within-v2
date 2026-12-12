import AppShell from "@/components/layout/AppShell";
import AuriOrb from "@/components/sanctuary/AuriOrb";
import { UNIVERSE_NAV } from "@/lib/navigation";
import type { MeshPreset } from "@/components/effects/MeshGradient";

type UniverseShellProps = {
  children: React.ReactNode;
  /** Preset kept for API compatibility — maps to the calm/cosmos atmosphere */
  preset?: MeshPreset;
  /** Override nav items (rarely needed — pages usually ride the universe nav) */
  nav?: typeof UNIVERSE_NAV;
  /** World personality class — gives each world its own atmosphere */
  worldClass?: string;
};

/**
 * The universe shell — the frame every corner of WithIn shares.
 *
 * ULTRA GEN 10: the old stacked DepthLayers are replaced by the single
 * WithinEnvironment — one coherent atmospheric world that every page
 * floats inside. The `preset` prop is preserved so existing pages keep
 * compiling; sanctuary/photography presets calm the room.
 *
 * FINAL VISION: each world has its own personality class that subtly
 * shifts the atmosphere. The world is visible behind the interface —
 * the interface exists INSIDE it, not on top of it.
 */
export default function UniverseShell({ children, preset: _preset = "sanctuary", nav = UNIVERSE_NAV, worldClass = "" }: UniverseShellProps) {
  // ELYSIAN Phase 1B: dusk atmosphere for universe destinations. AppShell owns atmosphere.
  return (
    <div className={`relative min-h-screen overflow-x-clip ${worldClass}`}>
      <AppShell items={nav} atmosphere="dusk">
        {children}
      </AppShell>
      <AuriOrb />
    </div>
  );
}
