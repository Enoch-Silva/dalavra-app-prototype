import { describe, expect, it } from "vitest";
import {
  MSG,
  canBeReceived,
  producerDefaults,
  producerSchema,
  productBaseSchema,
  productDefaults,
  productSchemaFor,
  toProducerRow,
  unreachableMessage,
  zonesToSave,
  type ProducerFormInput,
  type ProductFormInput,
} from "./schemas";

const validProducer: ProducerFormInput = {
  name: "  Quinta Nova Esperança ",
  description: "",
  province_id: 1,
  municipality_id: 101,
  neighborhood: "Kikuxi",
  whatsapp_phone: "900 000 303",
  mcx_phone: "923456789",
  pickup_enabled: true,
  pickup_address: "Kikuxi, junto à escola primária",
  pickup_hours: "Seg–Sáb, 7h–15h",
  delivery_enabled: true,
  delivery_fee: 1000,
  zones: [101, 103, 102],
};

function issues(result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) {
  return Object.fromEntries((result.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));
}

describe("producerSchema", () => {
  it("aceita um perfil válido e normaliza os telefones e textos", () => {
    const r = producerSchema.safeParse(validProducer);
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.data.name).toBe("Quinta Nova Esperança");
    expect(r.data.description).toBeNull();
    expect(r.data.whatsapp_phone).toBe("+244900000303");
    expect(r.data.mcx_phone).toBe("+244923456789");
  });

  it("nome entre 2 e 80 caracteres (CHECK length(name) between 2 and 80)", () => {
    expect(issues(producerSchema.safeParse({ ...validProducer, name: " a " })).name).toBe(MSG.name);
    expect(issues(producerSchema.safeParse({ ...validProducer, name: "x".repeat(81) })).name).toBe(MSG.name);
    expect(producerSchema.safeParse({ ...validProducer, name: "ab" }).success).toBe(true);
  });

  it("telefones no formato ^\\+2449\\d{8}$", () => {
    for (const bad of ["", "823456789", "92345678", "+351912345678", "abc"]) {
      const r = issues(producerSchema.safeParse({ ...validProducer, whatsapp_phone: bad, mcx_phone: bad }));
      expect(r.whatsapp_phone).toBe(MSG.phone);
      expect(r.mcx_phone).toBe(MSG.phone);
    }
    const ok = producerSchema.safeParse({ ...validProducer, mcx_phone: "+244 923 456 789" });
    expect(ok.success && ok.data.mcx_phone).toBe("+244923456789");
  });

  it("exige levantamento ou entrega (CHECK pickup_enabled or delivery_enabled)", () => {
    const r = issues(producerSchema.safeParse({ ...validProducer, pickup_enabled: false, delivery_enabled: false }));
    expect(r.delivery_enabled).toBe(MSG.method);
  });

  it("morada de levantamento obrigatória só com levantamento", () => {
    expect(issues(producerSchema.safeParse({ ...validProducer, pickup_address: "   " })).pickup_address).toBe(MSG.pickupAddress);
    expect(producerSchema.safeParse({ ...validProducer, pickup_enabled: false, pickup_address: "" }).success).toBe(true);
  });

  it("taxa de entrega inteira e ≥ 0", () => {
    expect(issues(producerSchema.safeParse({ ...validProducer, delivery_fee: -1 })).delivery_fee).toBe(MSG.fee);
    expect(issues(producerSchema.safeParse({ ...validProducer, delivery_fee: 10.5 })).delivery_fee).toBe(MSG.fee);
    expect(issues(producerSchema.safeParse({ ...validProducer, delivery_fee: Number.NaN })).delivery_fee).toBe(MSG.fee);
    expect(producerSchema.safeParse({ ...validProducer, delivery_fee: 0 }).success).toBe(true);
  });

  it("com entrega pede pelo menos um município", () => {
    expect(issues(producerSchema.safeParse({ ...validProducer, zones: [] })).zones).toBe(MSG.zones);
    expect(producerSchema.safeParse({ ...validProducer, delivery_enabled: false, zones: [] }).success).toBe(true);
  });

  it("descrição até 600 caracteres", () => {
    expect(producerSchema.safeParse({ ...validProducer, description: "x".repeat(600) }).success).toBe(true);
    expect(producerSchema.safeParse({ ...validProducer, description: "x".repeat(601) }).success).toBe(false);
  });

  it("mostra os erros dos campos e das regras cruzadas ao mesmo tempo", () => {
    const r = issues(producerSchema.safeParse({ ...validProducer, name: "", mcx_phone: "", pickup_address: "", zones: [] }));
    expect(r.name).toBe(MSG.name);
    expect(r.mcx_phone).toBe(MSG.phone);
    expect(r.pickup_address).toBe(MSG.pickupAddress);
    expect(r.zones).toBe(MSG.zones);
  });
});

