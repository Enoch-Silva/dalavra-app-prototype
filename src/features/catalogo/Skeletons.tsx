import { LoadingText, Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";
import { gridClass } from "./ProductCard";

export function ProductCardSkeleton({ tall, className }: { tall?: boolean; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2 lg:gap-2.5", className)}>
      <Skeleton className={cn("h-[186px] rounded-[20px] lg:rounded-[22px]", tall ? "lg:h-[230px]" : "lg:h-[200px]")} />
      <div className="flex flex-col gap-1.5 px-0.5">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-3 w-3/4" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count, size = "catalog", className }: { count: number; size?: "catalog" | "wide"; className?: string }) {
  const wide = size === "wide";
  return (
    <div className={cn(gridClass, wide ? "lg:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]" : "lg:grid-cols-[repeat(auto-fill,minmax(190px,1fr))]", className)}>
      {Array.from({ length: count }, (_, i) => (
        <ProductCardSkeleton key={i} tall={wide} className={i >= 4 ? "hidden lg:flex" : undefined} />
      ))}
    </div>
  );
}

/** Enquanto o catálogo chega: imita o título, a pesquisa, as categorias, a coluna de filtros e a grelha. */
export function CatalogSkeleton() {
  return (
    <div aria-busy="true">
      <LoadingText>A carregar produtos…</LoadingText>
      {/* Mesmas alturas do conteúdo real, para a página não saltar quando ele chega. */}
      <div className="lg:hidden">
        <h1 className="m-0 px-5 pt-[18px] pb-1 text-[29px] leading-9 font-semibold tracking-[-0.025em]">
          Produtos frescos
          <span className="flex h-11 items-center">
            <Skeleton className="h-7 w-44" />
          </span>
        </h1>
        <div className="flex gap-2 px-5 pt-1">
          <Skeleton className="h-[54px] flex-1 rounded-[17px]" />
          <Skeleton className="size-[54px] rounded-[17px]" />
        </div>
      </div>
      <div className="pt-5 lg:pt-11">
        <Skeleton className="mb-3.5 hidden h-7 w-64 lg:block" />
        <div className="flex gap-3 overflow-hidden px-5 lg:px-0">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex shrink-0 flex-col items-center gap-[7px] lg:flex-1 lg:items-start lg:gap-2">
              <Skeleton className="size-[68px] rounded-[22px] lg:h-[120px] lg:w-full lg:rounded-[24px]" />
              <Skeleton className="h-[15px] w-12 lg:h-5" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2.5 px-5 pt-[22px] lg:hidden">
        <Skeleton className="h-[232px] rounded-[26px]" />
        <Skeleton className="h-12 w-2/3" />
      </div>
      <div className="px-5 pt-[18px] lg:flex lg:items-start lg:gap-6 lg:px-0 lg:pt-11">
        <Skeleton className="hidden h-[640px] w-[244px] shrink-0 rounded-[26px] lg:block" />
        <div className="min-w-0 flex-1">
          <Skeleton className="mb-[18px] hidden h-[54px] rounded-[17px] lg:block" />
          <div className="mb-1.5 flex h-11 items-center justify-between lg:mb-[18px]">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="hidden h-11 w-40 lg:block" />
          </div>
          <ProductGridSkeleton count={8} />
        </div>
      </div>
    </div>
  );
}

/** Detalhe do produto a carregar (02, w02). */
export function ProductDetailSkeleton() {
  return (
    <div aria-busy="true">
      <LoadingText>A carregar o produto…</LoadingText>
      <Skeleton className="mt-2.5 mb-[22px] hidden h-6 w-72 lg:block" />
      <div className="lg:flex lg:items-start lg:gap-10">
        <Skeleton className="h-[420px] rounded-none lg:h-[520px] lg:flex-[1_1_520px] lg:rounded-[32px]" />
        <div className="relative -mt-[30px] flex flex-col gap-4 rounded-t-[30px] bg-bg px-5 pt-6 lg:mt-0 lg:flex-[1_1_420px] lg:gap-[18px] lg:rounded-none lg:p-0">
          <Skeleton className="h-9 w-3/4 lg:h-12" />
          <Skeleton className="h-10 w-1/2" />
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-[68px] rounded-[18px]" />
            <Skeleton className="h-[68px] rounded-[18px]" />
            <Skeleton className="h-[68px] rounded-[18px]" />
          </div>
          <Skeleton className="h-16" />
          <Skeleton className="hidden h-[68px] rounded-[26px] lg:block" />
          <Skeleton className="h-[74px]" />
          <Skeleton className="h-36" />
        </div>
      </div>
    </div>
  );
}

/** Página do produtor a carregar. */
export function ProducerSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-5">
      <LoadingText>A carregar o produtor…</LoadingText>
      <Skeleton className="mx-4 mt-3.5 size-11 lg:hidden" />
      <Skeleton className="hidden h-6 w-56 lg:block" />
      <div className="flex flex-col gap-4 px-5 lg:flex-row lg:gap-6 lg:px-0">
        <Skeleton className="h-40 rounded-[24px] lg:flex-[1_1_420px]" />
        <Skeleton className="h-40 rounded-[24px] lg:flex-[1_1_380px]" />
      </div>
      <div className="px-5 lg:px-0">
        <Skeleton className="mb-3.5 h-6 w-48" />
        <ProductGridSkeleton count={8} />
      </div>
    </div>
  );
}
