import { Suspense } from "react";
import { ChildMarker, OpenOrderMark } from "@/features/pedidos/ChildMarker";
import { OrdersList, OrdersListSkeleton } from "@/features/pedidos/OrdersList";
import { OrdersFilterBar, OrdersFilterProvider } from "@/features/pedidos/OrdersFilter";
import { SentBanner } from "@/features/pedidos/SentBanner";

/**
 * /pedidos e filhos.
 * Web (≥ lg, w04): faixa verde (depois de enviar), título, filtros e duas colunas — a lista à esquerda, {children} à direita.
 * Telemóvel: em /pedidos a lista ocupa o ecrã (05); com um pedido aberto (/pedidos/[ref], /pedidos/enviados/…)
 * a lista esconde-se e o filho ocupa o ecrã inteiro.
 */
export default function OrdersLayout({ children }: LayoutProps<"/pedidos">) {
  return (
    <div className="group/pedidos flex flex-col lg:gap-[18px]">
      <Suspense fallback={<OpenOrderMark />}>
        <ChildMarker />
      </Suspense>
      <Suspense fallback={null}>
        <SentBanner />
      </Suspense>
      <OrdersFilterProvider>
        <div className="flex flex-col max-lg:group-has-[[data-pedido-aberto]]/pedidos:hidden lg:gap-[18px]">
          <header className="px-5 pt-[22px] lg:p-0">
            <h1 className="m-0 text-[29px] leading-9 font-semibold tracking-[-0.025em] lg:text-[34px] lg:leading-[1.22]">Os meus pedidos</h1>
            <p className="m-0 mt-1.5 text-[13px] leading-[21px] text-ink2 lg:hidden">Compras feitas diretamente aos produtores</p>
          </header>
          <OrdersFilterBar />
        </div>
        <div className="flex flex-col lg:flex-row lg:items-start lg:gap-4">
          <section aria-label="Lista de pedidos" className="flex min-w-0 flex-col max-lg:group-has-[[data-pedido-aberto]]/pedidos:hidden lg:w-[280px] lg:shrink-0">
            <Suspense fallback={<OrdersListSkeleton />}>
              <OrdersList />
            </Suspense>
          </section>
          <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        </div>
      </OrdersFilterProvider>
    </div>
  );
}
