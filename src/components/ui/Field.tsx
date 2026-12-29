"use client";

import { Eye, EyeOff } from "lucide-react";
import { forwardRef, useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

const boxed = "rounded-[14px] border border-line bg-surface transition-colors";
const focusWithin = "focus-within:border-ring focus-within:ring-1 focus-within:ring-ring";

export const inputClass = cn(
  boxed,
  "h-[52px] w-full min-w-0 px-4 text-ink outline-none focus:border-ring focus:ring-1 focus:ring-ring aria-invalid:border-bad-ink disabled:opacity-60",
);

type WrapperProps = {
  id: string;
  label: ReactNode;
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: ReactNode;
};

/** Rótulo, ajuda e erro à volta de um controlo. */
export function FieldWrapper({ id, label, optional, hint, error, className, children }: WrapperProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-[7px]", className)}>
      <label htmlFor={id} className="text-[13px] font-medium text-ink">
        {label}
        {optional && <span className="font-normal text-ink3"> (opcional)</span>}
      </label>
      {children}
      {error ? (
        <span id={`${id}-erro`} role="alert" className="text-[12px] leading-[17px] text-bad-ink">
          {error}
        </span>
      ) : hint ? (
        <span id={`${id}-ajuda`} className="text-[12px] leading-[17px] text-ink3">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

function describedBy(id: string, error?: string, hint?: ReactNode) {
  return error ? `${id}-erro` : hint ? `${id}-ajuda` : undefined;
}

type FieldProps = Omit<ComponentProps<"input">, "id"> & {
  label: ReactNode;
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
  id?: string;
  wrapperClassName?: string;
};

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, optional, hint, error, id, className, wrapperClassName, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldWrapper id={fid} label={label} optional={optional} hint={hint} error={error} className={wrapperClassName}>
      <input
        ref={ref}
        id={fid}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, error, hint)}
        className={cn(inputClass, className)}
        {...props}
      />
    </FieldWrapper>
  );
});

type TextAreaProps = Omit<ComponentProps<"textarea">, "id"> & Omit<FieldProps, keyof ComponentProps<"input">> & { id?: string };

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, optional, hint, error, id, className, wrapperClassName, rows = 3, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldWrapper id={fid} label={label} optional={optional} hint={hint} error={error} className={wrapperClassName}>
      <textarea
        ref={ref}
        id={fid}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fid, error, hint)}
        className={cn(inputClass, "h-auto resize-none py-3.5 leading-[22px]", className)}
        {...props}
      />
    </FieldWrapper>
  );
});

export const PasswordField = forwardRef<HTMLInputElement, Omit<FieldProps, "type">>(function PasswordField(
  { label, optional, hint, error, id, className, wrapperClassName, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  const [visible, setVisible] = useState(false);
  return (
    <FieldWrapper id={fid} label={label} optional={optional} hint={hint} error={error} className={wrapperClassName}>
      <div
        className={cn("flex h-[52px] items-center overflow-hidden", boxed, focusWithin, error && "border-bad-ink")}
      >
        <input
          ref={ref}
          id={fid}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fid, error, hint)}
          className={cn("h-full min-w-0 flex-1 border-0 bg-transparent pl-4 text-ink outline-none", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Esconder palavra-passe" : "Mostrar palavra-passe"}
          aria-pressed={visible}
          className="flex mr-1 size-11 shrink-0 items-center justify-center rounded-[14px] text-ink3 hover:text-ink"
        >
          {visible ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
        </button>
      </div>
    </FieldWrapper>
  );
});

/** Telemóvel angolano com o prefixo +244 fixo. O valor é a parte nacional (9XX XXX XXX). */
export const PhoneField = forwardRef<HTMLInputElement, Omit<FieldProps, "type">>(function PhoneField(
  { label, optional, hint, error, id, className, wrapperClassName, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldWrapper id={fid} label={label} optional={optional} hint={hint} error={error} className={wrapperClassName}>
      <div
        className={cn("flex h-[52px] items-center overflow-hidden", boxed, focusWithin, error && "border-bad-ink")}
      >
        <span className="flex items-center pl-4 text-[14px] font-semibold text-ink" aria-hidden="true">
          +244
        </span>
        <input
          ref={ref}
          id={fid}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="9XX XXX XXX"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fid, error, hint)}
          className={cn("h-full min-w-0 flex-1 border-0 bg-transparent px-4 text-ink outline-none", className)}
          {...props}
        />
      </div>
    </FieldWrapper>
  );
});

/** Valor em kwanzas (inteiro) com «Kz» à direita. */
export const MoneyField = forwardRef<HTMLInputElement, Omit<FieldProps, "type">>(function MoneyField(
  { label, optional, hint, error, id, className, wrapperClassName, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldWrapper id={fid} label={label} optional={optional} hint={hint} error={error} className={wrapperClassName}>
      <div
        className={cn("flex h-[52px] items-center overflow-hidden", boxed, focusWithin, error && "border-bad-ink")}
      >
        <input
          ref={ref}
          id={fid}
          type="number"
          inputMode="numeric"
          step={1}
          min={0}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fid, error, hint)}
          className={cn("h-full min-w-0 flex-1 border-0 bg-transparent px-4 text-ink outline-none", className)}
          {...props}
        />
        <span className="pr-3.5 text-[13px] font-semibold text-ink3" aria-hidden="true">
          Kz
        </span>
      </div>
    </FieldWrapper>
  );
});

type CheckboxProps = Omit<ComponentProps<"input">, "type" | "id"> & { label: ReactNode; id?: string };

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox({ label, id, className, ...props }, ref) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className={cn("flex items-start gap-3 py-1", className)}>
      <input ref={ref} id={fid} type="checkbox" className="mt-px size-[22px] shrink-0 accent-primary" {...props} />
      <label htmlFor={fid} className="text-[13px] leading-5 text-ink">
        {label}
      </label>
    </div>
  );
});
