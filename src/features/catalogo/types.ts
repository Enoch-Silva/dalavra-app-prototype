import type { CartItem } from "@/features/cesta/store";
import type { Enums, Tables } from "@/lib/supabase/database.types";

/** Produto como aparece num cartão do catálogo (serializável: passa para client components). */
export type CatalogProduct = {
  id: string;
  name: string;
  price: number;
  unit: Enums<"product_unit">;
  stock: number;
  /** O produto permite entrega (products.delivery_available). */
  deliveryAvailable: boolean;
  /** O produtor faz entregas (producers.delivery_enabled). */
  producerDelivers: boolean;
  producerId: string;
  producerName: string;
  /** Município do produtor. */
  municipality: string | null;
  /** Caminho guardado em product_images.path (1200 px); a versão de 400 px obtém-se com smallVariant. */
  imagePath: string | null;
  createdAt: string;
};

export type CatalogPage = { items: CatalogProduct[]; nextCursor: string | null; total: number | null };

export type ReferenceData = {
  categories: Tables<"categories">[];
  provinces: Tables<"provinces">[];
  municipalities: Tables<"municipalities">[];
};

export type ProducerInfo = {
  id: string;
  name: string;
  description: string | null;
  neighborhood: string | null;
  whatsappPhone: string;
  municipality: string | null;
  province: string | null;
  pickupEnabled: boolean;
  pickupAddress: string | null;
  pickupHours: string | null;
  deliveryEnabled: boolean;
  deliveryFee: number;
  /** Nomes dos municípios da zona de entrega. */
  zones: string[];
};

export type ProductDetail = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  unit: Enums<"product_unit">;
  stock: number;
  deliveryAvailable: boolean;
  createdAt: string;
  category: { slug: string; name: string } | null;
  /** Caminhos das fotos (1200 px), pela ordem do produtor. */
  images: string[];
  producer: ProducerInfo;
};

/** A entrega ao domicílio é possível: o produto permite e o produtor faz entregas. */
export function canDeliver(p: Pick<CatalogProduct, "deliveryAvailable" | "producerDelivers">): boolean {
  return p.deliveryAvailable && p.producerDelivers;
}

/** Campos que a cesta guarda para um produto. */
export function cartItemOf(p: CatalogProduct): Omit<CartItem, "quantity"> {
  return {
    productId: p.id,
    producerId: p.producerId,
    producerName: p.producerName,
    name: p.name,
    unit: p.unit,
    price: p.price,
    imagePath: p.imagePath,
    deliveryAvailable: p.deliveryAvailable,
    stock: p.stock,
  };
}

/** O detalhe no formato de cartão (para «Vistos recentemente» e para a cesta). */
export function catalogProductOf(d: ProductDetail): CatalogProduct {
  return {
    id: d.id,
    name: d.name,
    price: d.price,
    unit: d.unit,
    stock: d.stock,
    deliveryAvailable: d.deliveryAvailable,
    producerDelivers: d.producer.deliveryEnabled,
    producerId: d.producer.id,
    producerName: d.producer.name,
    municipality: d.producer.municipality,
    imagePath: d.images[0] ?? null,
    createdAt: d.createdAt,
  };
}
