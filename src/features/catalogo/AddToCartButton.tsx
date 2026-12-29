"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useCart, type CartItem } from "@/features/cesta/store";

type Props = { item: Omit<CartItem, "quantity">; className?: string };

/** Botão + dos cartões: junta uma unidade à cesta. Desativado quando está esgotado. */
export function AddToCartButton({ item, className }: Props) {
  const add = useCart((s) => s.add);
  const toast = useToast();
  const router = useRouter();
  const soldOut = item.stock <= 0;

  return (
    <button
      type="button"
      disabled={soldOut}
      aria-label={soldOut ? `${item.name} esgotado` : `Adicionar ${item.name} à cesta`}
      onClick={() => {
        add(item, 1);
        toast.show("Adicionado à cesta", {
          tone: "ok",
          action: { label: "Ver cesta", onClick: () => router.push("/cesta") },
        });
      }}
      className={cn(
        "flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-primary text-on-primary transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-fill disabled:text-ink3",
        className,
      )}
    >
      <Plus size={20} aria-hidden />
    </button>
  );
}
