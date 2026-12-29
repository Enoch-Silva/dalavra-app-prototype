// Fase 2: confirmações que só um projeto Supabase real pode dar (Storage, RLS via PostgREST, Realtime).
// Corre com `npm run test:integration` e um ficheiro .env.test.local com um projeto de TESTE:
//   SUPABASE_TEST_URL=https://xxxx.supabase.co
//   SUPABASE_TEST_PUBLISHABLE_KEY=sb_publishable_...
//   SUPABASE_TEST_SECRET_KEY=sb_secret_...
// Sem estas variáveis os testes ficam marcados como ignorados.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "../../../src/lib/supabase/database.types";

try {
  process.loadEnvFile(".env.test.local");
} catch {
  // sem ficheiro: os testes ficam ignorados
}

const URL = process.env.SUPABASE_TEST_URL;
const ANON = process.env.SUPABASE_TEST_PUBLISHABLE_KEY;
const SECRET = process.env.SUPABASE_TEST_SECRET_KEY;
const enabled = !!(URL && ANON && SECRET);

type Client = SupabaseClient<Database>;
const PASSWORD = "Teste-daLavra-2026!";
const run = Date.now().toString(36);

async function makeUser(admin: Client, name: string, phone: string) {
  const email = `teste-${name}-${run}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: `Teste ${name}`, phone, terms: true },
  });
  if (error) throw error;
  const client = createClient<Database>(URL!, ANON!, { auth: { persistSession: false } });
  const signIn = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (signIn.error) throw signIn.error;
  return { id: data.user.id, client };
}

const tinyWebp = () =>
  new Blob([Uint8Array.from(atob("UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA="), (c) => c.charCodeAt(0))], {
    type: "image/webp",
  });

describe.skipIf(!enabled)("projeto Supabase real: privacidade dos pedidos", () => {
  let admin: Client;
  let buyer: Awaited<ReturnType<typeof makeUser>>;
  let producer: Awaited<ReturnType<typeof makeUser>>;
  let outsider: Awaited<ReturnType<typeof makeUser>>;
  let orderId: string;
  let productId: string;

  beforeAll(async () => {
    admin = createClient<Database>(URL!, SECRET!, { auth: { persistSession: false } });
    [buyer, producer, outsider] = await Promise.all([
      makeUser(admin, "comprador", "+244900000901"),
      makeUser(admin, "produtor", "+244900000902"),
      makeUser(admin, "terceiro", "+244900000903"),
    ]);
    const { data: mun } = await admin.from("municipalities").select("id").limit(1).single();
    const { data: cat } = await admin.from("categories").select("id").limit(1).single();
    let r = await producer.client.from("producers").insert({
      id: producer.id,
      name: `Quinta de teste ${run}`,
      municipality_id: mun!.id,
      whatsapp_phone: "+244900000902",
      pickup_address: "Morada de teste",
    });
    expect(r.error).toBeNull();
    r = await producer.client.from("producer_payment").insert({ producer_id: producer.id, mcx_phone: "+244900000902" });
    expect(r.error).toBeNull();
    const p = await producer.client
      .from("products")
      .insert({ category_id: cat!.id, name: "Tomate de teste", price: 1000, unit: "kg", stock: 5 })
      .select("id")
      .single();
    expect(p.error).toBeNull();
    productId = p.data!.id;
    const o = await buyer.client.rpc("create_orders", {
      p_checkout: crypto.randomUUID(),
      p_orders: [
        {
          producer_id: producer.id,
          fulfillment: "pickup",
          payment_timing: "prepaid",
          address_id: null,
          items: [{ product_id: productId, quantity: 1, expected_price: 1000 }],
        },
      ],
    });
    expect(o.error).toBeNull();
    orderId = o.data![0].id;
  }, 60_000);

  afterAll(async () => {
    if (!admin) return;
    if (orderId) {
      const { data: files } = await admin.storage.from("order-images").list(orderId);
      if (files?.length) await admin.storage.from("order-images").remove(files.map((f) => `${orderId}/${f.name}`));
      await admin.from("orders").delete().eq("id", orderId);
    }
    if (productId) await admin.from("products").delete().eq("id", productId);
    if (producer) await admin.from("producers").delete().eq("id", producer.id);
    for (const u of [buyer, producer, outsider]) if (u) await admin.auth.admin.deleteUser(u.id);
  }, 60_000);

  it("um terceiro não vê o pedido nem as mensagens", async () => {
    const orders = await outsider.client.from("orders").select("id").eq("id", orderId);
    expect(orders.data).toEqual([]);
    const msgs = await outsider.client.from("order_messages").select("id").eq("order_id", orderId);
    expect(msgs.data).toEqual([]);
  });

  it("o número MCX só aparece a quem tem pedido", async () => {
    const own = await buyer.client.from("producer_payment").select("mcx_phone").eq("producer_id", producer.id);
    expect(own.data).toHaveLength(1);
    const other = await outsider.client.from("producer_payment").select("mcx_phone").eq("producer_id", producer.id);
    expect(other.data).toEqual([]);
  });

  it("order-images: as partes enviam e leem; um terceiro não envia nem lê", async () => {
    const path = `${orderId}/${crypto.randomUUID()}.webp`;
    const up = await buyer.client.storage.from("order-images").upload(path, tinyWebp(), { contentType: "image/webp" });
    expect(up.error).toBeNull();

    const prodRead = await producer.client.storage.from("order-images").createSignedUrl(path, 60);
    expect(prodRead.error).toBeNull();

    const outRead = await outsider.client.storage.from("order-images").createSignedUrl(path, 60);
    expect(outRead.data?.signedUrl ?? null).toBeNull();
    const outDownload = await outsider.client.storage.from("order-images").download(path);
    expect(outDownload.data).toBeNull();

    const outUp = await outsider.client.storage
      .from("order-images")
      .upload(`${orderId}/${crypto.randomUUID()}.webp`, tinyWebp(), { contentType: "image/webp" });
    expect(outUp.error).not.toBeNull();

    const anon = createClient<Database>(URL!, ANON!, { auth: { persistSession: false } });
    const anonRead = await anon.storage.from("order-images").download(path);
    expect(anonRead.data).toBeNull();
  });

  it("product-images: ninguém escreve na pasta de outro produtor", async () => {
    const up = await outsider.client.storage
      .from("product-images")
      .upload(`${producer.id}/${productId}/${crypto.randomUUID()}.webp`, tinyWebp(), { contentType: "image/webp" });
    expect(up.error).not.toBeNull();
  });

  it("Realtime: o terceiro não recebe eventos de pedidos alheios; o produtor recebe", async () => {
    const received = { producer: 0, outsider: 0 };
    const subscribe = (client: Client, who: keyof typeof received) =>
      new Promise<ReturnType<Client["channel"]>>((resolve, reject) => {
        const ch = client
          .channel(`teste-${who}-${run}`)
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "order_messages", filter: `order_id=eq.${orderId}` }, () => {
            received[who]++;
          })
          .subscribe((status) => {
            if (status === "SUBSCRIBED") resolve(ch);
            if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") reject(new Error(status));
          });
      });

    for (const c of [producer.client, outsider.client]) {
      const { data } = await c.auth.getSession();
      c.realtime.setAuth(data.session!.access_token);
    }
    const [a, b] = await Promise.all([subscribe(producer.client, "producer"), subscribe(outsider.client, "outsider")]);

    const ins = await buyer.client
      .from("order_messages")
      .insert({ id: crypto.randomUUID(), order_id: orderId, sender_id: buyer.id, kind: "text", body: "Olá" });
    expect(ins.error).toBeNull();

    await new Promise((r) => setTimeout(r, 4000));
    await Promise.all([a.unsubscribe(), b.unsubscribe()]);
    expect(received.producer).toBeGreaterThanOrEqual(1);
    expect(received.outsider).toBe(0);
  });
});
