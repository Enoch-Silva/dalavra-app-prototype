"use client";

import { useState } from "react";
import { useCatalogNav } from "./CatalogNav";
import { FilterFields } from "./FilterFields";
import { clearPanelFilters, serializeFilters, type CatalogFilters } from "./filters";
import type { ReferenceData } from "./types";

type Props = { filters: CatalogFilters; provinces: ReferenceData["provinces"]; municipalities: ReferenceData["municipalities"] };

/**
 * Coluna «Filtros» do w01. Caixas e seletor aplicam logo; o preço aplica ao sair do campo ou com Enter.
 * O pai monta-a com key = filtros da URL, por isso o rascunho recomeça quando a URL muda.
 */
export function FilterPanel({ filters, provinces, municipalities }: Props) {
  const { apply } = useCatalogNav();
  const [draft, setDraft] = useState(filters);
  const commit = (next: CatalogFilters) => {
    setDraft(next);
    if (serializeFilters(next) !== serializeFilters(filters)) apply(next);
  };

  return (
    <aside
      aria-labelledby="filtros-web"
      className="hidden w-[244px] shrink-0 flex-col gap-3.5 rounded-[26px] bg-surface p-5 lg:flex"
    >
      <div className="flex items-center justify-between">
        <h2 id="filtros-web" className="m-0 text-[17px] leading-[1.22] font-semibold">
          Filtros
        </h2>
        <button
          type="button"
          onClick={() => commit(clearPanelFilters(filters))}
          className="h-11 rounded-lg px-1 text-[13px] font-semibold text-link"
        >
          Limpar
        </button>
      </div>
      <FilterFields
        idPrefix="web"
        value={draft}
        provinces={provinces}
        municipalities={municipalities}
        onChange={(next, immediate) => (immediate ? commit(next) : setDraft(next))}
        onCommit={commit}
      />
    </aside>
  );
}
