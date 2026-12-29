"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { Avatar, ButtonLink, IconLink, SegmentedControl, Skeleton, Ticket } from "@/components/ui";
import { BasketIcon } from "@/components/ui/icons";
import { useProducerDashboard } from "@/components/shell/ProducerNav";
import { cn } from "@/lib/cn";
import { formatKz } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { countWord } from "./format";
import { OrderCard, OrdersTable, PaidRow } from "./OrderViews";
import { FILTER_SLUG, type ProducerOrder } from "./orders";
import { fetchInProgress, fetchOrdersPage, fetchPaidRecently, fetchProductCounts, producerKeys, type DashboardNumbers } from "./queries";
import { useNow } from "./use-now";
import { useProducerRealtime } from "./use-producer-realtime";

export type DashboardInitial = {
  dashboard: DashboardNumbers | null;
  counts: { active: number; soldOut: number } | null;
  inProgress: ProducerOrder[] | null;
  paid: ProducerOrder[] | null;
  recent: ProducerOrder[] | null;
};

type RecentFilter = "all" | "pending" | "paid";
const RECENT_FILTERS: { value: RecentFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "pending", label: "Pendentes" },
  { value: "paid", label: "Pagos" },
];

/** /painel: 10 no telemóvel, w07 no web. */
export function Dashboard({ producer, initial }: { producer: { id: string; name: string }; initial: DashboardInitial }) {
  useProducerRealtime(producer.id);
  const now = useNow();
  const supabase = createClient();

  // Os mesmos indicadores do menu lateral (view producer_dashboard, chave partilhada).
  const dashboard = useProducerDashboard();
  const numbers = dashboard.data ?? initial.dashboard ?? undefined;

  const counts = useQuery({
    queryKey: producerKeys.productCounts,
    queryFn: () => fetchProductCounts(supabase, producer.id),
    initialData: initial.counts ?? undefined,
  });
  const inProgress = useQuery({
    queryKey: producerKeys.inProgress,
    queryFn: () => fetchInProgress(supabase, producer.id),
    initialData: initial.inProgress ?? undefined,
  });
  const paid = useQuery({
    queryKey: producerKeys.paidRecently,
    queryFn: () => fetchPaidRecently(supabase, producer.id),
    initialData: initial.paid ?? undefined,
  });

  const [filter, setFilter] = useState<RecentFilter>("all");
  const recent = useQuery({
    queryKey: producerKeys.recent(filter),
    queryFn: async () => (await fetchOrdersPage(supabase, producer.id, filter, null, 8)).rows,
    initialData: filter === "all" ? (initial.recent ?? undefined) : undefined,
    placeholderData: keepPreviousData,
  });

  const toConfirm = numbers?.to_confirm ?? 0;
  // Sem dados e com erro: «—» em vez de um esqueleto que nunca acaba.
  const missing = (failed: boolean) => (failed ? <span className="text-ink3">—</span> : <ValueSkeleton />);
  const ids = useId();

  return (
    <div className="flex flex-col lg:gap-5">
      {/* Cabeçalho do telemóvel (10) */}
      <header className="flex items-center gap-3 px-5 pt-[18px] lg:hidden">
        <Avatar name={producer.name} tone="own" size={46} />
        <div className="min-w-0 flex-1">
          <div className="text-[12px] text-ink3">Painel do produtor</div>
          <h1 className="m-0 truncate text-[15px] font-semibold">{producer.name}</h1>
        </div>
        <IconLink href="/" label="Modo comprador" variant="soft">
          <BasketIcon size={20} />
        </IconLink>
      </header>

      {/* Saudação do web (w07). A frase usa sempre to_confirm (secção 9). */}
      <div className="hidden lg:block">
        <h1 className="m-0 text-[34px] leading-[1.22] font-semibold tracking-[-0.025em]">Olá, {producer.name}</h1>
        <p aria-live="polite" className="m-0 text-[15px] leading-[1.55] text-ink3">
          {toConfirm > 0 && `Tem ${countWord(toConfirm, "pedido", "pedidos")} à espera de confirmação de pagamento.`}
        </p>
      </div>

      {/* Indicadores: telemóvel (10) */}
      <section aria-label="Resumo" className="px-5 pt-[22px] lg:hidden">
        <div className="text-[13px] text-ink3">A receber</div>
        <div className="text-[52px] leading-[60px] font-bold tracking-[-0.035em] max-[360px]:text-[44px]">
          {numbers ? formatKz(numbers.receivable) : missing(dashboard.isError)}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2 text-[13px] font-semibold">
          {numbers && <span className="flex h-[34px] items-center rounded-[11px] bg-warn-bg px-3 text-warn-ink">{numbers.to_confirm} por confirmar</span>}
          {counts.data && (
            <Link
              href="/painel/produtos"
              className="relative flex h-[34px] items-center rounded-[11px] bg-fill px-3 text-ink no-underline after:absolute after:-inset-y-[5px] after:inset-x-0 hover:text-ink"
            >
              {countWord(counts.data.active, "produto ativo", "produtos ativos")}
            </Link>
          )}
        </div>
      </section>

      {/* Indicadores: web (w07) */}
      <div className="hidden flex-wrap gap-3.5 lg:flex">
        <Ticket
          as="section"
          aria-label="Dinheiro"
          className="flex-[2_1_360px] lg:rounded-[28px]"
          footer={
            <div className="flex items-baseline justify-between gap-2.5 text-[13px]">
              <span className="text-ticket-ink2">Pagos (7 dias)</span>
              <strong className="text-[18px] font-bold">{numbers ? formatKz(numbers.paid_7d) : missing(dashboard.isError)}</strong>
            </div>
          }
        >
          <div className="text-[13px] text-ticket-ink2">A receber</div>
          <div className="text-[56px] leading-[68px] font-bold tracking-[-0.035em]">{numbers ? formatKz(numbers.receivable) : missing(dashboard.isError)}</div>
        </Ticket>
        <Tile tone="warn" label="Por confirmar" href={`/painel/pedidos?estado=${FILTER_SLUG.pending}`} note={toConfirm > 0 ? "Comprovativo recebido" : null}>
          {numbers ? numbers.to_confirm : missing(dashboard.isError)}
        </Tile>
        <Tile
          label="Produtos ativos"
          href="/painel/produtos"
          note={counts.data && counts.data.soldOut > 0 ? countWord(counts.data.soldOut, "esgotado", "esgotados") : null}
        >
          {counts.data ? counts.data.active : missing(counts.isError)}
        </Tile>
      </div>

      <div className="flex flex-col px-4 pt-[18px] lg:hidden">
        <ButtonLink href="/painel/produtos/novo" variant="soft" size="lg" icon={<Plus size={18} aria-hidden />}>
          Publicar produto
        </ButtonLink>
      </div>

      {/* Telemóvel: pedidos em curso e pagos recentemente (10) */}
      <section aria-labelledby={`${ids}-em-curso`} className="flex flex-col gap-2.5 px-4 pt-6 lg:hidden">
        <h2 id={`${ids}-em-curso`} className="m-0 mx-1 text-[18px] font-semibold">
          Pedidos em curso
        </h2>
        {inProgress.data ? (
          inProgress.data.length > 0 ? (
            inProgress.data.map((o) => <OrderCard key={o.id} order={o} now={now} />)
          ) : (
            <p className="m-0 text-[13px] text-ink3">Não tem pedidos em curso.</p>
          )
        ) : inProgress.isError ? (
          <LoadError onRetry={() => inProgress.refetch()} />
        ) : (
          <Skeleton className="h-40 w-full rounded-3xl" />
        )}
      </section>

      {!!paid.data?.length && (
        <section aria-labelledby={`${ids}-pagos`} className="flex flex-col px-5 pt-[22px] pb-3 lg:hidden">
          <div className="flex items-center justify-between">
            <h2 id={`${ids}-pagos`} className="m-0 text-[18px] font-semibold">
              Pagos recentemente
            </h2>
            <Link
              href={`/painel/pedidos?estado=${FILTER_SLUG.paid}`}
              className="inline-flex h-11 items-center text-[13px] font-semibold no-underline"
            >
              Ver todos
            </Link>
          </div>
          {paid.data.map((o) => (
            <PaidRow key={o.id} order={o} now={now} />
          ))}
        </section>
      )}

      {/* Web: pedidos recentes com filtros (w07) */}
      <section
        aria-labelledby={`${ids}-recentes`}
        className="hidden min-w-0 flex-col gap-3.5 rounded-[26px] bg-surface p-[22px] lg:flex"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id={`${ids}-recentes`} className="m-0 text-[20px] leading-[1.22] font-semibold tracking-[-0.01em]">
            Pedidos recentes
          </h2>
          <SegmentedControl label="Filtrar pedidos" value={filter} onChange={setFilter} options={RECENT_FILTERS} className="w-[300px]" />
        </div>
        {recent.data ? (
          recent.data.length > 0 ? (
            <div className={cn(recent.isPlaceholderData && "opacity-60")} aria-busy={recent.isPlaceholderData || undefined}>
              <OrdersTable orders={recent.data} now={now} caption="Pedidos recentes" />
            </div>
          ) : (
            <p className="m-0 py-6 text-center text-[13px] text-ink3">
              {filter === "all"
                ? "Ainda não recebeu pedidos."
                : filter === "pending"
                  ? "Não há pedidos pendentes."
                  : "Não há pedidos pagos por entregar."}
            </p>
          )
        ) : recent.isError ? (
          <LoadError onRetry={() => recent.refetch()} />
        ) : (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        )}
      </section>
    </div>
  );
}

