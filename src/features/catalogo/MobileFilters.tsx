"use client";

import { ChevronDown, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BottomSheet, Button } from "@/components/ui";
import { FiltersIcon } from "@/components/ui/icons";
import { useCatalogNav } from "./CatalogNav";
import { FilterFields } from "./FilterFields";
import { activeFilterCount, clearPanelFilters, serializeFilters, type CatalogFilters } from "./filters";
import type { ReferenceData } from "./types";

type Props = { filters: CatalogFilters; provinces: ReferenceData["provinces"]; municipalities: ReferenceData["municipalities"] };

/**
 * Telemóvel (01): título com a zona («de Luanda ⌄»), pesquisa com o botão de filtros e a folha de filtros
 * (por desenhar: os campos e textos são os da coluna do w01). A folha só aplica em «Ver produtos».
 */
export function MobileFilters({ filters, provinces, municipalities }: Props) {
  const { apply } = useCatalogNav();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const active = activeFilterCount(filters);
  const place = provinces.find((p) => p.id === filters.provincia)?.name ?? "Luanda";

  function openSheet() {
    setDraft(filters);
    setOpen(true);
  }

  function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem("q") as HTMLInputElement;
    input.blur();
    apply({ ...filters, q: input.value });
  }

  return (
    <div className="lg:hidden">
      <h1 className="m-0 px-5 pt-[18px] pb-1 text-[29px] leading-9 font-semibold tracking-[-0.025em]">
        Produtos frescos
        <button
          type="button"
          onClick={openSheet}
          aria-haspopup="dialog"
          aria-label={`Produtos de ${place}, mudar de zona`}
          className="flex min-h-11 items-center gap-1.5 text-left font-semibold tracking-[-0.025em] text-ink"
        >
          de {place}
          <ChevronDown size={24} strokeWidth={2.4} aria-hidden />
        </button>
      </h1>

      <form role="search" onSubmit={search} className="flex gap-2 px-5 pt-1">
        <label htmlFor="busca" className="sr-only">
          Pesquisar produtos
        </label>
        <div className="flex h-[54px] min-w-0 flex-1 items-center gap-2.5 rounded-[17px] bg-surface px-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ring">
          <Search size={20} aria-hidden className="shrink-0 text-ink3" />
          <input
            key={filters.q}
            id="busca"
            name="q"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            defaultValue={filters.q}
            placeholder="Tomate, ovos, couve…"
            className="min-w-0 flex-1 border-0 bg-transparent text-ink outline-none focus-visible:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={openSheet}
          aria-haspopup="dialog"
          aria-label={active ? `Filtros, ${active} ${active === 1 ? "ativo" : "ativos"}` : "Filtros"}
          className="relative flex size-[54px] shrink-0 items-center justify-center rounded-[17px] bg-bar text-bar-text"
        >
          <FiltersIcon size={22} />
          {active > 0 && (
            <span
              aria-hidden="true"
              className="absolute -top-[5px] -right-[5px] flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-bg bg-primary px-[3px] text-[11px] font-bold text-on-primary"
            >
              {active}
            </span>
          )}
        </button>
      </form>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Filtros"
        footer={
          <div className="flex gap-2.5">
            <Button variant="soft" onClick={() => setDraft(clearPanelFilters(draft))}>
              Limpar
            </Button>
            <Button
              block
              className="flex-1"
              onClick={() => {
                setOpen(false);
                if (serializeFilters(draft) !== serializeFilters(filters)) apply(draft);
              }}
            >
              Ver produtos
            </Button>
          </div>
        }
      >
        <FilterFields
          idPrefix="folha"
          value={draft}
          provinces={provinces}
          municipalities={municipalities}
          onChange={(next) => setDraft(next)}
        />
      </BottomSheet>
    </div>
  );
}
