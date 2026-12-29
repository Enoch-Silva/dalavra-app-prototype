"use client";

import { ChevronDown } from "lucide-react";
import { useCatalogNav } from "./CatalogNav";
import { SORT_OPTIONS, type CatalogFilters, type Sort } from "./filters";

/**
 * «Mais recentes ⌄» (01) e «Ordenar» (w01). O seletor nativo fica por cima do botão desenhado,
 * transparente: mantém o aspeto do design e, com 16 px, o iPhone não faz zoom ao tocar.
 */
export function SortSelect({ filters }: { filters: CatalogFilters }) {
  const { apply } = useCatalogNav();
  const current = SORT_OPTIONS.find((o) => o.value === filters.ordem) ?? SORT_OPTIONS[0];
  return (
    <label className="flex items-center gap-2 text-[13px]">
      <span className="sr-only lg:not-sr-only">Ordenar</span>
      <span className="relative inline-flex min-h-11 items-center gap-1.5 rounded-[14px] text-[18px] font-semibold text-ink has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring lg:gap-2 lg:bg-surface lg:px-3 lg:text-[13px] lg:font-normal">
        <span aria-hidden="true">{current.label}</span>
        <ChevronDown size={18} strokeWidth={2.2} aria-hidden className="lg:size-4" />
        <select
          value={filters.ordem}
          onChange={(e) => apply({ ...filters, ordem: e.target.value as Sort })}
          className="absolute inset-0 w-full cursor-pointer appearance-none text-[16px] opacity-0 focus-visible:outline-none"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </span>
    </label>
  );
}
