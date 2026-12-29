import { z } from "zod";
import { nationalPhone, normalizePhone, type ProductUnit } from "@/lib/format";
import type { Tables, TablesInsert } from "@/lib/supabase/database.types";

// Os mesmos limites que as CHECK de supabase/migrations/20261224000001_schema.sql.
// Validam no cliente antes de tocar na base; a base volta a validar.

const PHONE_RE = /^\+2449\d{8}$/;

export const MSG = {
  name: "Escreva o nome (2 a 80 caracteres).",
  description: (max: number) => `A descrição tem no máximo ${max} caracteres.`,
  province: "Escolha a província.",
  municipality: "Escolha o município.",
  neighborhood: "No máximo 80 caracteres.",
  phone: "Escreva um telemóvel válido: 9XX XXX XXX.",
  pickupAddress: "Escreva a morada de levantamento.",
  pickupHours: "No máximo 80 caracteres.",
  method: "Ligue o levantamento no local, a entrega ao domicílio ou os dois.",
  fee: "Escreva um valor inteiro em kwanzas (0 ou mais).",
  zones: "Escolha pelo menos um município onde entrega.",
  category: "Escolha a categoria.",
  price: "Escreva o preço em kwanzas, sem casas decimais.",
  unit: "Escolha a unidade.",
  stock: "Escreva a quantidade disponível (número inteiro, 0 ou mais).",
  photos: "Adicione pelo menos uma foto.",
} as const;

/**
 * Telemóvel angolano: aceita «923 456 789» e devolve «+244923456789».
 * refine (e não um erro dentro do transform) para as regras cruzadas do perfil correrem na mesma.
 */
const phone = z
  .string()
  .refine((value) => PHONE_RE.test(normalizePhone(value) ?? ""), MSG.phone)
  .transform((value) => normalizePhone(value) as string);

/** Texto opcional: espaços cortados; vazio passa a null. */
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === "" ? null : v));

const intField = (message: string) => z.number({ error: message }).int(message);

// ─── Perfil de produtor (/vender) ──────────────────────────────────────────

export const producerSchema = z
  .object({
    name: z.string().trim().min(2, MSG.name).max(80, MSG.name),
    description: optionalText(600, MSG.description(600)),
    province_id: intField(MSG.province).positive(MSG.province),
    municipality_id: intField(MSG.municipality).positive(MSG.municipality),
    neighborhood: optionalText(80, MSG.neighborhood),
    whatsapp_phone: phone,
    mcx_phone: phone,
    pickup_enabled: z.boolean(),
    pickup_address: z.string().trim().max(200),
    pickup_hours: optionalText(80, MSG.pickupHours),
    delivery_enabled: z.boolean(),
    delivery_fee: intField(MSG.fee).min(0, MSG.fee),
    zones: z.array(z.number().int().positive()),
  })
  .superRefine((v, ctx) => {
    // check (pickup_enabled or delivery_enabled)
    if (!v.pickup_enabled && !v.delivery_enabled) {
      ctx.addIssue({ code: "custom", path: ["delivery_enabled"], message: MSG.method });
    }
    // check (not pickup_enabled or length(pickup_address) > 0)
    if (v.pickup_enabled && v.pickup_address.length === 0) {
      ctx.addIssue({ code: "custom", path: ["pickup_address"], message: MSG.pickupAddress });
    }
    // Sem municípios, a entrega nunca se pode escolher na cesta.
    if (v.delivery_enabled && v.zones.length === 0) {
      ctx.addIssue({ code: "custom", path: ["zones"], message: MSG.zones });
    }
  });

export type ProducerFormInput = z.input<typeof producerSchema>;
export type ProducerFormValues = z.output<typeof producerSchema>;

type Municipality = Pick<Tables<"municipalities">, "id" | "province_id">;

/** Valores iniciais do formulário: perfil existente, ou o telemóvel da conta como WhatsApp. */
export function producerDefaults(args: {
  producer: Tables<"producers"> | null;
  mcxPhone: string | null;
  zones: number[];
  profilePhone: string | null;
  municipalities: Municipality[];
}): ProducerFormInput {
  const { producer, mcxPhone, zones, profilePhone, municipalities } = args;
  const municipality = municipalities.find((m) => m.id === producer?.municipality_id) ?? municipalities[0];
  return {
    name: producer?.name ?? "",
    description: producer?.description ?? "",
    province_id: municipality?.province_id ?? Number.NaN,
    municipality_id: municipality?.id ?? Number.NaN,
    neighborhood: producer?.neighborhood ?? "",
    whatsapp_phone: nationalPhone(producer?.whatsapp_phone ?? profilePhone),
    mcx_phone: nationalPhone(mcxPhone),
    pickup_enabled: producer?.pickup_enabled ?? true,
    pickup_address: producer?.pickup_address ?? "",
    pickup_hours: producer?.pickup_hours ?? "",
    delivery_enabled: producer?.delivery_enabled ?? false,
    delivery_fee: producer?.delivery_fee ?? 0,
    zones,
  };
}

