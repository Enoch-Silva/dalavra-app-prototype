"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, QtyStepper, useToast } from "@/components/ui";
import { BasketIcon } from "@/components/ui/icons";
import { useCart } from "@/features/cesta/store";
import { formatKz } from "@/lib/format";
import { rememberProduct } from "./offline-store";
import { cartItemOf, type CatalogProduct } from "./types";

/**
 * Barra escura com a quantidade e «Adicionar · 3.000 Kz».
 * Telemóvel (02): fixa em baixo. Web (w02): na coluna do texto.
 * Também guarda o produto em «Vistos recentemente» (ecrã 26).
 */
export function BuyBox({ product }: { product: CatalogProduct }) {
  const [qty, setQty] = useState(1);
  const add = useCart((s) => s.add);
  const toast = useToast();
  const router = useRouter();
  const soldOut = product.stock <= 0;
  const total = formatKz(product.price * qty);

  useEffect(() => rememberProduct(product), [product]);

  function addToCart() {
    add(cartItemOf(product), qty);
    toast.show("Adicionado à cesta", { tone: "ok", action: { label: "Ver cesta", onClick: () => router.push("/cesta") } });
  }

  return (
    <div className="on-dark fixed inset-x-3.5 bottom-[max(14px,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-[600px] items-center gap-2 rounded-[26px] bg-bar p-2 lg:static lg:mx-0 lg:max-w-none lg:flex-wrap">
      {!soldOut && <QtyStepper value={qty} onChange={setQty} unit={product.unit} name={product.name} max={product.stock} tone="bar" />}
      <Button
        variant="sprout"
        disabled={soldOut}
        onClick={addToCart}
        aria-label={soldOut ? undefined : `Adicionar à cesta, ${total}`}
        className="min-h-[52px] min-w-0 flex-1 rounded-[19px] whitespace-nowrap lg:flex-[1_1_240px]"
      >
        {soldOut ? (
          "Esgotado"
        ) : (
          <>
            <BasketIcon size={18} className="hidden lg:block" />
            <span>
              Adicionar<span className="hidden lg:inline"> à cesta</span> · {total}
            </span>
          </>
        )}
      </Button>
    </div>
  );
}
