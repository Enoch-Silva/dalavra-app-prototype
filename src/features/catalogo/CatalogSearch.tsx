"use client";

import { Search, X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useCatalogNav } from "./CatalogNav";
import type { CatalogFilters } from "./filters";

/** Pesquisa do web, por cima dos produtos: os resultados mudam logo abaixo, sem mexer no scroll. */
export function CatalogSearch({ filters }: { filters: CatalogFilters }) {
  const { apply } = useCatalogNav();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(filters.q);
  // Acompanha a URL («Limpar», voltar atrás) sem remontar o campo, para não perder o foco.
  const [applied, setApplied] = useState(filters.q);
  if (applied !== filters.q) {
    setApplied(filters.q);
    setQ(filters.q);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (q.trim() !== filters.q) apply({ ...filters, q });
  }

  function clear() {
    setQ("");
    input.current?.focus();
    if (filters.q) apply({ ...filters, q: "" });
  }

  return (
    <form
      role="search"
      onSubmit={submit}
      className="hidden h-[54px] items-center gap-2.5 rounded-[17px] bg-surface pr-1.5 pl-[18px] text-ink3 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ring lg:flex"
    >
      <Search size={20} aria-hidden className="shrink-0" />
      <label htmlFor="pesquisa" className="sr-only">
        Pesquisar produtos
      </label>
      <input
        ref={input}
        id="pesquisa"
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Pesquisar tomate, ovos, couve…"
        className="h-full min-w-0 flex-1 border-0 bg-transparent text-[14px] text-ink outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {q && (
        <button type="button" onClick={clear} aria-label="Limpar pesquisa" className="flex size-11 shrink-0 items-center justify-center rounded-[13px] text-ink2 hover:bg-fill">
          <X size={18} aria-hidden />
        </button>
      )}
    </form>
  );
}