/** Linha de `producers` a gravar (upsert). */
export function toProducerRow(v: ProducerFormValues, id: string): TablesInsert<"producers"> {
  return {
    id,
    name: v.name,
    description: v.description,
    municipality_id: v.municipality_id,
    neighborhood: v.neighborhood,
    whatsapp_phone: v.whatsapp_phone,
    pickup_enabled: v.pickup_enabled,
    pickup_address: v.pickup_address === "" ? null : v.pickup_address,
    pickup_hours: v.pickup_hours,
    delivery_enabled: v.delivery_enabled,
    delivery_fee: v.delivery_fee,
  };
}

/** Municípios de entrega a gravar: sem entrega, nenhum. */
export function zonesToSave(v: Pick<ProducerFormValues, "delivery_enabled" | "zones">): number[] {
  return v.delivery_enabled ? [...new Set(v.zones)].sort((a, b) => a - b) : [];
}

// ─── Produto (/painel/produtos/novo e /[id]) ───────────────────────────────

export const PRODUCT_UNITS = ["kg", "un", "molho", "dz", "caixa", "saco"] as const satisfies readonly ProductUnit[];

export const productBaseSchema = z.object({
  category_id: intField(MSG.category).positive(MSG.category),
  name: z.string().trim().min(2, MSG.name).max(80, MSG.name),
  description: optionalText(1000, MSG.description(1000)),
  price: intField(MSG.price).positive(MSG.price),
  unit: z.enum(PRODUCT_UNITS, { error: MSG.unit }),
  stock: intField(MSG.stock).min(0, MSG.stock),
  delivery_available: z.boolean(),
  is_active: z.boolean(),
});

export type ProductFormInput = z.input<typeof productBaseSchema>;
export type ProductFormValues = z.output<typeof productBaseSchema>;

/** O que o perfil permite: levantamento e entrega. */
export type FulfillmentProfile = Pick<Tables<"producers">, "pickup_enabled" | "delivery_enabled">;

/**
 * Um produto chega ao cliente se o perfil tiver levantamento,
 * ou se o perfil tiver entrega e o produto a permitir.
 */
export function canBeReceived(profile: FulfillmentProfile, deliveryAvailable: boolean): boolean {
  return profile.pickup_enabled || (profile.delivery_enabled && deliveryAvailable);
}

/** Motivo para não publicar, ou null. */
export function unreachableMessage(profile: FulfillmentProfile, deliveryAvailable: boolean): string | null {
  if (canBeReceived(profile, deliveryAvailable)) return null;
  if (!profile.delivery_enabled) {
    return "O levantamento e a entrega estão desligados no seu perfil. Ligue um deles para publicar este produto.";
  }
  return "O levantamento está desligado no seu perfil. Ligue a entrega ao domicílio para publicar este produto, ou desligue «Mostrar no catálogo».";
}

/** Esquema do produto com a regra «nem levantar nem entregar» do perfil deste produtor. */
export function productSchemaFor(profile: FulfillmentProfile) {
  return productBaseSchema.superRefine((v, ctx) => {
    const message = v.is_active ? unreachableMessage(profile, v.delivery_available) : null;
    if (message) ctx.addIssue({ code: "custom", path: ["delivery_available"], message });
  });
}

export function productDefaults(args: {
  product: Pick<
    Tables<"products">,
    "category_id" | "name" | "description" | "price" | "unit" | "stock" | "delivery_available" | "is_active"
  > | null;
  firstCategoryId: number | null;
  profile: FulfillmentProfile;
}): ProductFormInput {
  const { product, firstCategoryId, profile } = args;
  return {
    category_id: product?.category_id ?? firstCategoryId ?? Number.NaN,
    name: product?.name ?? "",
    description: product?.description ?? "",
    price: product?.price ?? Number.NaN,
    unit: product?.unit ?? "kg",
    stock: product?.stock ?? Number.NaN,
    delivery_available: product?.delivery_available ?? profile.delivery_enabled,
    is_active: product?.is_active ?? true,
  };
}
