"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Texto visível. Se faltar, passar `label` só para leitores de ecrã. */
  title?: ReactNode;
  /** Ícone num quadrado, à esquerda (09, 13). */
  icon?: ReactNode;
  description?: ReactNode;
  label?: string;
  disabled?: boolean;
  className?: string;
};

/** Interruptor com área de toque de 56 × 44 px (design 09, 12). */
export function Switch({ checked, onChange, title, icon, description, label, disabled, className }: Props) {
  const id = useId();
  const button = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={title ? `${id}-t` : undefined}
      aria-label={title ? undefined : label}
      aria-describedby={description ? `${id}-d` : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex h-11 w-[52px] shrink-0 items-center justify-center rounded-full disabled:opacity-50"
    >
      <span
        className={cn(
          "flex h-8 w-[52px] items-center rounded-full p-1 transition-colors",
          checked ? "justify-end bg-primary" : "justify-start bg-line",
        )}
      >
        <span className="size-6 rounded-full bg-white" />
      </span>
    </button>
  );
  if (!title) return <div className={className}>{button}</div>;
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      {icon && (
        <span aria-hidden="true" className="flex size-[42px] shrink-0 items-center justify-center rounded-[14px] bg-fill">
          {icon}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <span id={`${id}-t`} className="text-[13px] font-semibold">
          {title}
        </span>
        {description && (
          <span id={`${id}-d`} className="text-[12px] leading-[17px] text-ink3">
            {description}
          </span>
        )}
      </div>
      {button}
    </div>
  );
}