describe("toProducerRow e zonesToSave", () => {
  it("grava null nos opcionais vazios e as zonas só com entrega", () => {
    const v = producerSchema.parse({ ...validProducer, neighborhood: "", pickup_hours: " ", pickup_enabled: false, pickup_address: "" });
    const row = toProducerRow(v, "u1");
    expect(row).toMatchObject({ id: "u1", neighborhood: null, pickup_hours: null, pickup_address: null, pickup_enabled: false });
    expect(zonesToSave(v)).toEqual([101, 102, 103]);
    expect(zonesToSave({ delivery_enabled: false, zones: [101] })).toEqual([]);
  });
});

describe("producerDefaults", () => {
  const municipalities = [
    { id: 101, province_id: 1 },
    { id: 201, province_id: 2 },
  ];
  it("sem perfil: WhatsApp com o telemóvel da conta e o primeiro município", () => {
    const d = producerDefaults({ producer: null, mcxPhone: null, zones: [], profilePhone: "+244900000303", municipalities });
    expect(d.whatsapp_phone).toBe("900 000 303");
    expect(d.mcx_phone).toBe("");
    expect(d.municipality_id).toBe(101);
    expect(d.province_id).toBe(1);
    expect(d.pickup_enabled).toBe(true);
    expect(d.delivery_enabled).toBe(false);
  });
});

const validProduct: ProductFormInput = {
  category_id: 1,
  name: "Tomate maduro",
  description: "",
  price: 1500,
  unit: "kg",
  stock: 40,
  delivery_available: true,
  is_active: true,
};

describe("productBaseSchema", () => {
  it("aceita um produto válido", () => {
    const r = productBaseSchema.safeParse(validProduct);
    expect(r.success).toBe(true);
    expect(r.success && r.data.description).toBeNull();
  });

  it("preço inteiro > 0 e stock inteiro ≥ 0", () => {
    expect(issues(productBaseSchema.safeParse({ ...validProduct, price: 0 })).price).toBe(MSG.price);
    expect(issues(productBaseSchema.safeParse({ ...validProduct, price: 12.5 })).price).toBe(MSG.price);
    expect(issues(productBaseSchema.safeParse({ ...validProduct, price: Number.NaN })).price).toBe(MSG.price);
    expect(issues(productBaseSchema.safeParse({ ...validProduct, stock: -1 })).stock).toBe(MSG.stock);
    expect(issues(productBaseSchema.safeParse({ ...validProduct, stock: 1.5 })).stock).toBe(MSG.stock);
    expect(productBaseSchema.safeParse({ ...validProduct, stock: 0 }).success).toBe(true);
  });

  it("nome 2–80, descrição até 1000 e unidade do enum", () => {
    expect(productBaseSchema.safeParse({ ...validProduct, name: "T" }).success).toBe(false);
    expect(productBaseSchema.safeParse({ ...validProduct, description: "x".repeat(1001) }).success).toBe(false);
    expect(productBaseSchema.safeParse({ ...validProduct, unit: "litro" }).success).toBe(false);
  });
});

describe("regra «nem levantar nem entregar»", () => {
  const both = { pickup_enabled: true, delivery_enabled: true };
  const pickupOnly = { pickup_enabled: true, delivery_enabled: false };
  const deliveryOnly = { pickup_enabled: false, delivery_enabled: true };
  const none = { pickup_enabled: false, delivery_enabled: false };

  it("canBeReceived", () => {
    expect(canBeReceived(both, false)).toBe(true);
    expect(canBeReceived(pickupOnly, false)).toBe(true);
    expect(canBeReceived(deliveryOnly, true)).toBe(true);
    expect(canBeReceived(deliveryOnly, false)).toBe(false);
    expect(canBeReceived(none, true)).toBe(false);
    expect(unreachableMessage(deliveryOnly, true)).toBeNull();
    expect(unreachableMessage(deliveryOnly, false)).toMatch(/levantamento está desligado/);
  });

  it("impede publicar um produto sem levantamento no perfil e sem entrega no produto", () => {
    const r = productSchemaFor(deliveryOnly).safeParse({ ...validProduct, delivery_available: false });
    expect(r.success).toBe(false);
    expect(issues(r).delivery_available).toMatch(/Ligue a entrega/);
  });

  it("impede publicar quando o perfil não tem entrega nem levantamento", () => {
    expect(productSchemaFor(none).safeParse(validProduct).success).toBe(false);
  });

  it("deixa guardar escondido do catálogo", () => {
    expect(productSchemaFor(deliveryOnly).safeParse({ ...validProduct, delivery_available: false, is_active: false }).success).toBe(true);
  });

  it("aceita com levantamento no perfil, mesmo sem entrega no produto", () => {
    expect(productSchemaFor(pickupOnly).safeParse({ ...validProduct, delivery_available: false }).success).toBe(true);
  });

  it("produto novo: entrega ligada se o perfil a tiver", () => {
    expect(productDefaults({ product: null, firstCategoryId: 1, profile: deliveryOnly }).delivery_available).toBe(true);
    expect(productDefaults({ product: null, firstCategoryId: 1, profile: pickupOnly }).delivery_available).toBe(false);
  });
});
