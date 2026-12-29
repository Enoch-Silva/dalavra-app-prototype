import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingText, Skeleton } from "@/components/ui";
import { requireProducer } from "@/lib/auth";
import { ProductList } from "@/features/produtor/ProductList";
import { fetchMyProducts } from "@/features/produtor/queries";

export const metadata: Metadata = { title: "Os meus produtos" };

/** /painel/produtos (12, w09). */
export default function ProductsPage() {
  return (
    <Suspense fallback={<ProductsSkeleton />}>
      <ProductsContent />
    </Suspense>
  );
}

async function ProductsContent() {
  const { supabase, producer } = await requireProducer("/painel/produtos");
  // Primeira pintura com os dados do servidor; se falhar, o cliente tenta outra vez.
  const initial = await fetchMyProducts(supabase, producer.id).catch(() => null);
  return (
    <ProductList
      producer={{ id: producer.id, pickup_enabled: producer.pickup_enabled, delivery_enabled: producer.delivery_enabled }}
      initial={initial}
    />
  );
}

function ProductsSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-5 pt-5 lg:px-0 lg:pt-0">
      <LoadingText />
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-40" />
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-[72px] w-full rounded-[14px]" />
      ))}
    </div>
  );
}
