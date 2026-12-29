import { LoadingText, Skeleton } from "@/components/ui";

/** Enquanto o formulário de produto carrega (13, w10). */
export function ProductFormSkeleton() {
  return (
    <div className="flex flex-col gap-[18px] px-5 pt-4 lg:px-0 lg:pt-0">
      <LoadingText />
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-3 gap-2.5 lg:max-w-[420px]">
        <Skeleton className="aspect-square rounded-[20px]" />
        <Skeleton className="aspect-square rounded-[20px]" />
        <Skeleton className="aspect-square rounded-[20px]" />
      </div>
      <Skeleton className="h-[52px] w-full" />
      <Skeleton className="h-[52px] w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-32 w-full rounded-3xl" />
    </div>
  );
}

/** Painel e lista de pedidos. */
export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4 px-5 pt-5 lg:px-0 lg:pt-0">
      <LoadingText />
      <Skeleton className="h-11 w-64" />
      <Skeleton className="h-[112px] rounded-3xl lg:hidden" />
      <div className="hidden grid-cols-[2fr_1fr_1fr] gap-3.5 lg:grid">
        <Skeleton className="h-[164px] rounded-[28px]" />
        <Skeleton className="h-[164px] rounded-[28px]" />
        <Skeleton className="h-[164px] rounded-[28px]" />
      </div>
      <Skeleton className="h-40 w-full rounded-3xl" />
      <Skeleton className="h-40 w-full rounded-3xl" />
    </div>
  );
}
