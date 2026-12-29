"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useHydrated } from "./use-hydrated";
import type { Enums } from "@/lib/supabase/database.types";

export type CartItem = {
  productId: string;
  producerId: string;
  producerName: string;
  name: string;
  unit: Enums<"product_unit">;
  /** Preço visto pelo comprador (expected_price em create_orders). */
  price: number;
  imagePath: string | null;
  deliveryAvailable: boolean;
  stock: number;
  quantity: number;
};

export type ProducerChoice = {
  fulfillment?: Enums<"fulfillment">;
  paymentTiming?: Enums<"payment_timing">;
  addressId?: string | null;
};

type CartState = {
  items: Record<string, CartItem>;
  choices: Record<string, ProducerChoice>;
  /**
   * Nasce ao tocar em «Enviar» e repete-se nas novas tentativas (rede fraca, duplo toque).
   * Volta a null depois do sucesso ou quando a cesta muda.
   */
  checkoutId: string | null;
  add: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  /** Atualiza preço, stock, etc. depois de revalidar com o servidor. */
  refresh: (productId: string, patch: Partial<Omit<CartItem, "productId" | "quantity">>) => void;
  setChoice: (producerId: string, choice: ProducerChoice) => void;
  ensureCheckoutId: () => string;
  /** Depois do sucesso: tira da cesta os produtores enviados. */
  completeCheckout: (producerIds: string[]) => void;
  clear: () => void;
};

const newId = () => crypto.randomUUID();

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: {},
      choices: {},
      checkoutId: null,
      add: (item, quantity = 1) =>
        set((s) => {
          const current = s.items[item.productId];
          const qty = Math.max(1, Math.min(item.stock || Infinity, (current?.quantity ?? 0) + quantity));
          return { items: { ...s.items, [item.productId]: { ...current, ...item, quantity: qty } }, checkoutId: null };
        }),
      setQuantity: (productId, quantity) =>
        set((s) => {
          const it = s.items[productId];
          if (!it) return s;
          if (quantity <= 0) {
            const { [productId]: _removed, ...rest } = s.items;
            void _removed;
            return { items: rest, checkoutId: null };
          }
          return { items: { ...s.items, [productId]: { ...it, quantity: Math.trunc(quantity) } }, checkoutId: null };
        }),
      remove: (productId) =>
        set((s) => {
          const { [productId]: _removed, ...rest } = s.items;
          void _removed;
          return { items: rest, checkoutId: null };
        }),
      refresh: (productId, patch) =>
        set((s) => {
          const it = s.items[productId];
          if (!it) return s;
          const changed = Object.entries(patch).some(([k, v]) => it[k as keyof CartItem] !== v);
          return changed ? { items: { ...s.items, [productId]: { ...it, ...patch } }, checkoutId: null } : s;
        }),
      setChoice: (producerId, choice) =>
        set((s) => ({ choices: { ...s.choices, [producerId]: { ...s.choices[producerId], ...choice } }, checkoutId: null })),
      ensureCheckoutId: () => {
        const existing = get().checkoutId;
        if (existing) return existing;
        const id = newId();
        set({ checkoutId: id });
        return id;
      },
      completeCheckout: (producerIds) =>
        set((s) => {
          const ids = new Set(producerIds);
          const items = Object.fromEntries(Object.entries(s.items).filter(([, it]) => !ids.has(it.producerId)));
          const choices = Object.fromEntries(Object.entries(s.choices).filter(([pid]) => !ids.has(pid)));
          return { items, choices, checkoutId: null };
        }),
      clear: () => set({ items: {}, choices: {}, checkoutId: null }),
    }),
    {
      name: "dalavra-cesta",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ items: s.items, choices: s.choices, checkoutId: s.checkoutId }),
    },
  ),
);

export type CartGroup = { producerId: string; producerName: string; items: CartItem[]; itemsTotal: number };

/** Agrupa os artigos por produtor, pela ordem em que foram adicionados. */
export function groupByProducer(items: Record<string, CartItem>): CartGroup[] {
  const groups = new Map<string, CartGroup>();
  for (const it of Object.values(items)) {
    const g = groups.get(it.producerId) ?? { producerId: it.producerId, producerName: it.producerName, items: [], itemsTotal: 0 };
    g.items.push(it);
    g.itemsTotal += it.price * it.quantity;
    groups.set(it.producerId, g);
  }
  return [...groups.values()];
}

/** Número de artigos diferentes (o que aparece no emblema da cesta). */
export function useCartCount(): number {
  const hydrated = useHydrated();
  const count = useCart((s) => Object.keys(s.items).length);
  // O servidor não conhece o localStorage: até hidratar, mostra 0 nos dois lados.
  return hydrated ? count : 0;
}
