"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Chip, EmptyState, Skeleton, TopBar } from "@/components/ui";
import { ReceiptIcon } from "@/components/ui/icons";
import { ORDER_FILTERS } from "@/lib/order-status";
import { createClient } from "@/lib/supabase/client";
import { OrderCard, OrdersTable } from "./OrderViews";
import { FILTER_SLUG, type OrderFilter } from "./orders";
import { fetchOrdersPage, producerKeys, type OrdersCursor, type OrdersPage } from "./queries";
import { useNow } from "./use-now";
import { useProducerRealtime } from "./use-producer-realtime";

type Props = {
  producerId: string;
  initialFilter: OrderFilter;
  /** Primeira página lida no servidor (null se falhou: o cliente lê). */
  initialPage: OrdersPage | null;
};

/**
 * /painel/pedidos: lista completa (por desenhar, secção 9). Cartões do 10 no telemóvel,
 * tabela do w07 no web, filtros iguais aos do comprador e «Ver mais» por cursor.
 */
export function OrdersList({ producerId, initialFilter, initialPage }: Props) {
  useProducerRealtime(producerId);
  const now = useNow();
  const [filter, setFilter] = useState<OrderFilter>(initialFilter);

  const query = useInfiniteQuery({
    queryKey: producerKeys.list(filter),
    queryFn: ({ pageParam }) => fetchOrdersPage(createClient(), producerId, filter, pageParam),
    initialPageParam: null as OrdersCursor | null,
    getNextPageParam: (last) => last.next,
    initialData: filter === initialFilter && initialPage ? { pages: [initialPage], pageParams: [null] } : undefined,
  });
  const orders = query.data?.pages.flatMap((p) => p.rows) ?? [];

  function choose(next: OrderFilter) {
    setFilter(next);
    // Só a URL (para partilhar e voltar): sem novo pedido ao servidor.
    window.history.replaceState(null, "", next === "all" ? "/painel/pedidos" : `/painel/pedidos?estado=${FILTER_SLUG[next]}`);
  }

  const chips = ORDER_FILTERS.map((f) => (
    <Chip key={f.key} variant="filter" pressed={filter === f.key} onClick={() => choose(f.key)}>
      {f.label}
    </Chip>
  ));

  const more = query.hasNextPage && (
    <Button variant="soft" size="md" onClick={() => query.fetchNextPage()} loading={query.isFetchingNextPage} className="self-center">
      Ver mais
    </Button>
  );

  let body: React.ReactNode;
  if (query.isPending) {
    body = (
      <div className="flex flex-col gap-2.5">
        <span role="status" className="sr-only">
          A carregar os pedidos…
        </span>
        <Skeleton className="h-40 w-full rounded-3xl" />
        <Skeleton className="h-40 w-full rounded-3xl" />
      </div>
    );
  } else if (query.isError && orders.length === 0) {
    body = (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="m-0 text-[13px] text-bad-ink">
          Não foi possível carregar os pedidos. Verifique a ligação.
        </p>
        <Button variant="soft" size="sm" onClick={() => query.refetch()}>
          Tentar outra vez
        </Button>
      </div>
    );
  } else if (orders.length === 0) {
    body = (
      <EmptyState icon={<ReceiptIcon size={28} />} title={filter === "all" ? "Ainda não recebeu pedidos" : "Sem pedidos com este estado"}>
        {filter === "all" ? "Os pedidos dos compradores aparecem aqui." : "Escolha outro filtro para ver os restantes."}
      </EmptyState>
    );
  } else {
    body = (
      <>
        <div className="flex flex-col gap-2.5 lg:hidden">
          {orders.map((o) => (
            <OrderCard key={o.id} order={o} now={now} />
          ))}
        </div>
        <div className="hidden lg:block">
          <OrdersTable orders={orders} now={now} caption="Pedidos" />
        </div>
        {more}
      </>
    );
  }

  return (
    <div className="flex flex-col lg:gap-4">
      <TopBar title="Pedidos" />
      <h1 className="m-0 hidden text-[34px] leading-[1.22] font-semibold tracking-[-0.025em] lg:block">Pedidos</h1>

      <div role="group" aria-label="Filtrar por estado" className="flex gap-1.5 overflow-x-auto px-5 py-4 [scrollbar-width:none] lg:flex-wrap lg:p-0">
        {chips}
      </div>
      <section
        aria-label="Lista de pedidos"
        aria-live="polite"
        aria-busy={query.isFetching || undefined}
        className="flex flex-col gap-2.5 px-4 pb-4 lg:rounded-[26px] lg:bg-surface lg:p-[22px]"
      >
        {body}
      </section>
    </div>
  );
}
