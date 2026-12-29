"use client";

import { useSelectedLayoutSegment } from "next/navigation";

/**
 * Marca no DOM que há um pedido aberto por baixo de /pedidos (/pedidos/[ref], /pedidos/enviados/…).
 * O layout esconde a lista no telemóvel com `max-lg:group-has-[[data-pedido-aberto]]:hidden`.
 * Em rotas com parâmetros o hook suspende durante a pré-renderização: o fallback do layout já é esta marca
 * (só suspende quando há um filho dinâmico), por isso a lista nunca pisca no telemóvel.
 */
export function ChildMarker() {
  const segment = useSelectedLayoutSegment();
  return segment ? <OpenOrderMark /> : null;
}

export function OpenOrderMark() {
  return <span data-pedido-aberto="" hidden />;
}
