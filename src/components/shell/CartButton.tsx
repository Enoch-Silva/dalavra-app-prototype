"use client";

import Link from "next/link";
import { cn } from "@/lib/cn";
import { useCartCount } from "@/features/cesta/store";
import { BasketIcon } from "@/components/ui/icons";
import { barAction } from "./WebBar";

const cartLabel = (count: number) => (count ? `Cesta, ${count} ${count === 1 ? "artigo" : "artigos"}` : "Cesta");

/** Botão da cesta com o número de artigos (cabeçalho mobile do 01). */
export function CartButton({ className }: { className?: string }) {
  const count = useCartCount();
  return (
    <Link
      href="/cesta"
      aria-label={cartLabel(count)}
      className={cn(
        "relative flex size-[46px] shrink-0 items-center justify-center rounded-[15px] bg-surface text-ink no-underline hover:bg-fill",
        className,
      )}
    >
      <BasketIcon size={22} />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-[5px] -right-[5px] flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-bg bg-primary px-[3px] text-[11px] font-bold text-on-primary"
        >
          {count}
        </span>
      )}
    </Link>
  );
}

/** A mesma cesta como ação principal do cabeçalho web. */
export function CartAction() {
  const count = useCartCount();
  return (
    <Link href="/cesta" aria-label={cartLabel(count)} className={barAction}>
      <BasketIcon size={20} className="text-link" />
      Cesta
      {count > 0 && (
        <span
          aria-hidden="true"
          className="-mr-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-primary px-1.5 text-[12px] font-bold text-on-primary"
        >
          {count}
        </span>
      )}
    </Link>
  );
}
