import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { loadOrderBundle } from "@/features/pedidos/detalhe/load";
import { OrderSkeleton } from "@/features/pedidos/detalhe/OrderSkeleton";
import { ProducerOrderView } from "@/features/pedidos/detalhe/ProducerOrderView";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Pedido recebido", robots: { index: false, follow: false } };

/** /painel/pedidos/[ref]: pedido recebido e chat (11, 16; w08 lado a lado). */
export default function ProducerOrderPage({ params }: PageProps<"/painel/pedidos/[ref]">) {
  return (
    <Suspense fallback={<OrderSkeleton role="producer" />}>
      <ProducerOrder params={params} />
    </Suspense>
  );
}

async function ProducerOrder({ params }: { params: PageProps<"/painel/pedidos/[ref]">["params"] }) {
  const { ref } = await params;
  const { supabase, userId } = await requireUser(`/painel/pedidos/${ref}`);
  // RLS: só as duas partes leem o pedido. Uma terceira conta recebe 404.
  const bundle = await loadOrderBundle(supabase, ref, userId);
  if (!bundle) notFound();
  if (bundle.role === "buyer") redirect(`/pedidos/${bundle.order.ref}`);
  return <ProducerOrderView bundle={bundle} />;
}
