"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props<T extends string> = {
  label: string;
  /** null = nada escolhido ainda. */
  value: T | null;
  onChange: (value: T) => void;
  options: readonly { value: T; label: ReactNode; icon?: ReactNode }[];
  /** ticket: dentro do talão («Vou pagar com»). */
  tone?: "fill" | "ticket";
  disabled?: boolean;
  className?: string;
};

/** Seletor de uma opção entre poucas: aparência, forma de pagamento, filtros do painel. */
export function SegmentedControl<T extends string>({ label, value, onChange, options, tone = "fill", disabled, className }: Props<T>) {
  const ticket = tone === "ticket";
  return (
    <div role="group" aria-label={label} className={cn("flex gap-1 rounded-2xl p-1", ticket ? "on-dark bg-ticket-fill" : "bg-fill", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex min-h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-1 text-[13px] leading-[17px] transition-colors disabled:opacity-60",
              active ? "font-semibold" : "font-medium",
              // A opção escolhida dentro do talão fica branca nos dois temas (plano, secção 3).
              ticket ? (active ? "bg-white text-[#141E11]" : "text-ticket-ink") : active ? "bg-seg text-ink" : "text-ink3 hover:text-ink",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
