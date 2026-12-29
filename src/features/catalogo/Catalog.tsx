import { Search } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui";
import { cn } from "@/lib/cn";
import { plural } from "@/lib/format";
import { CatalogNav, ResultsRegion } from "./CatalogNav";
import { CatalogSearch } from "./CatalogSearch";
import { CategoryNav } from "./CategoryNav";
import { FilterPanel } from "./FilterPanel";
import { hasAnyFilter, parseFilters, resolveFilters, serializeFilters, type CatalogFilters } from "./filters";
import { LoadMore } from "./LoadMore";
import { MobileFilters } from "./MobileFilters";
import { RememberCatalogTime } from "./OfflineCatalog";
import { SellCard } from "./Home";
import { ProductCard, ProductGrid } from "./ProductCard";
import { fetchCatalogPage, getReferenceData } from "./queries";
import { SortSelect } from "./SortSelect";

/** Sem resultados (por desenhar): EmptyState com «Limpar filtros». */
function NoResults({ filters }: { filters: CatalogFilters }) {
  const filtered = hasAnyFilter(filters);
  return (
    <EmptyState
      icon={<Search size={26} />}
      title={filtered ? "Não encontrámos produtos" : "Ainda não há produtos à venda"}
      action={
        filtered ? (
          <ButtonLink href="/" scroll={false}>
            Limpar filtros
          </ButtonLink>
        ) : undefined
      }
    >
      {filtered ? "Experimente outra pesquisa ou limpe os filtros." : undefined}
    </EmptyState>
  );
}

/**
 * Parte dinâmica do início: lê os filtros da URL e a primeira página do catálogo no servidor.
 * Fica dentro de <Suspense> (Cache Components): searchParams e dados só existem no pedido.
 */
export async function Catalog({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // Primeiro os searchParams: na pré-renderização nunca resolvem, por isso nada abaixo corre na build.
  const params = await searchParams;
  const ref = await getReferenceData();
  const filters = resolveFilters(parseFilters(params), ref);
  const page = await fetchCatalogPage(filters, ref, null, true);
  const search = serializeFilters(filters);
  const total = page.total ?? page.items.length;
  // Hora a que esta lista foi carregada (mostrada sem rede, ecrã 26).
  const loadedAt = new Date().toISOString();

  return (
    <CatalogNav>
      <RememberCatalogTime at={loadedAt} />
      <MobileFilters key={`m-${search}`} filters={filters} provinces={ref.provinces} municipalities={ref.municipalities} />
      <CategoryNav filters={filters} categories={ref.categories} />

      {page.items.length > 0 && (
        <ResultsRegion className="px-5 pt-[22px] lg:hidden">
          <ProductCard product={page.items[0]} variant="featured" priority />
        </ResultsRegion>
      )}

      <section id="catalogo" aria-labelledby="prod-titulo" className="scroll-mt-4 px-5 lg:scroll-mt-0 pt-[18px] lg:flex lg:items-start lg:gap-6 lg:px-0 lg:pt-11">
        <FilterPanel key={`w-${search}`} filters={filters} provinces={ref.provinces} municipalities={ref.municipalities} />

        <div className="flex min-w-0 flex-1 flex-col gap-1.5 lg:gap-[18px]">
          <CatalogSearch filters={filters} />
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="sr-only items-baseline gap-2.5 lg:not-sr-only lg:flex">
              <h2 id="prod-titulo" className="m-0 text-[22px] leading-[1.22] font-semibold tracking-[-0.01em]">
                Produtos frescos
              </h2>
              <span aria-live="polite" className="text-[13px] text-ink3">
                {plural(total, "produto", "produtos")}
              </span>
            </div>
            <SortSelect filters={filters} />
          </div>

          <ResultsRegion>
            {page.items.length > 0 ? (
              <>
                <ProductGrid products={page.items} priorityCount={2} skipFirstOnMobile>
                  {/* O primeiro está em destaque: com um número par na grelha, a faixa ocupa a linha toda. */}
                  <li className={cn("min-w-0 lg:hidden", page.items.length % 2 === 1 && "col-span-2")}>
                    <SellCard />
                  </li>
                </ProductGrid>
                <LoadMore key={search} search={search} cursor={page.nextCursor} shownIds={page.items.map((p) => p.id)} />
              </>
            ) : (
              <>
                <NoResults filters={filters} />
                <SellCard className="mt-[18px] h-auto lg:hidden" />
              </>
            )}
          </ResultsRegion>
        </div>
      </section>
    </CatalogNav>
  );
}
