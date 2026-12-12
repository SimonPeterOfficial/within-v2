/**
 * WithIn design tokens — the TS side of the visual language.
 *
 * Class-level tokens (radius, blur, elevation, spacing) are declared in
 * `src/app/globals.css` inside `@theme`, which generates utilities such as
 * `rounded-card`, `blur-veil`, and `shadow-dock`. This module holds the
 * values that must be referenced from JavaScript (inline styles, variants).
 *
 * ELYSIAN (`elysian`) is the canonical semantic palette for Phase 1+.
 * Prefer CSS custom properties (`--ely-*` / `elysianVars`) in components;
 * use the HEX/RGBA object only when JS needs a concrete value.
 */

/** Brand palette — named pigment swatches (moods, legacy gradients). */
export const colors = {
  purple: "#a78bfa",
  violet: "#8b5cf6",
  indigo: "#6366f1",
  teal: "#2dd4bf",
  emerald: "#34d399",
  cyan: "#22d3ee",
  pink: "#ec4899",
  rose: "#f43f5e",
  amber: "#f59e0b",
} as const;

/**
 * ELYSIAN semantic tokens (Phase 1).
 * Mirrors `--ely-*` in `src/app/globals.css` — keep values in sync.
 */
export const elysian = {
  bg: {
    page: "#050408",
    elevated: "#0b0911",
  },
  surface: {
    deep: "rgba(9, 8, 15, 0.72)",
    soft: "rgba(246, 240, 229, 0.055)",
    clear: "rgba(246, 240, 229, 0.035)",
  },
  text: {
    primary: "#f6f0e5",
    secondary: "#c9c3b8",
    muted: "#8a8478",
  },
  accent: {
    violet: "#8b5cf6",
    indigo: "#6366f1",
    lilac: "#a78bfa",
  },
  border: {
    default: "rgba(246, 240, 229, 0.14)",
    subtle: "rgba(246, 240, 229, 0.08)",
    strong: "rgba(246, 240, 229, 0.24)",
  },
  shadow: {
    ambient: "0 24px 70px rgba(0, 0, 0, 0.28)",
    soft: "0 12px 40px rgba(0, 0, 0, 0.22)",
  },
  glow: {
    violet: "rgba(168, 85, 247, 0.25)",
    violetStrong: "rgba(168, 85, 247, 0.45)",
  },
  focusRing: "rgba(167, 139, 250, 0.72)",
  overlay: "rgba(5, 4, 8, 0.62)",
  status: {
    success: "#34d399",
    warning: "#f59e0b",
    danger: "#f43f5e",
  },
  rgb: {
    ivory: "246, 240, 229",
    violet: "139, 92, 246",
    indigo: "99, 102, 241",
    lilac: "167, 139, 250",
  },
} as const;

/**
 * CSS custom-property references for inline styles that should follow
 * the live token sheet (theme / scope overrides) instead of baked HEX.
 */
export const elysianVars = {
  bg: "var(--ely-bg)",
  bgElevated: "var(--ely-bg-elevated)",
  surfaceDeep: "var(--ely-surface-deep)",
  surfaceSoft: "var(--ely-surface-soft)",
  surfaceClear: "var(--ely-surface-clear)",
  textPrimary: "var(--ely-text-primary)",
  textSecondary: "var(--ely-text-secondary)",
  textMuted: "var(--ely-text-muted)",
  accentViolet: "var(--ely-accent-violet)",
  accentIndigo: "var(--ely-accent-indigo)",
  accentLilac: "var(--ely-accent-lilac)",
  border: "var(--ely-border)",
  borderSubtle: "var(--ely-border-subtle)",
  borderStrong: "var(--ely-border-strong)",
  shadowAmbient: "var(--ely-shadow-ambient)",
  focusRing: "var(--ely-focus-ring)",
  overlay: "var(--ely-overlay)",
  success: "var(--ely-success)",
  warning: "var(--ely-warning)",
  danger: "var(--ely-danger)",
} as const;

export type ElysianColorPath =
  | "bg.page"
  | "bg.elevated"
  | "text.primary"
  | "text.secondary"
  | "text.muted"
  | "accent.violet"
  | "accent.indigo"
  | "accent.lilac"
  | "status.success"
  | "status.warning"
  | "status.danger";

/** Controlled violet→indigo illumination — default brand sweep for ELYSIAN. */
const elysianGradient = `linear-gradient(135deg, ${elysian.accent.violet} 0%, ${elysian.accent.indigo} 100%)`;

/** Legacy purple→emerald sweep — kept for explicit opt-in only. */
const legacyBrandGradient = `linear-gradient(90deg, ${colors.purple} 0%, ${colors.emerald} 100%)`;

export const gradients = {
  /**
   * Default brand gradient — ELYSIAN violet → indigo.
   * (Previously purple → emerald; that lives on `brandLegacy`.)
   */
  brand: elysianGradient,
  /** @deprecated Prefer `brand` / `elysian`. Kept for explicit legacy call sites. */
  brandLegacy: legacyBrandGradient,
  /** Soft orb gradient for glowing cores (bottom-right) */
  orb: `linear-gradient(135deg, ${colors.purple} 0%, ${colors.emerald} 100%)`,
  /** Deep cinematic — violet to indigo */
  cinematic: `linear-gradient(135deg, ${colors.violet} 0%, ${colors.indigo} 100%)`,
  /** Quiet editorial — subtle purple wash */
  editorial: `linear-gradient(135deg, ${colors.violet} 0%, ${colors.purple} 50%, ${colors.teal} 100%)`,
  /** Teal warmth — for peaceful sections */
  calm: `linear-gradient(135deg, ${colors.teal} 0%, ${colors.emerald} 100%)`,
  /** ELYSIAN — controlled violet illumination over midnight (no green) */
  elysian: elysianGradient,
} as const;

