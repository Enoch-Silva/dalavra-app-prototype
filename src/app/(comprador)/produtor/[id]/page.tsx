import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ImageHints } from "@/features/catalogo/ImageHints";
import { ProducerView } from "@/features/catalogo/ProducerView";
import { getProducerDetail, getProducerProducts } from "@/features/catalogo/queries";
import { ProducerSkeleton } from "@/features/catalogo/Skeletons";
import { excerpt, placeText } from "@/features/catalogo/text";
import { productImageUrl } from "@/lib/env";

/** Metadados e imagem de partilha: a foto do produto mais recente do produtor. */
export async function generateMetadata({ params }: PageProps<"/produtor/[id]">): Promise<Metadata> {
  const { id } = await params;
  const [producer, products] = await Promise.all([getProducerDetail(id), getProducerProducts(id)]);
  if (!producer) notFound();

  const place = placeText(producer.municipality, producer.province);
  const title = producer.name;
  const description = excerpt(producer.description?.trim() || `Produtos frescos de ${producer.name}${place ? `, ${place}` : ""}.`);
  const image = productImageUrl(products.find((p) => p.imagePath)?.imagePath);
  const url = `/produtor/${producer.id}`;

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
      images: image ? [{ url: image, alt: producer.name }] : undefined,
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : undefined },
  };
}

async function Producer({ params }: { params: PageProps<"/produtor/[id]">["params"] }) {
  const { id } = await params;
  const [producer, products] = await Promise.all([getProducerDetail(id), getProducerProducts(id)]);
  if (!producer) notFound();
  return <ProducerView producer={producer} products={products} />;
}

/** Página do produtor (por desenhar): destino de «Ver todos» no detalhe do produto. */
export default function ProducerPage({ params }: PageProps<"/produtor/[id]">) {
  return (
    <>
      <ImageHints />
      <Suspense fallback={<ProducerSkeleton />}>
        <Producer params={params} />
      </Suspense>
    </>
  );
}
