#!/usr/bin/env node
// Dados de demonstração (PLANO.md, Fase 2): 6 produtores, 35 produtos com as fotos de design/fotos/ e scripts/demo-fotos/
// e uma conta de comprador com morada.
//
// SÓ PARA DESENVOLVIMENTO. Este script usa a chave de serviço (SUPABASE_SECRET_KEY) fora das rotas
// /api/push/* e /api/cron/*: é a única exceção à regra do CLAUDE.md, porque corre na máquina de quem
// desenvolve, contra um projeto de desenvolvimento, e nunca é importado pela app (não está em src/).
// A chave de serviço ignora a RLS: nunca apontar este script para o projeto de produção.
//
// Uso:  npm run seed:demo              (Supabase local: http://localhost / 127.0.0.1)
//       npm run seed:demo -- --yes     (projeto alojado de DESENVOLVIMENTO; confirma que não é produção)
//
// Pode correr-se várias vezes: reaproveita as contas e não repete produtos com o mesmo nome.
// Antes: aplicar as migrações e supabase/seed.sql (categorias e municípios).

import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { BUYER, CATETE, LUANDA, PASSWORD, PRODUCERS, readPhoto } from "./demo-data.mjs";

const BUCKET = "product-images";

// ─── Salvaguardas ──────────────────────────────────────────────────────────

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const confirmed = process.argv.includes("--yes");

if (!url || !secret) {
  console.error("✗ Faltam NEXT_PUBLIC_SUPABASE_URL e/ou SUPABASE_SECRET_KEY em .env.local.");
  process.exit(1);
}
if (process.env.NODE_ENV === "production") {
  console.error("✗ NODE_ENV=production: os dados de demonstração não correm em produção.");
  process.exit(1);
}
const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?(\/|$)/.test(url);
if (!isLocal && !confirmed) {
  console.error(`✗ ${url} não é um Supabase local.`);
  console.error("  Se for o projeto de DESENVOLVIMENTO (nunca o de produção), confirme com:");
  console.error("    npm run seed:demo -- --yes");
  process.exit(1);
}

const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

// Redimensiona com o sharp (já vem com o Next) se estiver instalado; senão envia o JPEG original
// nas duas versões (as fotos do design têm menos de 50 KB e o bucket aceita image/jpeg até 1 MB).
let sharp = null;
try {
  sharp = (await import("sharp")).default;
} catch {
  sharp = null;
}

// ─── Ajudas ────────────────────────────────────────────────────────────────

function fail(step, error) {
  console.error(`✗ ${step}: ${error?.message ?? error}`);
  process.exit(1);
}

async function findUserByEmail(email) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) fail("listar contas", error);
    const user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (user) return user;
    if (data.users.length < 200) return null;
  }
  return null;
}

/** Conta confirmada com nome, telemóvel e termos em user_metadata (como o registo da app). */
async function ensureUser({ email, full_name, phone }) {
  const user_metadata = { full_name, phone, terms: true };
  const { data, error } = await db.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata });
  let id = data?.user?.id;
  if (error) {
    const existing = await findUserByEmail(email);
    if (!existing) fail(`criar ${email}`, error);
    id = existing.id;
    const { error: updateError } = await db.auth.admin.updateUserById(id, { password: PASSWORD, email_confirm: true, user_metadata });
    if (updateError) fail(`atualizar ${email}`, updateError);
  }
  // O gatilho handle_new_user cria o perfil na primeira vez; aqui garante-se nas seguintes.
  const { error: profileError } = await db
    .from("profiles")
    .upsert({ id, full_name, phone, terms_accepted_at: new Date().toISOString() }, { onConflict: "id" });
  if (profileError) fail(`perfil de ${email}`, profileError);
  return id;
}

async function photoVersions(file) {
  const original = await readPhoto(file);
  if (!sharp) return { ext: "jpg", type: "image/jpeg", large: original, small: original };
  const resize = (side, quality) =>
    sharp(original).rotate().resize({ width: side, height: side, fit: "inside", withoutEnlargement: true }).webp({ quality }).toBuffer();
  return { ext: "webp", type: "image/webp", large: await resize(1200, 82), small: await resize(400, 80) };
}

async function upload(objectPath, body, contentType) {
  const { error } = await db.storage.from(BUCKET).upload(objectPath, body, { contentType, upsert: false, cacheControl: "31536000" });
  if (error) fail(`enviar ${objectPath}`, error);
}

