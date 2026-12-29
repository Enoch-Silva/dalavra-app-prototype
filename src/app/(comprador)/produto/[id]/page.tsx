import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ImageHints } from "@/features/catalogo/ImageHints";
import { ProductDetailView } from "@/features/catalogo/ProductDetailView";
import { getProductDetail } from "@/features/catalogo/queries";
import { ProductDetailSkeleton } from "@/features/catalogo/Skeletons";
import { excerpt, placeText } from "@/features/catalogo/text";
import { productImageUrl } from "@/lib/env";
import { formatKz, formatUnit } from "@/lib/format";

/**
 * Metadados e imagem de partilha (WhatsApp). Lê params e a base de dados: com Cache Components isto
 * corre no pedido, junto com o corpo da página (que também é dinâmico). Para browsers os metadados
 * chegam em streaming; para os robôs de pré-visualização (WhatsApp, Facebook…) o Next espera por eles.
 */
export async function generateMetadata({ params }: PageProps<"/produto/[id]">): Promise<Metadata> {
  const { id } = await params;
  const product = await getProductDetail(id);
  if (!product) notFound();

  const title = `${product.name} · ${formatKz(product.price)}${formatUnit(product.unit)}`;
  const place = placeText(product.producer.municipality, product.producer.province);
  const description = excerpt(
    product.description?.trim() || `Vendido por ${product.producer.name}${place ? `, ${place}` : ""}.`,
  );
  const image = productImageUrl(product.images[0]);
  const url = `/produto/${product.id}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "pt_AO",
      siteName: "daLavra",
      url,
      title,
      description,
      images: image ? [{ url: image, alt: product.name }] : undefined,
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : undefined },
  };
}

async function Product({ params }: { params: PageProps<"/produto/[id]">["params"] }) {
  const { id } = await params;
  const product = await getProductDetail(id);
  if (!product) notFound();
  return <ProductDetailView product={product} />;
}

/** Detalhe do produto (02, w02). */
export default function ProductPage({ params }: PageProps<"/produto/[id]">) {
  return (
    <>
      <ImageHints />
      <Suspense fallback={<ProductDetailSkeleton />}>
        <Product params={params} />
      </Suspense>
    </>
  );
}
