"use client";

import { useRouter, useSelectedLayoutSegment } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink, EmptyState, LoadingText, Notice, Skeleton, useToast } from "@/components/ui";
import { ReceiptIcon } from "@/components/ui/icons";
import { useCart } from "@/features/cesta/store";
import { useSession } from "@/features/conta/use-session";
import { errorMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { useOrdersFilter } from "./OrdersFilter";
import { OrderCard } from "./OrderCard";
import { useBuyerOrders, type BuyerOrder } from "./queries";
import { fetchRepeatProducts, missingMessage, planRepeat } from "./repeat";

/** «Repetir pedido»: junta à cesta com os preços atuais, diz o que já não existe e abre a cesta. */
function useRepeatOrder() {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  async function repeat(order: BuyerOrder) {
    if (busy) return;
    setBusy(order.id);
    try {
      const ids = order.items.map((i) => i.product_id).filter((id): id is string => !!id);
      const plan = planRepeat(order.items, await fetchRepeatProducts(createClient(), ids));
      const missing = missingMessage(plan.missing);
      if (!plan.add.length) {
        toast.error(missing ?? errorMessage(null).message);
        return;
      }
      const { add } = useCart.getState();
      for (const a of plan.add) add(a.item, a.quantity);
      if (missing) toast.show(missing, { duration: 8000 });
      router.push("/cesta");
    } catch {
      toast.error(errorMessage(null).message);
    } finally {
      setBusy(null);
    }
  }

  return { repeat, busy };
}

/**
 * Lista de pedidos do comprador: ecrã inteiro em /pedidos no telemóvel (05) e coluna esquerda no web (w04).
 * Vive no layout de /pedidos, por isso o filtro escolhido (OrdersFilter) mantém-se ao abrir um pedido.
 */
export function OrdersList() {
  const segment = useSelectedLayoutSegment();
  const selectedRef = segment && segment !== "enviados" ? decodeURIComponent(segment) : null;
  const session = useSession();
  const { filter } = useOrdersFilter();
  const query = useBuyerOrders(session.userId, filter);
  const { repeat, busy } = useRepeatOrder();
  const orders = query.data?.pages.flatMap((p) => p.orders) ?? [];

  let body: React.ReactNode;
  if (session.loading || (session.userId && query.isPending)) {
    body = <ListSkeleton />;
  } else if (!session.userId) {
    body = (
      <EmptyState icon={<ReceiptIcon size={30} />} title="Os meus pedidos" action={<ButtonLink href="/entrar?next=/pedidos">Entrar</ButtonLink>}>
        Entre na sua conta para ver os pedidos.
      </EmptyState>
    );
  } else if (query.isError && !orders.length) {
    body = (
      <Notice tone="danger" role="alert">
        <p className="m-0">Não foi possível carregar os pedidos. Verifique a ligação.</p>
        <button type="button" onClick={() => void query.refetch()} className="mt-1 h-11 font-semibold text-bad-ink underline">
          Tentar outra vez
        </button>
      </Notice>
    );
  } else if (!orders.length) {
    body =
      filter === "all" ? (
        <EmptyState
          icon={<ReceiptIcon size={30} />}
          title="Ainda não fez pedidos"
          action={
            <ButtonLink href="/" size="md">
              Ver produtos
            </ButtonLink>
          }
        >
          Os pedidos que enviar aos produtores aparecem aqui, com o chat de cada um.
        </EmptyState>
      ) : (
        <p className="m-0 rounded-3xl bg-surface px-4 py-6 text-center text-[13px] text-ink3">
          Não há pedidos com este estado.
        </p>
      );
  } else {
    body = (
      <>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0 lg:gap-2">
          {orders.map((o) => (
            <li key={o.id}>
              <OrderCard order={o} selected={o.ref === selectedRef} onRepeat={(order) => void repeat(order)} repeating={busy === o.id} />
            </li>
          ))}
        </ul>
        {query.hasNextPage && (
          <Button variant="soft" size="sm" block loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
            Ver mais
          </Button>
        )}
      </>
    );
  }

  return (
    <div aria-busy={query.isFetching || undefined} className="flex flex-col gap-2.5 px-4 pb-6 lg:gap-2 lg:px-0 lg:pb-0">
      {body}
    </div>
  );
}

const SKELETON = "h-[166px] w-full rounded-3xl lg:h-[92px] lg:rounded-[20px]";

function ListSkeleton() {
  return (
    <>
      <LoadingText>A carregar os pedidos…</LoadingText>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className={SKELETON} />
      ))}
    </>
  );
}

/** Enquanto o layout espera pelo segmento ativo (Cache Components). */
export function OrdersListSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2.5 px-4 pb-6 lg:gap-2 lg:px-0 lg:pb-0">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className={SKELETON} />
      ))}
    </div>
  );
}
