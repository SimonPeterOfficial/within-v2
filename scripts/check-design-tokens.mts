#!/usr/bin/env tsx
/**
 * ELYSIAN token synchronization check.
 *
 * `src/lib/design.ts` (`elysian`) and `src/app/globals.css` (`--ely-*`) are two
 * views of one palette: TypeScript needs concrete values for inline styles,
 * CSS needs custom properties for scoping and Tailwind utilities. This check
 * fails when those views drift.
 *
 * It is intentionally small: a table of pairs, one regex over the stylesheet,
 * and a readable diff. No framework, no extra dependencies (tsx is already
 * used by the test scripts).
 *
 *   npm run check:tokens
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { elysian } from "../src/lib/design.ts";

const here = dirname(fileURLToPath(import.meta.url));
const cssPath = resolve(here, "../src/app/globals.css");

/** label → [TS value, CSS variable]. Every --ely-* token must appear here. */
const pairs: Array<[string, string, string]> = [
  ["bg.page", elysian.bg.page, "bg"],
  ["bg.elevated", elysian.bg.elevated, "bg-elevated"],
  ["surface.deep", elysian.surface.deep, "surface-deep"],
  ["surface.soft", elysian.surface.soft, "surface-soft"],
  ["surface.clear", elysian.surface.clear, "surface-clear"],
  ["text.primary", elysian.text.primary, "text-primary"],
  ["text.secondary", elysian.text.secondary, "text-secondary"],
  ["text.muted", elysian.text.muted, "text-muted"],
  ["accent.violet", elysian.accent.violet, "accent-violet"],
  ["accent.indigo", elysian.accent.indigo, "accent-indigo"],
  ["accent.lilac", elysian.accent.lilac, "accent-lilac"],
  ["border.default", elysian.border.default, "border"],
  ["border.subtle", elysian.border.subtle, "border-subtle"],
  ["border.strong", elysian.border.strong, "border-strong"],
  ["overlay", elysian.overlay, "overlay"],
  ["shadow.ambient", elysian.shadow.ambient, "shadow-ambient"],
  ["shadow.soft", elysian.shadow.soft, "shadow-soft"],
  ["glow.violet", elysian.glow.violet, "glow-violet"],
  ["glow.violetStrong", elysian.glow.violetStrong, "glow-violet-strong"],
  ["focusRing", elysian.focusRing, "focus-ring"],
  ["status.success", elysian.status.success, "success"],
  ["status.warning", elysian.status.warning, "warning"],
  ["status.danger", elysian.status.danger, "danger"],
  ["rgb.ivory", elysian.rgb.ivory, "ivory-rgb"],
  ["rgb.violet", elysian.rgb.violet, "violet-rgb"],
  ["rgb.indigo", elysian.rgb.indigo, "indigo-rgb"],
  ["rgb.lilac", elysian.rgb.lilac, "lilac-rgb"],
];

/** Whitespace and case are not meaningful in CSS colour values. */
const normalize = (value: string) => value.replace(/\s+/g, "").toLowerCase();

const css = readFileSync(cssPath, "utf8");
const cssTokens = new Map<string, string>();
for (const match of css.matchAll(/--ely-([\w-]+)\s*:\s*([^;]+);/g)) {
  // Later declarations win, matching the cascade.
  cssTokens.set(match[1], match[2].trim());
}

const problems: string[] = [];

for (const [label, tsValue, cssName] of pairs) {
  const cssValue = cssTokens.get(cssName);
  if (cssValue === undefined) {
    problems.push(`--ely-${cssName} is used by design.ts (${label}) but is not declared in globals.css`);
    continue;
  }
  if (normalize(tsValue) !== normalize(cssValue)) {
    problems.push(
      `${label}\n    design.ts: ${tsValue}\n    globals.css --ely-${cssName}: ${cssValue}`,
    );
  }
}

const mapped = new Set(pairs.map(([, , cssName]) => cssName));
for (const cssName of cssTokens.keys()) {
  if (!mapped.has(cssName)) {
    problems.push(`--ely-${cssName} is declared in globals.css but has no design.ts counterpart in this check`);
  }
}

if (problems.length > 0) {
  console.error(`\n❌ ELYSIAN tokens have drifted (${problems.length} problem${problems.length === 1 ? "" : "s"}):\n`);
  for (const problem of problems) console.error(`   • ${problem}`);
  console.error("\nDeclare shared values once in design.ts and mirror them in :root.\n");
  process.exit(1);
}

console.log(`✅ ELYSIAN tokens in sync — ${pairs.length} pairs checked.`);
