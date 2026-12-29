"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  title: ReactNode;
  /** À direita do título: «Grátis», «1.000 Kz». */
  aside?: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  /** Motivo quando está desativada (mostrado por baixo). */
  disabledReason?: ReactNode;
  icon?: ReactNode;
  className?: string;
};

/** Opção escolhível em cartão (design 03, 15, 21). Usar dentro de role="radiogroup". */
export function RadioCard({ name, value, checked, onChange, title, aside, description, disabled, disabledReason, icon, className }: Props) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-2xl px-3.5 py-3 text-ink lg:rounded-[18px] lg:p-3.5",
        checked ? "bg-fill" : "lg:shadow-[inset_0_0_0_1px_var(--line)]",
        disabled && "cursor-not-allowed opacity-60",
        "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
        className,
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="mt-px size-5 shrink-0 appearance-none rounded-full shadow-[inset_0_0_0_2px_var(--ink3)] checked:bg-surface checked:shadow-[inset_0_0_0_6px_var(--primary)] focus-visible:outline-none"
      />
      {icon}
      <span className="flex min-w-0 flex-1 flex-col gap-px lg:gap-0.5">
        <span className="flex justify-between gap-2 text-[13px] font-semibold">
          <span>{title}</span>
          {aside}
        </span>
        {description && <span className="text-[12px] leading-[18px] text-ink3">{description}</span>}
        {disabled && disabledReason && <span className="text-[12px] leading-[18px] text-bad-ink">{disabledReason}</span>}
      </span>
    </label>
  );
}
