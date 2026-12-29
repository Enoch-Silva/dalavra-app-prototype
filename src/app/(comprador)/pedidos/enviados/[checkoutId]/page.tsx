import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SentOrders, SentOrdersSkeleton } from "@/features/pedidos/SentOrders";

export const metadata: Metadata = { title: "Pedidos enviados" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** «Pedidos enviados» (04). No web: faixa verde do w04 (no layout) e o que fazer em cada pedido, à direita da lista. */
export default function SentOrdersPage({ params }: PageProps<"/pedidos/enviados/[checkoutId]">) {
  return (
    <Suspense fallback={<SentOrdersSkeleton />}>
      <SentOrdersContent params={params} />
    </Suspense>
  );
}

async function SentOrdersContent({ params }: Pick<PageProps<"/pedidos/enviados/[checkoutId]">, "params">) {
  const { checkoutId } = await params;
  if (!UUID.test(checkoutId)) notFound();
  return <SentOrders checkoutId={checkoutId} />;
}
