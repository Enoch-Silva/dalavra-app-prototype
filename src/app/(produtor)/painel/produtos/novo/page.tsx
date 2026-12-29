import type { Metadata } from "next";
import { Suspense } from "react";
import { requireProducer } from "@/lib/auth";
import { ProductForm } from "@/features/produtor/ProductForm";
import { loadProductFormData } from "@/features/produtor/server";
import { ProductFormSkeleton } from "@/features/produtor/skeletons";

export const metadata: Metadata = { title: "Novo produto" };

/** /painel/produtos/novo (13, w10). */
export default function NewProductPage() {
  return (
    <Suspense fallback={<ProductFormSkeleton />}>
      <NewProductContent />
    </Suspense>
  );
}

async function NewProductContent() {
  const { supabase, producer } = await requireProducer("/painel/produtos/novo");
  const data = await loadProductFormData(supabase, producer);
  return <ProductForm producer={data.producer} categories={data.categories} product={null} />;
}
