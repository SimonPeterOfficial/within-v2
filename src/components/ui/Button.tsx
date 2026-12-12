import { clsx } from "clsx";
import Link from "next/link";
import { gradients } from "@/lib/design";

type ButtonVariant = "primary" | "gradient" | "elysian" | "outline" | "ghost" | "light";
type ButtonSize = "sm" | "md" | "lg" | "xl";

type ButtonProps = {
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Renders an anchor — internal routes get a next/link for fast navigation */
  href?: string;
  target?: string;
  rel?: string;
  type?: "button" | "submit";
  className?: string;
  onClick?: (event?: React.MouseEvent) => void;
  ariaLabel?: string;
  disabled?: boolean;
  /** When true, the button shows a loading state and cannot be activated. */
  loading?: boolean;
};

const sizes: Record<ButtonSize, string> = {
  sm: "px-5 py-2 text-xs",
  md: "px-7 py-3 text-sm",
  lg: "px-8 py-3.5 text-sm",
  xl: "px-9 py-4 text-sm"
};

const variants: Record<ButtonVariant, string> = {
  primary:
    "btn-tactile bg-[rgba(var(--mood-rgb),1)] text-white font-bold hover:shadow-[0_0_32px_rgba(var(--mood-rgb),0.35)] focus-visible:ring-2 focus-visible:ring-[rgba(var(--mood-rgb),0.6)] focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  gradient:
    "btn-tactile text-white font-bold hover:shadow-[0_0_36px_rgba(var(--mood-rgb),0.3)] focus-visible:ring-2 focus-visible:ring-[rgba(var(--mood-rgb),0.6)] focus-visible:ring-offset-2 focus-visible:ring-offset-black",
  elysian:
    "btn-tactile text-[var(--ely-text-primary)] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.18)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_0_36px_var(--ely-glow-violet)] focus-visible:ring-2 focus-visible:ring-[var(--ely-focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ely-bg)]",
  outline:
    "btn-tactile border border-ui-line bg-ui-surface text-ui-ink font-semibold backdrop-blur-sm hover:border-ui-line hover:bg-ui-raised focus-visible:ring-2 focus-visible:ring-[var(--ely-focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent",
  ghost: "text-ui-faint font-semibold hover:text-ui-ink hover:bg-ui-surface focus-visible:ring-2 focus-visible:ring-[var(--ely-focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-transparent",
  light: "btn-tactile bg-white text-ui-ink font-semibold hover:shadow-[0_4px_20px_rgba(var(--mood-rgb),0.12)] focus-visible:ring-2 focus-visible:ring-[var(--ely-focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-black",
};

/** Variants painted with a gradient rather than a flat surface. */
const gradientBackgrounds: Partial<Record<ButtonVariant, string>> = {
  gradient: gradients.brand,
  elysian: gradients.elysian
};

/**
 * One button language for the whole universe.
 * `primary` glows with the live mood, `gradient` is the brand sweep,
 * `elysian` is the controlled violet CTA of the ELYSIAN surfaces,
 * `outline`/`ghost` stay quiet and elegant, and `light` is the bright pill.
 */
export default function Button({
  children,
  variant = "primary",
  size = "md",
  href,
  target,
  rel,
  type = "button",
  className = "",
  onClick,
  ariaLabel,
  disabled = false,
  loading = false
}: ButtonProps) {
  const backgroundImage = gradientBackgrounds[variant];
  const isDisabled = disabled || loading;
  const classes = clsx(
    "inline-flex select-none items-center justify-center rounded-full transition-all duration-200 ease-out active:scale-[0.97] hover:scale-[1.015]",
    sizes[size],
    variants[variant],
    isDisabled && "pointer-events-none opacity-50",
    className
  );
  const style = backgroundImage ? { backgroundImage } : undefined;

  if (href) {
    // A disabled link must not be focusable or navigable, so it becomes a span.
    if (isDisabled) {
      return (
        <span className={classes} style={style} aria-disabled="true">
          {children}
        </span>
      );
    }

    const shared = {
      "aria-label": ariaLabel,
      onClick,
      className: classes,
      style,
      target,
      rel
    } as const;

    return href.startsWith("/") ? (
      <Link href={href} {...shared}>
        {children}
      </Link>
    ) : (
      <a href={href} {...shared}>
        {children}
      </a>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-disabled={isDisabled}
      disabled={isDisabled}
      className={classes}
      style={style}
    >
      {children}
    </button>
  );
}
