# WithIn — ELYSIAN Design System

Phase 1 foundation. This document describes **tokens that exist in the
repository today**, not a future wishlist.

Sources of truth:

| Layer | File |
|---|---|
| CSS custom properties + materials | `src/app/globals.css` (`:root` `--ely-*`, `@theme`) |
| TypeScript semantic values | `src/lib/design.ts` (`elysian`, `elysianVars`, `gradients`, `typography`) |
| Motion presets | `src/lib/animations.ts` + `durations` / `ease` in `design.ts` |

---

## Color philosophy

ELYSIAN is cinematic and quiet: **obsidian ground**, **midnight elevation**,
**warm ivory type**, and **controlled violet / indigo illumination**.

Accents are sparse. Emerald, teal, cyan, pink, and amber remain available for
moods and status — they are not default chrome. Rainbow gradients and
purple→green brand sweeps are not the ELYSIAN default.

---

## Semantic tokens (`--ely-*`)

### Backgrounds

| Token | Value | Role |
|---|---|---|
| `--ely-bg` | `#050408` | Primary page ground (obsidian) |
| `--ely-bg-elevated` | `#0b0911` | Secondary / midnight elevation |

Page `--background` / `--foreground` resolve to these on `:root`.

### Surfaces

| Token | Value | Role |
|---|---|---|
| `--ely-surface-clear` | `rgba(246, 240, 229, 0.035)` | Quiet glass |
| `--ely-surface-soft` | `rgba(246, 240, 229, 0.055)` | Soft glass / raised |
| `--ely-surface-deep` | `rgba(9, 8, 15, 0.72)` | Deep glass panels |

Material classes `material-crystal-clear`, `material-soft-glass`, and
`material-deep-glass` read these tokens.

### Typography colors

| Token | Value | Role |
|---|---|---|
| `--ely-text-primary` | `#f6f0e5` | Warm ivory — primary text |
| `--ely-text-secondary` | `#c9c3b8` | Supporting text |
| `--ely-text-muted` | `#8a8478` | Metadata / faint |

### Borders

| Token | Value |
|---|---|
| `--ely-border` | `rgba(246, 240, 229, 0.14)` |
| `--ely-border-subtle` | `rgba(246, 240, 229, 0.08)` |

### Accents

| Token | Value | Use |
|---|---|---|
| `--ely-accent-violet` | `#8b5cf6` | Primary accent |
| `--ely-accent-indigo` | `#6366f1` | Secondary accent |
| `--ely-accent-lilac` | `#a78bfa` | Soft highlight / focus kinship |

Default brand gradient (`gradients.brand` / `gradients.elysian`): violet → indigo.

### Focus, glow, shadow

| Token | Value |
|---|---|
| `--ely-focus-ring` | `rgba(167, 139, 250, 0.72)` |
| `--ely-glow-violet` | `rgba(168, 85, 247, 0.25)` |
| `--ely-glow-violet-strong` | `rgba(168, 85, 247, 0.45)` |
| `--ely-shadow-ambient` | `0 24px 70px rgba(0, 0, 0, 0.28)` |
| `--ely-shadow-soft` | `0 12px 40px rgba(0, 0, 0, 0.22)` |

`@theme` maps `--color-focus-ring` to `--ely-focus-ring`.

### Status (restrained)

| Token | Value | Role |
|---|---|---|
| `--ely-success` | `#34d399` | Success only |
| `--ely-warning` | `#f59e0b` | Warning only |
| `--ely-danger` | `#f43f5e` | Destructive only |

### RGB triplets (alpha composition)

`--ely-ivory-rgb`, `--ely-violet-rgb`, `--ely-indigo-rgb`, `--ely-lilac-rgb`.

Helper: `elysianIvory(alpha)` in `design.ts`.

---

## Legacy aliases (do not delete)

Existing markup still uses `--elysian-*`. These **must** continue to point at
`--ely-*`:

| Alias | Resolves to |
|---|---|
| `--elysian-bg` | `--ely-bg` |
| `--elysian-ink` | `--ely-text-primary` |
| `--elysian-ink-soft` | `--ely-text-secondary` |
| `--elysian-ink-faint` | `--ely-text-muted` |
| `--elysian-surface` | `--ely-surface-clear` |
| `--elysian-line` | `--ely-border-subtle` |
| `--elysian-glow` / `--elysian-glow-strong` | violet glows |
| `--elysian-glass-*` | surface / border tokens |

