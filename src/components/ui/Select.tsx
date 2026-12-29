"use client";

import { ChevronDown } from "lucide-react";
import { forwardRef, useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { FieldWrapper, inputClass } from "./Field";

type Props = Omit<ComponentProps<"select">, "id"> & {
  label: ReactNode;
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
  id?: string;
  wrapperClassName?: string;
  options?: { value: string | number; label: string }[];
  placeholder?: string;
};

export const Select = forwardRef<HTMLSelectElement, Props>(function Select(
  { label, optional, hint, error, id, className, wrapperClassName, options, placeholder, children, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldWrapper id={fid} label={label} optional={optional} hint={hint} error={error} className={wrapperClassName}>
      <div className="relative">
        <select
          ref={ref}
          id={fid}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${fid}-erro` : hint ? `${fid}-ajuda` : undefined}
          className={cn(inputClass, "appearance-none pr-9 pl-3", className)}
          {...props}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
          {children}
        </select>
        <ChevronDown size={18} aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink3" />
      </div>
    </FieldWrapper>
  );
});
