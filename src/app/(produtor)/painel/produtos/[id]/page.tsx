import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireProducer } from "@/lib/auth";
import { ProductForm } from "@/features/produtor/ProductForm";
import { loadEditableProduct, loadProductFormData } from "@/features/produtor/server";
import { ProductFormSkeleton } from "@/features/produtor/skeletons";

export const metadata: Metadata = { title: "Editar produto" };

/** /painel/produtos/[id]: o formulário do 13/w10 para editar e apagar (por desenhar, secção 9). */
export default function EditProductPage({ params }: PageProps<"/painel/produtos/[id]">) {
  return (
    <Suspense fallback={<ProductFormSkeleton />}>
      <EditProductContent params={params} />
    </Suspense>
  );
}

async function EditProductContent({ params }: { params: PageProps<"/painel/produtos/[id]">["params"] }) {
  const { id } = await params;
  const { supabase, producer } = await requireProducer(`/painel/produtos/${id}`);
  const [data, product] = await Promise.all([loadProductFormData(supabase, producer), loadEditableProduct(supabase, producer.id, id)]);
  if (!product) notFound();
  // A chave muda depois de gravar: o formulário volta a nascer com os dados novos
  // (as rotas visitadas ficam guardadas com <Activity>).
  return <ProductForm key={product.updated_at} producer={data.producer} categories={data.categories} product={product} />;
}
