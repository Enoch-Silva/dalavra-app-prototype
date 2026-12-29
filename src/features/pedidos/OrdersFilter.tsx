"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { Chip } from "@/components/ui";
import { ORDER_FILTERS } from "@/lib/order-status";
import type { OrderFilter } from "./filters";

type FilterState = { filter: OrderFilter; setFilter: (f: OrderFilter) => void };

const FilterContext = createContext<FilterState>({ filter: "all", setFilter: () => {} });

/** Filtro partilhado pela barra do topo e pela lista. Vive no layout de /pedidos. */
export function OrdersFilterProvider({ children }: { children: ReactNode }) {
  const [filter, setFilter] = useState<OrderFilter>("all");
  const value = useMemo(() => ({ filter, setFilter }), [filter]);
  return <FilterContext value={value}>{children}</FilterContext>;
}

export const useOrdersFilter = () => useContext(FilterContext);

/** «Todos, Pendente, Pago…»: em linha por cima da lista (05) e das colunas (w04). */
export function OrdersFilterBar() {
  const { filter, setFilter } = useOrdersFilter();
  return (
    <div role="group" aria-label="Filtrar pedidos por estado" className="flex gap-1.5 overflow-x-auto px-5 py-4 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible lg:p-0">
      {ORDER_FILTERS.map((f) => (
        <Chip key={f.key} variant="filter" pressed={filter === f.key} onClick={() => setFilter(f.key)}>
          {f.label}
        </Chip>
      ))}
    </div>
  );
}
