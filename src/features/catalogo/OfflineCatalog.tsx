"use client";

import { useEffect, type ReactNode } from "react";
import { Notice } from "@/components/ui";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/dates";
import { useOnline } from "@/lib/use-online";
import { OfflineBanner } from "./OfflineBanner";
import { rememberCatalogTime, useCatalogSavedAt, useRecentlyViewed } from "./offline-store";
import { gridClass, ProductCard } from "./ProductCard";

/**
 * Ecrã 26 (catálogo sem rede). Com rede mostra o início normal. Sem rede mostra a faixa «Sem internet»
 * com a hora dos dados guardados e, se houver, «Vistos recentemente» no lugar do catálogo.
 * O catálogo fica no DOM (escondido) para voltar sem recarregar quando a rede regressa.
 */
export function OfflineCatalog({ children }: { children: ReactNode }) {
  const online = useOnline();
  const recent = useRecentlyViewed();
  const savedAt = useCatalogSavedAt();
  const showRecent = !online && recent.length > 0;

  return (
    <>
      {!online && (
        <OfflineBanner className="mt-3.5 lg:mt-0 lg:mb-10">
          {savedAt ? `A mostrar os produtos guardados às ${formatTime(savedAt)}.` : "A mostrar os produtos guardados."} Os preços podem ter mudado.
        </OfflineBanner>
      )}

      {showRecent && (
        <section aria-labelledby="vistos-titulo" className="flex flex-col gap-3 px-5 pt-5 pb-4 lg:px-0">
          <h2 id="vistos-titulo" className="m-0 text-[18px] font-semibold lg:text-[22px]">
            Vistos recentemente
          </h2>
          <ul role="list" className={cn(gridClass, "lg:grid-cols-[repeat(auto-fill,minmax(190px,1fr))]")}>
            {recent.map((p) => (
              <li key={p.id} className="min-w-0">
                <ProductCard product={p} variant="compact" />
              </li>
            ))}
          </ul>
          <Notice tone="help" className="mt-1.5">
            Pode juntar produtos à cesta. Para enviar o pedido, precisa de internet — a cesta fica guardada até lá.
          </Notice>
        </section>
      )}

      <div hidden={showRecent} className="flex flex-col">
        {children}
      </div>
    </>
  );
}

/** Guarda a hora a que esta lista foi carregada (a página guardada pelo service worker traz a sua). */
export function RememberCatalogTime({ at }: { at: string }) {
  useEffect(() => rememberCatalogTime(at), [at]);
  return null;
}