async function ensureProduct(producerId, def) {
  const { data: existing, error: findError } = await db
    .from("products")
    .select("id")
    .eq("producer_id", producerId)
    .eq("name", def.name)
    .maybeSingle();
  if (findError) fail(`procurar ${def.name}`, findError);
  if (existing) return { created: false };

  const id = randomUUID();
  const { photos, ...fields } = def;
  const { error } = await db.from("products").insert({ id, producer_id: producerId, is_active: true, description: null, ...fields });
  if (error) fail(`criar ${def.name}`, error);

  // product-images/{producer_id}/{product_id}/{uuid}.{ext} e {uuid}-400.{ext} (lib/images.ts → smallVariant)
  const rows = [];
  for (const [position, file] of photos.entries()) {
    const v = await photoVersions(file);
    const uuid = randomUUID();
    const large = `${producerId}/${id}/${uuid}.${v.ext}`;
    const small = `${producerId}/${id}/${uuid}-400.${v.ext}`;
    await upload(large, v.large, v.type);
    await upload(small, v.small, v.type);
    rows.push({ product_id: id, path: large, position });
  }
  const { error: imagesError } = await db.from("product_images").insert(rows);
  if (imagesError) fail(`fotos de ${def.name}`, imagesError);
  return { created: true };
}

// ─── Execução ──────────────────────────────────────────────────────────────

const { data: municipalities, error: geoError } = await db.from("municipalities").select("id");
if (geoError) fail("ler municípios", geoError);
const known = new Set(municipalities.map((m) => m.id));
for (const id of [LUANDA.viana, LUANDA.cacuaco, LUANDA.belas, CATETE]) {
  if (!known.has(id)) fail("municípios", `falta o município ${id}. Aplique primeiro supabase/seed.sql.`);
}

console.log(`A preparar os dados de demonstração em ${url}${sharp ? "" : " (sem sharp: JPEG original nas duas versões)"}…\n`);

let createdProducts = 0;
for (const p of PRODUCERS) {
  const id = await ensureUser(p);
  const { error: producerError } = await db
    .from("producers")
    .upsert({ id, whatsapp_phone: p.phone, is_active: true, ...p.producer }, { onConflict: "id" });
  if (producerError) fail(`perfil de produtor ${p.producer.name}`, producerError);
  const { error: paymentError } = await db
    .from("producer_payment")
    .upsert({ producer_id: id, mcx_phone: p.phone }, { onConflict: "producer_id" });
  if (paymentError) fail(`Multicaixa Express de ${p.producer.name}`, paymentError);

  const { error: zonesDeleteError } = await db.from("producer_delivery_zones").delete().eq("producer_id", id);
  if (zonesDeleteError) fail(`zonas de ${p.producer.name}`, zonesDeleteError);
  if (p.zones.length > 0) {
    const { error: zonesError } = await db
      .from("producer_delivery_zones")
      .insert(p.zones.map((municipality_id) => ({ producer_id: id, municipality_id })));
    if (zonesError) fail(`zonas de ${p.producer.name}`, zonesError);
  }

  for (const def of p.products) {
    const { created } = await ensureProduct(id, def);
    if (created) createdProducts++;
    console.log(`  ${created ? "+" : "="} ${p.producer.name} · ${def.name}`);
  }
}

const buyerId = await ensureUser(BUYER);
const { data: addresses, error: addressReadError } = await db
  .from("addresses")
  .select("id")
  .eq("user_id", buyerId)
  .eq("label", BUYER.address.label);
if (addressReadError) fail("ler moradas", addressReadError);
if (!addresses?.length) {
  const { error: addressError } = await db.from("addresses").insert({ user_id: buyerId, ...BUYER.address });
  if (addressError) fail("criar morada", addressError);
}

console.log(`\n✓ ${createdProducts} produtos novos.\n`);
console.log("Contas de demonstração (palavra-passe de todas: %s)\n", PASSWORD);
for (const p of PRODUCERS) console.log(`  Produtor   ${p.email.padEnd(30)} ${p.producer.name}`);
console.log(`  Comprador  ${BUYER.email.padEnd(30)} ${BUYER.full_name} (morada: ${BUYER.address.street}, Viana)`);
console.log("\nSó para desenvolvimento. Não usar estes dados em produção.");
