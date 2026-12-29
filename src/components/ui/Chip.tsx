import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = Omit<ComponentProps<"button">, "type"> & {
  pressed?: boolean;
  icon?: ReactNode;
  /** choice: dia, hora, município. filter: filtros das listas (barra escura quando ativo). */
  variant?: "choice" | "filter";
};

/** Opção que liga e desliga. 44 px de altura no mínimo. */
export function Chip({ pressed = false, icon, variant = "choice", className, children, ...props }: Props) {
  const filter = variant === "filter";
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-[14px] text-[13px] leading-[17px] transition-colors disabled:opacity-50",
        filter ? "px-4" : "px-3.5 font-semibold",
        filter && (pressed ? "bg-bar font-semibold text-bar-text" : "bg-surface font-medium text-ink2 hover:text-ink"),
        !filter && (pressed ? "bg-primary text-on-primary" : "bg-fill text-ink2 hover:text-ink"),
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}
