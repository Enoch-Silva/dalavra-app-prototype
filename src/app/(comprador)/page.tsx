import { Suspense } from "react";
import { Catalog } from "@/features/catalogo/Catalog";
import { CatalogErrorBoundary } from "@/features/catalogo/CatalogError";
import { MobileHomeHeader, SellBanner } from "@/features/catalogo/Home";
import { ImageHints } from "@/features/catalogo/ImageHints";
import { OfflineCatalog } from "@/features/catalogo/OfflineCatalog";
import { CatalogSkeleton } from "@/features/catalogo/Skeletons";
import { WebHero } from "@/features/catalogo/WebHero";

/**
 * Início (01, w01, 26). A página é síncrona: cabeçalho, hero e faixa «Quero vender» ficam na parte
 * pré-renderizada; o catálogo (filtros da URL + dados) chega depois, dentro de <Suspense>.
 */
export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <>
      <ImageHints />
      <MobileHomeHeader />
      <OfflineCatalog>
        <WebHero />
        <CatalogErrorBoundary>
          <Suspense fallback={<CatalogSkeleton />}>
            <Catalog searchParams={searchParams} />
          </Suspense>
        </CatalogErrorBoundary>
        <SellBanner />
      </OfflineCatalog>
    </>
  );
}
