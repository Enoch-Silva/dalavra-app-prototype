"use client";

import { Minus, Plus } from "lucide-react";
import { formatQty, type ProductUnit } from "@/lib/format";
import { cn } from "@/lib/cn";

type Props = {
  value: number;
  onChange: (value: number) => void;
  unit: ProductUnit;
  /** Nome do produto, para o rótulo acessível do grupo. */
  name: string;
  min?: number;
  max?: number;
  /** bar: dentro da barra escura do produto (02, w02). */
  tone?: "fill" | "bar";
  className?: string;
};

/** − 2 kg + (design 02, 03). Só inteiros (decisão 8). */
export function QtyStepper({ value, onChange, unit, name, min = 1, max = Infinity, tone = "fill", className }: Props) {
  const bar = tone === "bar";
  // Na cesta do telemóvel o desenho mede 36 px; o ::before alarga o toque para 44 px.
  const button = cn(
    "relative flex items-center justify-center rounded-xl bg-transparent disabled:opacity-40",
    bar ? "size-11" : "size-9 before:absolute before:-inset-1 lg:size-11 lg:before:hidden",
  );
  return (
    <div role="group" aria-label={`Quantidade de ${name}`} className={cn("inline-flex shrink-0 items-center rounded-[14px]", bar ? "on-dark bg-bar-fill text-bar-text" : "bg-fill text-ink", className)}>
      <button
        type="button"
        aria-label="Diminuir"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className={button}
      >
        <Minus size={16} strokeWidth={2.2} aria-hidden />
      </button>
      <span aria-live="polite" className="min-w-[26px] text-center text-[13px] font-semibold whitespace-nowrap lg:min-w-[34px]">
        {formatQty(value, unit)}
      </span>
      <button
        type="button"
        aria-label="Aumentar"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className={button}
      >
        <Plus size={16} strokeWidth={2.2} aria-hidden />
      </button>
    </div>
  );
}
