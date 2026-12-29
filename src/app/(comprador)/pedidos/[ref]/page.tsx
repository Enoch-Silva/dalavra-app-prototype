import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { BuyerOrderView } from "@/features/pedidos/detalhe/BuyerOrderView";
import { loadOrderBundle } from "@/features/pedidos/detalhe/load";
import { OrderSkeleton } from "@/features/pedidos/detalhe/OrderSkeleton";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Pedido", robots: { index: false, follow: false } };

/** /pedidos/[ref]: detalhe e chat do pedido do comprador (14, 15, 27; w04 coluna direita). */
export default function BuyerOrderPage({ params }: PageProps<"/pedidos/[ref]">) {
  return (
    <Suspense fallback={<OrderSkeleton role="buyer" />}>
      <BuyerOrder params={params} />
    </Suspense>
  );
}

async function BuyerOrder({ params }: { params: PageProps<"/pedidos/[ref]">["params"] }) {
  const { ref } = await params;
  const { supabase, userId } = await requireUser(`/pedidos/${ref}`);
  // RLS: só as duas partes leem o pedido. Uma terceira conta recebe 404.
  const bundle = await loadOrderBundle(supabase, ref, userId);
  if (!bundle) notFound();
  if (bundle.role === "producer") redirect(`/painel/pedidos/${bundle.order.ref}`);
  return <BuyerOrderView bundle={bundle} />;
}
