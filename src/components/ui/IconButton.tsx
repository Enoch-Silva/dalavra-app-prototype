import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "plain" | "soft" | "surface" | "primary" | "ticket" | "danger";

const variants: Record<Variant, string> = {
  plain: "bg-transparent text-ink hover:bg-fill",
  soft: "bg-fill text-ink hover:brightness-95",
  surface: "bg-surface text-ink hover:bg-fill",
  primary: "bg-primary text-on-primary hover:brightness-110",
  ticket: "on-dark bg-ticket-fill text-ticket-ink hover:brightness-110",
  danger: "bg-transparent text-bad-ink hover:bg-bad-bg",
};

const cls = (variant: Variant, className?: string) =>
  cn(
    "relative inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] no-underline transition disabled:opacity-50",
    variants[variant],
    className,
  );

type Common = { label: string; variant?: Variant; children: ReactNode };

/** Botão só com ícone: 44 × 44 px no mínimo, sempre com nome acessível. */
export function IconButton({ label, variant = "plain", className, children, type = "button", ...props }: Common & Omit<ComponentProps<"button">, "aria-label">) {
  return (
    <button type={type} aria-label={label} title={label} className={cls(variant, className)} {...props}>
      {children}
    </button>
  );
}

export function IconLink({ label, variant = "plain", className, children, ...props }: Common & Omit<ComponentProps<typeof Link>, "aria-label">) {
  return (
    <Link aria-label={label} className={cls(variant, className)} {...props}>
      {children}
    </Link>
  );
}
