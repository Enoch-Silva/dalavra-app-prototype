"use client";

import { ChevronDown } from "lucide-react";
import type { KeyboardEvent } from "react";
import { inputClass } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import type { CatalogFilters } from "./filters";
import type { ReferenceData } from "./types";

type Props = {
  value: CatalogFilters;
  /** immediate=false nos campos de preço (o web só aplica ao sair do campo ou com Enter). */
  onChange: (next: CatalogFilters, immediate: boolean) => void;
  /** Saída de um campo de preço ou Enter. */
  onCommit?: (value: CatalogFilters) => void;
  provinces: ReferenceData["provinces"];
  municipalities: ReferenceData["municipalities"];
  /** Prefixo dos ids (a folha do telemóvel e a coluna do web estão na mesma página). */
  idPrefix: string;
};

const legend = "p-0 text-[13px] font-medium";
const control = cn(inputClass, "px-3");
const checkRow = "flex min-h-11 cursor-pointer items-center gap-2.5 text-[13px] leading-[19px] text-ink lg:min-h-9";
const checkbox = "size-5 shrink-0 accent-primary";

function price(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Math.trunc(Number(value));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Campos de filtro do w01 (Província, Município, Preço, Só disponíveis, Com entrega). */
export function FilterFields({ value, onChange, onCommit, provinces, municipalities, idPrefix }: Props) {
  const visible = value.provincia ? municipalities.filter((m) => m.province_id === value.provincia) : municipalities;
  const provinceOf = (id: number) => municipalities.find((m) => m.id === id)?.province_id;
  const enter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      onCommit?.(value);
    }
  };

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-[7px]">
        <label htmlFor={`${idPrefix}-provincia`} className={legend}>
          Província
        </label>
        <div className="relative">
          <select
            id={`${idPrefix}-provincia`}
            value={value.provincia ?? ""}
            onChange={(e) => {
              const provincia = e.target.value ? Number(e.target.value) : null;
              const municipios = provincia ? value.municipios.filter((m) => provinceOf(m) === provincia) : value.municipios;
              onChange({ ...value, provincia, municipios }, true);
            }}
            className={cn(control, "appearance-none pr-9")}
          >
            <option value="">Todas</option>
            {provinces.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <ChevronDown size={18} aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink3" />
        </div>
      </div>

      {visible.length > 0 && (
        <fieldset className="m-0 flex min-w-0 flex-col border-0 p-0">
          <legend className={cn(legend, "mb-1")}>Município</legend>
          {visible.map((m) => (
            <label key={m.id} className={checkRow}>
              <input
                type="checkbox"
                className={checkbox}
                checked={value.municipios.includes(m.id)}
                onChange={(e) => {
                  const municipios = e.target.checked ? [...value.municipios, m.id] : value.municipios.filter((id) => id !== m.id);
                  onChange({ ...value, municipios }, true);
                }}
              />
              {m.name}
            </label>
          ))}
        </fieldset>
      )}

      <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
        <legend className={cn(legend, "mb-1.5")}>Preço (Kz)</legend>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex min-w-0 flex-col gap-[7px] text-[13px] font-medium">
            Mínimo
            <input
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="0"
              value={value.min ?? ""}
              onChange={(e) => onChange({ ...value, min: price(e.target.value) }, false)}
              onBlur={() => onCommit?.(value)}
              onKeyDown={enter}
              className={cn(control, "px-4")}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-[7px] text-[13px] font-medium">
            Máximo
            <input
              type="number"
              inputMode="numeric"
              min={0}
              placeholder="10.000"
              value={value.max ?? ""}
              onChange={(e) => onChange({ ...value, max: price(e.target.value) }, false)}
              onBlur={() => onCommit?.(value)}
              onKeyDown={enter}
              className={cn(control, "px-4")}
            />
          </label>
        </div>
      </fieldset>

      <div className="flex flex-col gap-1 border-t border-line pt-3">
        <label className={checkRow}>
          <input
            type="checkbox"
            className={checkbox}
            checked={value.disponivel}
            onChange={(e) => onChange({ ...value, disponivel: e.target.checked }, true)}
          />
          Só produtos disponíveis
        </label>
        <label className={checkRow}>
          <input
            type="checkbox"
            className={checkbox}
            checked={value.entrega}
            onChange={(e) => onChange({ ...value, entrega: e.target.checked }, true)}
          />
          Com entrega ao domicílio
        </label>
      </div>
    </div>
  );
}