Shared accent aliases: `--within-violet`, `--within-indigo`, `--within-purple`,
`--within-ivory-rgb`, `--within-violet-rgb` also point at ELYSIAN where values match.

---

## Tailwind utilities (from `@theme`)

Examples: `bg-ely-bg`, `bg-ely-bg-elevated`, `text-ely-ink`, `text-ely-ink-soft`,
`text-ely-ink-muted`, `border-ely-border`, `text-ely-violet`, `text-ely-indigo`,
`text-ely-lilac`, `text-ely-success`, `shadow-ely-ambient`.

Prefer these or CSS variables over hardcoded HEX in new work.

---

## Typography hierarchy

Fonts (via `src/app/layout.tsx` + `next/font`):

- **Display:** Fraunces (`font-display`) — SIL OFL
- **Interface / body:** Geist (`font-sans`) — SIL OFL
- **Mono:** Geist Mono

Recipes live in `design.ts` → `typography` and the `<Text>` primitive:

| Role | Key |
|---|---|
| Landing display | `display` |
| Page hero | `hero` |
| Section title | `sectionTitle` |
| Subsection | `subsection` |
| Lead | `lead` |
| Body | `body` |
| Caption / micro / eyebrow / label | `caption`, `micro`, `eyebrow`, `label` |

---

## Surface hierarchy

1. **Page ground** — `--ely-bg`
2. **Elevated ground** — `--ely-bg-elevated`
3. **Clear / soft glass** — quiet panels and rails
4. **Deep glass** — primary interactive cards (`material-deep-glass`)
5. **Focus panel** — `material-crystal-focus` (composers, active work)
6. **Modal** — liquid L4 / modal radius (`rounded-modal`)

Glass should stay restrained; blur is material depth, not decoration.

---

## Accent usage

- Chrome, CTAs, focus: violet / indigo / lilac only.
- Mood engine (`--mood-rgb`, `moodColors`) may tint **content atmosphere**, not nav/button defaults.
- `gradients.brandLegacy` keeps the old purple→emerald sweep for explicit opt-in.
- Status colors are semantic only — never decorative fills.

---

## Focus and accessibility

- Visible focus: `--ely-focus-ring` / `focus-visible` styles in `globals.css`.
- Skip link remains in the root layout.
- Reduced motion: CSS blanket + `MotionConfig reducedMotion="user"` +
  `useReducedMotionSafe` for JS branches.
- Touch targets should stay ≥ 44px on primary controls.
- Contrast: ivory on `#050408` is the primary reading combination; secondary
  ivory on deep glass needs care when opacity drops.

---

## Motion principles

| Tier | Duration (`design.ts`) | Use |
|---|---|---|
| Instant / fast | 0.1–0.2s | Micro, controls |
| Base | 0.4s | Panels, reveals |
| Slow | 0.7s | Page-adjacent |
| Cinematic | 1.2s | Rare; **loader excluded from redesign** |

Presets: `src/lib/animations.ts`. Route transitions are owned by
`PortalTransition` only. The cinematic loader is a protected entrance system —
do not alter timing, skip, sound, or readiness in design-system work.

---

## TypeScript API (summary)

```ts
import {
  elysian,       // concrete HEX/RGBA
  elysianVars,   // var(--ely-*) strings for inline styles
  gradients,     // brand === elysian (violet→indigo)
  typography,
  durations,
  ease,
  elysianIvory,
} from "@/lib/design";
```

---

## Atmosphere ownership

One atmosphere per route, owned by `AppShell` (`src/components/layout/AppShell.tsx`):

| Prop | Scene | Used by |
|---|---|---|
| `atmosphere="world"` (default) | `WorldScape` + `AmbientLight` | Default rooms |
| `atmosphere="calm"` | the same scene, veiled | Sanctuary, Mirror, Messages |
| `atmosphere="dusk"` | `CrystalAtmosphere` only | Public landing (`/`) |

A page must not mount its own background layers on top of the shell's. The
landing selects `dusk`, so the painted scene is not mounted there at all; Home
relies on the shell's world instead of re-mounting `EnvironmentLayers` /
`AmbientLight`. This is what prevents competing backgrounds and duplicate
rendering.