/** Quadrado do w07: rótulo, número e nota, com ligação. */
function Tile({ label, children, note, tone, href }: { label: string; children: ReactNode; note: ReactNode; tone?: "warn"; href: string }) {
  const quiet = tone === "warn" ? "text-warn-ink" : "text-ink3";
  return (
    <Link
      href={href}
      className={cn(
        "flex flex-[1_1_180px] flex-col justify-center rounded-[28px] p-[22px] no-underline transition hover:brightness-95",
        tone === "warn" ? "bg-warn-bg text-warn-ink hover:text-warn-ink" : "bg-surface text-ink hover:text-ink",
      )}
    >
      <span className={cn("text-[13px]", quiet)}>{label}</span>
      <span className="text-[44px] leading-[54px] font-bold">{children}</span>
      {note && <span className={cn("text-[12px]", quiet)}>{note}</span>}
    </Link>
  );
}

function ValueSkeleton() {
  return <Skeleton className="inline-block h-7 w-12 align-middle" />;
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <p role="alert" className="m-0 text-[13px] text-bad-ink">
      Não foi possível carregar os pedidos.{" "}
      <button type="button" onClick={onRetry} className="inline-flex h-11 items-center font-semibold text-link underline">
        Tentar outra vez
      </button>
    </p>
  );
}
