"use client";

import { useState, useTransition } from "react";
import { Button, useToast } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { plural } from "@/lib/format";
import { loadMoreProducts } from "./actions";
import { ProductGrid } from "./ProductCard";
import type { CatalogProduct } from "./types";

type Props = {
  /** Filtros da URL na forma canónica (o pai usa-os também como key: mudar de filtros recomeça). */
  search: string;
  cursor: string | null;
  /** ids já mostrados na primeira página. */
  shownIds: string[];
};

/** «Ver mais produtos» (w01): junta a página seguinte por baixo, pelo cursor. */
export function LoadMore({ search, cursor: initialCursor, shownIds }: Props) {
  const [items, setItems] = useState<CatalogProduct[]>([]);
  const [cursor, setCursor] = useState(initialCursor);
  const [status, setStatus] = useState("");
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  function more() {
    if (!cursor) return;
    startTransition(async () => {
      try {
        const page = await loadMoreProducts(search, cursor);
        const seen = new Set([...shownIds, ...items.map((p) => p.id)]);
        const fresh = page.items.filter((p) => !seen.has(p.id));
        setItems((prev) => [...prev, ...fresh]);
        setCursor(page.nextCursor);
        setStatus(`Mais ${plural(fresh.length, "produto", "produtos")}.`);
      } catch {
        toast.error(errorMessage(null).message);
      }
    });
  }

  return (
    <>
      {items.length > 0 && <ProductGrid products={items} className="mt-[18px] lg:mt-6" />}
      <p role="status" className="sr-only">
        {status}
      </p>
      {cursor && (
        <div className="flex justify-center pt-[26px]">
          <Button variant="soft" loading={pending} onClick={more} className="px-6">
            Ver mais produtos
          </Button>
        </div>
      )}
    </>
  );
}