### Route environments (Phase 2)

Every route declares one environment. Nothing mounts two background systems.

| Route | Frame | Environment |
|---|---|---|
| `/` | `AppShell` | `dusk` — `CrystalAtmosphere`, no painted scene |
| `/home` | `AppShell` | `dusk` — obsidian ELYSIAN ground (see atmosphere decision below) |
| `/studio` | `AppShell` | `world` (page no longer wraps the shell in a second `.crystal-world`) |
| `/sanctuary` | `AppShell` | `calm` (veiled world) |
| most rooms (`/discover`, `/profile`, `/atlas`, `/books`, `/music`, …) | `UniverseShell` | delegates to `AppShell` (`dusk` — obsidian ELYSIAN ground) |
| `/explore` | immersive room (no shell chrome) | `WorldEnvironment` scene over the `.crystal-world` surface |
| `/constellation`, `/journey` | immersive rooms (no shell chrome) | `.crystal-world` surface only |
| auth screens | `AuthSplitLayout` | `.crystal-world` + `WorldScape` (protected configuration) |

#### Atmosphere ownership decision

`AppShell` is the single atmosphere owner (`atmosphere="world" | "calm" | "dusk"`). A page must not mount its own background layers on top of the shell's.

- **`/home` remains `dusk`** (current implementation). The prior documentation described `/home` as `world` (light Crystal World), but the verified implementation uses `dusk`, matching the ELYSIAN obsidian ground and the landing page. Changing `/home` to `world` would require re-skinning every `/home` component for light ink and contradicts the ELYSIAN ground philosophy, so it is deliberately not done in Phase 01.
- **`UniverseShell` currently forces `atmosphere="dusk"`** for every route it frames. Routes that should be `calm` (e.g. Sanctuary) render `AppShell` directly rather than through `UniverseShell`. If a future phase wants per-route atmospheres through `UniverseShell`, add an optional `atmosphere` prop (default `dusk` to preserve current behavior) — do not change the default.

Rules for new work:

- `AppShell` or `UniverseShell` is the frame. Do not wrap it in another
  `.crystal-world` element or mount `WorldScape` / `AmbientLight` manually.
- Immersive rooms (no shell chrome) own exactly one scene and one surface class.
- Page roots use `overflow-x-clip`, never `overflow-hidden` — `overflow-hidden`
  creates a non-scrolling container and clips tall content on small screens.

### Legacy atmosphere components

| Component | Status |
|---|---|
| `effects/EnvironmentLayers` | **Unused** — no active import (verified). Kept for now; safe to delete in a later pass. |
| `within/crystal/WorldEnvironment` | Active — the `/explore` immersive scene only. |
| `within/WithinExperience` | **Unused** — no route imports it. |

---

## Crystal World ink (Phase 2 migration)

The Crystal World keeps its own light identity while speaking the same token
vocabulary. Ink that was hardcoded now resolves per scope:

| Role | Old value | Token utility |
|---|---|---|
| Primary ink | `#232136` | `text-ui-ink` / `bg-ui-ink` / `border-ui-ink` / `ring-ui-ink` |
| Supporting ink | `#5f5e74` | `text-ui-soft` |
| Faint ink | `#8b8aa0` | `text-ui-faint` / `placeholder-ui-faint` |

`--ui-*` is redefined by `.crystal-world` (dark ink on light crystal) and by
`.elysian-app > .crystal-world` (ivory ink on obsidian), so one component reads
correctly in both worlds. Auth screens were intentionally left unchanged
(protected surface). `#6f6e88` remains: it sits between `--ui-ink-soft` and
`--ui-ink-faint` and has no exact token yet — do not map it by guesswork.

---

## Token synchronization check

```bash
npm run check:tokens
```

Compares every `elysian` value in `src/lib/design.ts` with its `--ely-*`
declaration in `src/app/globals.css` (25 pairs, whitespace/case-insensitive) and
fails on a mismatch, a missing CSS variable, or a new `--ely-*` token with no
TypeScript counterpart. Run it after editing either file.

---

## Out of scope for Phase 1

- Rewriting every component to ELYSIAN classes
- Redesigning Home / Discover / auth chrome
- Changing the cinematic loader
- Deleting orphaned landing components
