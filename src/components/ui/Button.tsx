import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "soft" | "surface" | "sprout" | "ticket" | "bar" | "ghost" | "danger-text" | "danger";
export type ButtonSize = "lg" | "md" | "sm" | "xs";

const base =
  "inline-flex items-center justify-center gap-2 rounded-2xl text-[14px] font-semibold no-underline transition " +
  "disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 select-none";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary hover:brightness-110",
  soft: "bg-fill text-ink hover:brightness-95",
  surface: "bg-surface text-ink hover:bg-fill",
  sprout: "on-dark bg-sprout text-on-sprout hover:brightness-110",
  ticket: "on-dark bg-ticket-fill text-ticket-ink hover:brightness-110",
  bar: "on-dark bg-bar text-bar-text hover:brightness-125",
  ghost: "bg-transparent text-link hover:underline",
  "danger-text": "bg-transparent text-bad-ink hover:underline",
  danger: "bg-bad-bg text-bad-ink hover:brightness-95",
};

const sizes: Record<ButtonSize, string> = {
  lg: "min-h-[54px] px-[18px]",
  md: "min-h-12 px-[18px]",
  sm: "min-h-11 px-4 text-[13px]",
  xs: "min-h-11 px-3 text-[12px]",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", block = false, className?: string) {
  return cn(base, variants[variant], sizes[size], block && "flex w-full", className);
}

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  /** Mostra um indicador e desativa o botão. */
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
};

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent", className)}
    />
  );
}

export function Button({
  variant,
  size,
  block,
  loading,
  icon,
  iconRight,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: CommonProps & ComponentProps<"button">) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, block, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  block,
  icon,
  iconRight,
  className,
  children,
  ...props
}: Omit<CommonProps, "loading"> & ComponentProps<typeof Link>) {
  return (
    <Link className={buttonClass(variant, size, block, className)} {...props}>
      {icon}
      {children}
      {iconRight}
    </Link>
  );
}
