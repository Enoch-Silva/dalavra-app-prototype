"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useCartNotices } from "./notices";
import { findCheckoutProducers, revalidateCart } from "./revalidate";
import type { AddressOption } from "./rules";
import { diffCart, fetchCartSnapshot, type CartSnapshot } from "./snapshot";
import { useCart, type CartItem } from "./store";

export const cartSnapshotKey = ["cesta", "revalidar"] as const;

/**
 * Atualiza a cesta com o que o servidor disse: preço, stock, nome, entrega; baixa as quantidades acima do stock.
 * Guarda o que mudou para a página mostrar. (Mudar a cesta põe o checkoutId a null: é outra cesta.)
 */
export function applySnapshot(snap: CartSnapshot) {
  const cart = useCart.getState();
  const diff = diffCart(cart.items, snap);
  for (const p of diff.patches) cart.refresh(p.productId, p.patch);
  for (const c of diff.clamps) cart.setQuantity(c.productId, c.quantity);
  useCartNotices.getState().merge(diff.notices);
}

/**
 * Revalida a cesta com o servidor sempre que a página abre (e quando entram produtos novos ou depois de um envio
 * falhado). Se um envio anterior já tinha criado os pedidos, chama onRecovered em vez de revalidar.
 */
export function useCartSnapshot(
  items: Record<string, CartItem>,
  opts: { enabled: boolean; userId: string | null; onRecovered: (checkoutId: string, producerIds: string[]) => void },
) {
  const { productIds, producerIds } = useMemo(() => {
    const list = Object.values(items);
    return {
      productIds: [...new Set(list.map((i) => i.productId))].sort(),
      producerIds: [...new Set(list.map((i) => i.producerId))].sort(),
    };
  }, [items]);
  const onRecovered = useRef(opts.onRecovered);
  useEffect(() => {
    onRecovered.current = opts.onRecovered;
  });

  return useQuery({
    queryKey: [...cartSnapshotKey, productIds.join(","), producerIds.join(","), opts.userId],
    queryFn: async (): Promise<CartSnapshot | null> => {
      const supabase = createClient();
      const result = await revalidateCart({
        checkoutId: useCart.getState().checkoutId,
        userId: opts.userId,
        findCheckout: (id) => findCheckoutProducers(supabase, id, opts.userId!),
        fetchSnapshot: () => fetchCartSnapshot(supabase, productIds, producerIds),
      });
      if (result.kind === "recovered") {
        onRecovered.current(result.checkoutId, result.producerIds);
        return null;
      }
      applySnapshot(result.snapshot);
      return result.snapshot;
    },
    enabled: opts.enabled && productIds.length > 0,
    staleTime: 0,
    refetchOnMount: "always",
    placeholderData: keepPreviousData,
  });
}

export const addressesKey = (userId: string | null) => ["moradas", userId] as const;

type AddressRow = {
  id: string;
  label: string;
  street: string;
  reference: string | null;
  municipality_id: number;
  is_default: boolean;
  municipality: { name: string } | null;
};

/** Moradas do comprador (para a entrega). Lidas de novo ao voltar de /perfil/moradas. */
export function useAddresses(userId: string | null) {
  return useQuery({
    queryKey: addressesKey(userId),
    enabled: !!userId,
    staleTime: 0,
    queryFn: async (): Promise<AddressOption[]> => {
      const { data, error } = await createClient()
        .from("addresses")
        .select("id, label, street, reference, municipality_id, is_default, municipality:municipalities(name)")
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: true })
        .overrideTypes<AddressRow[], { merge: false }>();
      if (error) throw error;
      return (data ?? []).map((a) => ({
        id: a.id,
        label: a.label,
        street: a.street,
        reference: a.reference,
        municipalityId: a.municipality_id,
        municipality: a.municipality?.name ?? "",
        isDefault: a.is_default,
      }));
    },
  });
}