export const ease: {
  /** Standard deceleration curve */
  standard: [number, number, number, number];
  /** Emphasized, spring-like deceleration */
  emphasized: [number, number, number, number];
  /** Slow cinematic ease */
  cinematic: [number, number, number, number];
} = {
  standard: [0.4, 0, 0.2, 1],
  emphasized: [0.16, 1, 0.3, 1],
  cinematic: [0.25, 0.1, 0.25, 1],
};

export const durations = {
  instant: 0.1,
  fast: 0.2,
  base: 0.4,
  slow: 0.7,
  cinematic: 1.2,
} as const;

/** Builds an rgba() string from the live mood color (alpha 0–1). */
export function moodGlow(alpha: number): string {
  return `rgba(var(--mood-rgb), ${alpha})`;
}

/** Builds an rgba() string from the ELYSIAN ivory triplet. */
export function elysianIvory(alpha: number): string {
  return `rgba(var(--ely-ivory-rgb), ${alpha})`;
}

/**
 * Mood-specific color mappings — when a mood is selected, these colors
 * guide the atmosphere engine. Each mood maps to a primary palette so
 * the whole universe shifts together. Mood remains content atmosphere,
 * not chrome accent.
 */
export const moodColors = {
  inspired: { primary: "#a78bfa", glow: "rgba(167,139,250,0.45)" },
  reflective: { primary: "#6366f1", glow: "rgba(99,102,241,0.45)" },
  peaceful: { primary: "#2dd4bf", glow: "rgba(45,212,191,0.45)" },
  lost: { primary: "#8b5cf6", glow: "rgba(139,92,246,0.45)" },
  hopeful: { primary: "#34d399", glow: "rgba(52,211,153,0.45)" },
  curious: { primary: "#22d3ee", glow: "rgba(34,211,238,0.45)" },
  motivated: { primary: "#f59e0b", glow: "rgba(245,158,11,0.45)" },
  calm: { primary: "#2dd4bf", glow: "rgba(45,212,191,0.4)" },
  nostalgic: { primary: "#ec4899", glow: "rgba(236,72,153,0.4)" },
  overwhelmed: { primary: "#6366f1", glow: "rgba(99,102,241,0.4)" },
} as const;

/** Typography recipes — the type system.
 * Headlines speak in the editorial display face (Fraunces) with generous
 * leading and tightened tracking; body copy stays in Geist. Every style in
 * the universe comes from here so headlines never drift between sections.
 * Consume via the <Text> primitive or directly.
 *
 * GEN 22 — the scale runs display → whisper with deliberate breathing
 * room between levels: fewer weights, wider measure, quieter labels.
 * Line-heights are tuned for comfortable reading at every size.
 * Tracking is tight on headlines, relaxed on labels, and natural on body.
 * The eyebrow carries the mood light at low opacity so hierarchy comes
 * from rhythm, not color saturation.
 */
export const typography = {
  /** Largest statement — the landing hero. Imposing but not dominant. */
  display:
    "font-display font-medium text-7xl leading-[0.94] tracking-[-0.04em] md:text-[5rem] lg:text-7xl",
  /** Page-level hero heading — present without shouting. */
  hero: "font-display font-medium text-5xl leading-[1.0] tracking-[-0.03em] md:text-[4rem] lg:text-5xl",
  /** Section headings — editorial, wide-set. */
  sectionTitle:
    "font-display font-semibold text-3xl leading-[1.08] tracking-[-0.02em] md:text-5xl",
  /** Sub-section headings — clear but subordinate. */
  subsection:
    "font-display font-medium text-2xl leading-[1.12] tracking-[-0.01em] md:text-3xl",
  /** Lead — intro text between headline and body. Readable, spacious. */
  lead: "font-sans text-lg leading-[1.6] tracking-[-0.01em] text-[rgba(var(--mood-rgb),0.88)] md:text-xl",
  /** Supportive subheadings — follows the world's ink, dark or crystal. */
  subtitle: "text-lg leading-relaxed text-ui-soft",
  /** Default body copy — comfortable measure, easy on the eyes. */
  body: "font-sans text-base leading-[1.7] tracking-[-0.005em] text-[rgba(var(--mood-rgb),0.92)]",
  /** Small auxiliary text — clear but never tiny. */
  caption:
    "font-sans text-sm leading-relaxed tracking-[0.01em] text-[rgba(var(--mood-rgb),0.7)]",
  /** Micro text — metadata, timestamps. Small but still legible. */
  micro:
    "font-sans text-xs leading-none tracking-[0.04em] text-[rgba(var(--mood-rgb),0.55)]",
  /** Uppercase kicker above titles — the mood-lit spine marker. */
  eyebrow:
    "font-sans text-[11px] font-semibold uppercase tracking-[0.4em] text-[rgba(var(--mood-rgb),0.8)]",
  /** Compact labels (chips, form labels). */
  label:
    "font-sans text-[11px] font-medium uppercase tracking-[0.2em] text-[rgba(var(--mood-rgb),0.8)]",
} as const;
