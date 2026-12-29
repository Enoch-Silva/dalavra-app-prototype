"use client";

import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { Notice } from "@/components/ui/Notice";
import { OfflineBanner } from "@/features/catalogo/OfflineBanner";
import { useCatalogSavedAt, useRecentlyViewed } from "@/features/catalogo/offline-store";
import { gridClass, ProductCard } from "@/features/catalogo/ProductCard";
import { formatTime } from "@/lib/dates";

/**
 * Página que o service worker mostra quando uma página não abre sem rede (não guardada, ou com
 * sessão, que nunca se guarda). Junta as peças do ecrã 26: a faixa «Sem internet» e, se houver,
 * os «Vistos recentemente» guardados no telemóvel (dados públicos do catálogo).
 */
export function OfflineFallback() {
  const recent = useRecentlyViewed();
  const savedAt = useCatalogSavedAt();
  const hasRecent = recent.length > 0;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[1200px] flex-col gap-4 pb-8 lg:px-5">
      <header className="flex h-[72px] items-center px-5 lg:px-0">
        <Logo />
      </header>

      <OfflineBanner heading="h1">
        {hasRecent
          ? `${savedAt ? `A mostrar os produtos guardados às ${formatTime(savedAt)}.` : "A mostrar os produtos guardados."} Os preços podem ter mudado.`
          : "Esta página ainda não foi guardada no telemóvel. Volte a tentar quando tiver ligação."}
      </OfflineBanner>

      {hasRecent && (
        <section aria-labelledby="offline-vistos" className="flex flex-col gap-3 px-5 pt-0.5 lg:px-0">
          <h2 id="offline-vistos" className="m-0 text-[18px] font-semibold lg:text-[22px]">
            Vistos recentemente
          </h2>
          <ul role="list" className={gridClass}>
            {recent.map((p) => (
              <li key={p.id} className="flex min-w-0">
                <ProductCard product={p} variant="compact" className="w-full" />
              </li>
            ))}
          </ul>
          <Notice tone="help" className="mt-1.5">
            Pode juntar produtos à cesta. Para enviar o pedido, precisa de internet — a cesta fica guardada até lá.
          </Notice>
        </section>
      )}

      <Link href="/" className="flex min-h-11 items-center self-center px-3 text-[14px] font-semibold">
        Ir para o início
      </Link>
    </main>
  );
}
