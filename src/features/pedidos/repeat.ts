import { listNames } from "@/features/cesta/texts";
import type { CartItem } from "@/features/cesta/store";
import type { BrowserClient } from "@/lib/supabase/client";
import type { Enums } from "@/lib/supabase/database.types";

// «Repetir pedido» (05): junta à cesta os produtos de um pedido com os preços de AGORA.

export type RepeatProduct = {
  id: string;
  producerId: string;
  producerName: string;
  name: string;
  price: number;
  stock: number;
  unit: Enums<"product_unit">;
  deliveryAvailable: boolean;
  imagePath: string | null;
};

type ProductRow = {
  id: string;
  producer_id: string;
  name: string;
  price: number;
  stock: number;
  unit: Enums<"product_unit">;
  delivery_available: boolean;
  producer: { name: string } | null;
  images: { path: string; position: number }[] | null;
};

/** Produtos ainda à venda (a RLS esconde os inativos e os de produtores inativos). */
export async function fetchRepeatProducts(supabase: BrowserClient, productIds: string[]): Promise<RepeatProduct[]> {
  if (!productIds.length) return [];
  const { data, error } = await supabase
    .from("products")
    .select("id, producer_id, name, price, stock, unit, delivery_available, producer:producers(name), images:product_images(path, position)")
    .in("id", productIds)
    .eq("is_active", true)
    .overrideTypes<ProductRow[], { merge: false }>();
  if (error) throw error;
  return (data ?? []).map((p) => ({
    id: p.id,
    producerId: p.producer_id,
    producerName: p.producer?.name ?? "",
    name: p.name,
    price: p.price,
    stock: p.stock,
    unit: p.unit,
    deliveryAvailable: p.delivery_available,
    imagePath: [...(p.images ?? [])].sort((a, b) => a.position - b.position)[0]?.path ?? null,
  }));
}

export type RepeatPlan = {
  add: { item: Omit<CartItem, "quantity">; quantity: number }[];
  /** Nomes (do pedido) dos produtos que já não existem ou estão esgotados. */
  missing: string[];
};

/** O que juntar à cesta: preço atual, quantidade até ao stock; ignora o que já não existe. */
export function planRepeat(
  orderItems: { product_id: string | null; name: string; quantity: number }[],
  products: RepeatProduct[],
): RepeatPlan {
  const byId = new Map(products.map((p) => [p.id, p]));
  const plan: RepeatPlan = { add: [], missing: [] };
  for (const it of orderItems) {
    const p = it.product_id ? byId.get(it.product_id) : undefined;
    if (!p || p.stock <= 0) {
      plan.missing.push(it.name);
      continue;
    }
    plan.add.push({
      item: {
        productId: p.id,
        producerId: p.producerId,
        producerName: p.producerName,
        name: p.name,
        unit: p.unit,
        price: p.price,
        imagePath: p.imagePath,
        deliveryAvailable: p.deliveryAvailable,
        stock: p.stock,
      },
      quantity: Math.min(it.quantity, p.stock),
    });
  }
  return plan;
}

/** «Couve deixou de estar disponível.» / «Couve e Ovos deixaram de estar disponíveis.» */
export function missingMessage(names: string[]): string | null {
  if (!names.length) return null;
  return names.length === 1 ? `${names[0]} deixou de estar disponível.` : `${listNames(names)} deixaram de estar disponíveis.`;
}
