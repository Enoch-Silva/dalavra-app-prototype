import type { Metadata } from "next";
import { Suspense } from "react";
import { requireProducer } from "@/lib/auth";
import { OrdersList } from "@/features/produtor/OrdersList";
import { filterFromSlug } from "@/features/produtor/orders";
import { fetchOrdersPage } from "@/features/produtor/queries";
import { DashboardSkeleton } from "@/features/produtor/skeletons";

export const metadata: Metadata = { title: "Pedidos" };

/** /painel/pedidos: todos os pedidos do produtor, com filtros (?estado=pendente|pago|combinado|entregue|cancelado). */
export default function ProducerOrdersPage({ searchParams }: PageProps<"/painel/pedidos">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <OrdersContent searchParams={searchParams} />
    </Suspense>
  );
}

async function OrdersContent({ searchParams }: { searchParams: PageProps<"/painel/pedidos">["searchParams"] }) {
  const [{ estado }, { supabase, producer }] = await Promise.all([searchParams, requireProducer("/painel/pedidos")]);
  const filter = filterFromSlug(estado);
  const initialPage = await fetchOrdersPage(supabase, producer.id, filter, null).catch(() => null);
  // A chave muda quando se chega com outro filtro (ex.: «Ver todos» dos pagos): lista nova.
  return <OrdersList key={filter} producerId={producer.id} initialFilter={filter} initialPage={initialPage} />;
}
