import type { BrowserClient } from "@/lib/supabase/client";
import type { Enums } from "@/lib/supabase/database.types";
import type { CartItem } from "./store";

// Revalidação da cesta (Fase 6): o que o servidor diz agora sobre os produtos e os produtores da cesta.
// Só dados públicos; a RLS esconde produtos e produtores inativos (contam como indisponíveis).

export type ProductSnapshot = {
  id: string;
  producerId: string;
  name: string;
  price: number;
  stock: number;
  unit: Enums<"product_unit">;
  isActive: boolean;
  deliveryAvailable: boolean;
};

export type DeliveryZone = { id: number; name: string };

export type ProducerSnapshot = {
  id: string;
  name: string;
  isActive: boolean;
  municipality: string | null;
  province: string | null;
  pickupEnabled: boolean;
  pickupAddress: string | null;
  pickupHours: string | null;
  deliveryEnabled: boolean;
  deliveryFee: number;
  zones: DeliveryZone[];
};

export type CartSnapshot = {
  products: Record<string, ProductSnapshot>;
  producers: Record<string, ProducerSnapshot>;
};

export async function fetchCartSnapshot(
  supabase: BrowserClient,
  productIds: string[],
  producerIds: string[],
): Promise<CartSnapshot> {
  const [products, producers] = await Promise.all([
    productIds.length
      ? supabase
          .from("products")
          .select("id, producer_id, name, price, stock, unit, is_active, delivery_available")
          .in("id", productIds)
      : Promise.resolve({ data: [], error: null }),
    producerIds.length
      ? supabase
          .from("producers")
          .select(
            "id, name, is_active, pickup_enabled, pickup_address, pickup_hours, delivery_enabled, delivery_fee, " +
              "municipality:municipalities!producers_municipality_id_fkey(name, province:provinces(name)), " +
              "zones:producer_delivery_zones(municipality_id, municipality:municipalities(name))",
          )
          .in("id", producerIds)
          .overrideTypes<ProducerRow[], { merge: false }>()
      : Promise.resolve({ data: [] as ProducerRow[], error: null }),
  ]);
  if (products.error) throw products.error;
  if (producers.error) throw producers.error;

  const snap: CartSnapshot = { products: {}, producers: {} };
  for (const p of products.data ?? []) {
    snap.products[p.id] = {
      id: p.id,
      producerId: p.producer_id,
      name: p.name,
      price: p.price,
      stock: p.stock,
      unit: p.unit,
      isActive: p.is_active,
      deliveryAvailable: p.delivery_available,
    };
  }
  for (const r of producers.data ?? []) {
    snap.producers[r.id] = {
      id: r.id,
      name: r.name,
      isActive: r.is_active,
      municipality: r.municipality?.name ?? null,
      province: r.municipality?.province?.name ?? null,
      pickupEnabled: r.pickup_enabled,
      pickupAddress: r.pickup_address,
      pickupHours: r.pickup_hours,
      deliveryEnabled: r.delivery_enabled,
      deliveryFee: r.delivery_fee,
      zones: (r.zones ?? [])
        .map((z) => ({ id: z.municipality_id, name: z.municipality?.name ?? "" }))
        .sort((a, b) => a.name.localeCompare(b.name, "pt")),
    };
  }
  return snap;
}

type ProducerRow = {
  id: string;
  name: string;
  is_active: boolean;
  pickup_enabled: boolean;
  pickup_address: string | null;
  pickup_hours: string | null;
  delivery_enabled: boolean;
  delivery_fee: number;
  municipality: { name: string; province: { name: string } | null } | null;
  zones: { municipality_id: number; municipality: { name: string } | null }[] | null;
};

/** O que mudou num artigo desde que foi posto na cesta. */
export type CartNotice =
  | { kind: "price"; from: number; to: number }
  | { kind: "stock"; stock: number };

/** Problema que impede enviar o artigo. */
export type ItemProblem = "unavailable" | "soldout";

export function itemProblem(item: Pick<CartItem, "productId" | "producerId">, snap: CartSnapshot | undefined): ItemProblem | null {
  if (!snap) return null;
  const product = snap.products[item.productId];
  const producer = snap.producers[item.producerId];
  if (!product || !product.isActive || !producer || !producer.isActive || product.producerId !== item.producerId) {
    return "unavailable";
  }
  if (product.stock <= 0) return "soldout";
  return null;
}

export type CartDiff = {
  /** Para `refresh(productId, patch)`. */
  patches: { productId: string; patch: Partial<Omit<CartItem, "productId" | "quantity">> }[];
  /** Quantidades acima do stock: baixar para o stock (`setQuantity`). */
  clamps: { productId: string; quantity: number }[];
  notices: Record<string, CartNotice[]>;
};

/**
 * Compara a cesta com o servidor. Não mexe na cesta: devolve o que aplicar.
 * Os artigos indisponíveis ficam na cesta (com aviso) para o comprador decidir; não se apagam em silêncio.
 */
export function diffCart(items: Record<string, CartItem>, snap: CartSnapshot): CartDiff {
  const diff: CartDiff = { patches: [], clamps: [], notices: {} };
  for (const item of Object.values(items)) {
    if (itemProblem(item, snap) === "unavailable") continue;
    const product = snap.products[item.productId];
    const producer = snap.producers[item.producerId];
    const next = {
      name: product.name,
      price: product.price,
      stock: product.stock,
      unit: product.unit,
      deliveryAvailable: product.deliveryAvailable,
      producerName: producer.name,
    };
    const patch = Object.fromEntries(
      Object.entries(next).filter(([k, v]) => item[k as keyof typeof next] !== v),
    ) as CartDiff["patches"][number]["patch"];
    if (Object.keys(patch).length) diff.patches.push({ productId: item.productId, patch });
    const notices: CartNotice[] = [];
    if (product.price !== item.price) notices.push({ kind: "price", from: item.price, to: product.price });
    if (product.stock > 0 && product.stock < item.quantity) {
      diff.clamps.push({ productId: item.productId, quantity: product.stock });
      notices.push({ kind: "stock", stock: product.stock });
    }
    if (notices.length) diff.notices[item.productId] = notices;
  }
  return diff;
}
