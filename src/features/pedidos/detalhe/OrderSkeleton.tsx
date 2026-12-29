import { LoadingText, Skeleton } from "@/components/ui/Skeleton";

/** Enquanto o pedido chega: cabeçalho, topo e balões (telemóvel) ou duas colunas (web). */
export function OrderSkeleton({ role }: { role: "buyer" | "producer" }) {
  return (
    <div className="flex h-dvh flex-col lg:h-auto lg:gap-4">
      <LoadingText>A carregar o pedido…</LoadingText>
      {role === "producer" && <Skeleton className="hidden h-12 w-72 lg:block" />}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:items-start lg:gap-4">
        <div className="flex min-h-0 flex-1 flex-col gap-3 bg-bg lg:h-[640px] lg:flex-[999_1_420px] lg:rounded-[26px] lg:bg-surface lg:p-4">
          <div className="flex items-center gap-3 px-3 pt-3.5 pb-2.5 lg:p-0">
            <Skeleton className="size-11 rounded-[14px]" />
            <div className="flex flex-1 flex-col gap-1.5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
          <Skeleton className="mx-3.5 h-[166px] rounded-[22px] lg:hidden" />
          <div className="mt-auto flex flex-col gap-2.5 px-3.5 pb-3">
            <Skeleton className="h-16 w-60 rounded-[22px]" />
            <Skeleton className="h-12 w-48 self-end rounded-[22px]" />
          </div>
        </div>
        <div className="hidden flex-col gap-3.5 lg:flex lg:flex-[1_1_280px]">
          <Skeleton className="h-48 rounded-[26px]" />
          <Skeleton className="h-40 rounded-[26px]" />
        </div>
      </div>
    </div>
  );
}
