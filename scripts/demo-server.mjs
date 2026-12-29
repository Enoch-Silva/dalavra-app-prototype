#!/usr/bin/env node
// Supabase de demonstração: serve os dados estáticos de demo-data.mjs sem projeto Supabase.
//
// SÓ PARA DESENVOLVIMENTO. Corre as migrações reais (com a RLS e as funções do pedido) num Postgres em
// memória (PGlite) e responde à parte da API do Supabase que a app usa: REST, Auth, Storage e Realtime.
// Assim a app não tem código de demonstração: para ligar ao projeto real basta preencher o .env.local
// e voltar a `npm run dev`.
//
// Uso:  npm run dev:demo        (este servidor e a app, juntos)
//       npm run demo:server     (só este servidor)
//
// Os dados voltam ao início cada vez que o servidor arranca. Só aceita ligações desta máquina.
// Não imita: e-mails, limites de tentativas, políticas do Storage e RLS nos eventos Realtime.

import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { BUYER, ORDERS, OTHER_BUYERS, PASSWORD, PRODUCERS, readPhoto } from "./demo-data.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOST = "127.0.0.1";
const PORT = Number(process.env.DEMO_PORT ?? 54321);
// Assina só as sessões deste servidor local; fixo para a sessão continuar depois de reiniciar.
const JWT_SECRET = "demonstracao-local-sem-valor-nenhum";
const SESSION_S = 7 * 24 * 3600;

if (process.env.NODE_ENV === "production") {
  console.error("✗ NODE_ENV=production: o servidor de demonstração não corre em produção.");
  process.exit(1);
}

/** UUID estável a partir de um nome: as ligações e a cesta continuam válidas depois de reiniciar. */
function stableId(name) {
  const h = createHash("sha256").update(name).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

// ─── Base de dados ─────────────────────────────────────────────────────────

const db = new PGlite({ extensions: { unaccent, pg_trgm } });

async function migrate() {
  // Imitações mínimas do que o Supabase já traz (as mesmas de supabase/tests/flows.test.mjs).
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema extensions;
    grant usage on schema auth, extensions, public to anon, authenticated, service_role;
    create table auth.users (id uuid primary key, email text unique, raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid, bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as
      $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    create publication supabase_realtime;
    create schema vault; create table vault.decrypted_secrets (name text, decrypted_secret text);
    create schema cron; create function cron.schedule(text, text, text) returns bigint language sql as 'select 1::bigint';
  `);
  const dir = path.join(ROOT, "supabase", "migrations");
  for (const file of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
    const sql = await readFile(path.join(dir, file), "utf8");
    await db.exec(sql.replace(/create extension if not exists pg_(cron|net);/g, ""));
  }
  await db.exec(await readFile(path.join(ROOT, "supabase", "seed.sql"), "utf8"));
  await db.exec(`
    grant all on all tables in schema public to service_role;
    grant all on all sequences in schema public to service_role;
    grant execute on all functions in schema public to service_role;
  `);
}

const minutesAgo = (n) => (n == null ? null : new Date(Date.now() - n * 60_000).toISOString());
/** Hoje em Luanda (UTC+1) mais n dias, "YYYY-MM-DD". */
const dayFromToday = (n) => new Date(Date.now() + 3600_000 + n * 86_400_000).toISOString().slice(0, 10);

async function insert(table, row) {
  const cols = Object.keys(row).filter((k) => row[k] !== undefined);
  await db.query(
    `insert into ${table} (${cols.map(ident).join(", ")}) values (${cols.map((_, i) => `$${i + 1}`).join(", ")})`,
    cols.map((c) => row[c]),
  );
}

const accounts = new Map(); // e-mail → { id, email, password, meta }
const usersById = new Map();

async function addUser({ email, full_name, phone, password = PASSWORD, id = stableId(email) }) {
  const meta = { full_name, phone, terms: true };
  await insert("auth.users", { id, email, raw_user_meta_data: JSON.stringify(meta) });
  const user = { id, email, password, meta };
  accounts.set(email, user);
  usersById.set(id, user);
  return id;
}

async function seed() {
  const products = new Map(); // "e-mail do produtor|nome" → linha
  const producers = new Map();

  for (const p of PRODUCERS) {
    const id = await addUser(p);
    await insert("producers", { id, whatsapp_phone: p.phone, ...p.producer });
    await insert("producer_payment", { producer_id: id, mcx_phone: p.phone });
    for (const municipality_id of p.zones) await insert("producer_delivery_zones", { producer_id: id, municipality_id });
    producers.set(p.email, { id, ...p.producer });
    for (const [turn, { photos, ...def }] of p.products.entries()) {
      const productId = stableId(`${p.email}|${def.name}`);
      // Do mais recente para o mais antigo, um de cada produtor à vez, como no catálogo do design.
      await insert("products", { id: productId, producer_id: id, ...def, created_at: minutesAgo(60 * (1 + turn * PRODUCERS.length + PRODUCERS.indexOf(p))) });
      for (const [position, file] of photos.entries()) await insert("product_images", { product_id: productId, path: `demo/${file}`, position });
      products.set(`${p.email}|${def.name}`, { id: productId, ...def, image: `demo/${photos[0]}` });
    }
  }
  const buyerId = await addUser(BUYER);
  const addressId = stableId("morada-ana");
  await insert("addresses", { id: addressId, user_id: buyerId, ...BUYER.address });
  for (const b of OTHER_BUYERS) await addUser(b);

  const names = new Map((await db.query("select id, name from municipalities")).rows.map((m) => [m.id, m.name]));
  // As mensagens têm horas passadas: os gatilhos poriam a hora de agora.
  await db.exec("alter table order_messages disable trigger user");
  for (const o of ORDERS) {
    const buyer = accounts.get(o.buyer);
    const producer = producers.get(o.producer);
    const id = stableId(o.ref);
    const delivery = o.fulfillment === "delivery";
    const items = o.items.map(([name, quantity]) => ({ product: products.get(`${o.producer}|${name}`), quantity }));
    const agreed = o.status === "confirmed" || o.status === "delivered";
    const date = o.schedule ? dayFromToday(o.schedule.in) : null;
    await insert("orders", {
      id,
      ref: o.ref,
      checkout_id: stableId(`${o.ref}-checkout`),
      buyer_id: buyer.id,
      producer_id: producer.id,
      status: o.status ?? "pending",
      payment_timing: o.timing,
      payment_status: o.paidAgo != null ? "paid" : "unpaid",
      fulfillment: o.fulfillment,
      pay_on_delivery_method: o.payMethod,
      buyer_name: buyer.meta.full_name,
      producer_name: producer.name,
      place_text: delivery
        ? `${BUYER.address.street} — ${names.get(BUYER.address.municipality_id)}`
        : `${producer.pickup_address}, ${names.get(producer.municipality_id)}`,
      place_reference: delivery ? BUYER.address.reference : producer.pickup_hours,
      address_id: delivery ? addressId : null,
      items_total: items.reduce((sum, i) => sum + i.product.price * i.quantity, 0),
      delivery_fee: delivery ? producer.delivery_fee : 0,
      scheduled_date: agreed ? date : null,
      scheduled_window: agreed ? o.schedule.window : null,
      proof_sent_at: minutesAgo(o.proofAgo),
      paid_at: minutesAgo(o.paidAgo),
      confirmed_at: minutesAgo(o.confirmedAgo),
      delivered_at: minutesAgo(o.deliveredAgo),
      cancelled_at: minutesAgo(o.cancelledAgo),
      created_at: minutesAgo(o.ago),
    });
    for (const { product: p, quantity } of items) {
      await insert("order_items", { order_id: id, product_id: p.id, name: p.name, unit: p.unit, image_path: p.image, unit_price: p.price, quantity });
    }
    const message = (m) =>
      insert("order_messages", { id: randomUUID(), order_id: id, created_at: minutesAgo(m.ago), read_at: m.unread ? null : minutesAgo(m.ago - 1), ...m.row });
    await message({ ago: o.ago, row: { kind: "system", body: "Pedido enviado" } });
    for (const m of o.chat) {
      const sender_id = m.from === "buyer" ? buyer.id : m.from === "producer" ? producer.id : null;
      if (m.proposal) {
        const proposalId = randomUUID();
        await insert("delivery_proposals", {
          id: proposalId,
          order_id: id,
          proposed_by: sender_id,
          date,
          time_window: o.schedule.window,
          note: o.schedule.note ?? null,
          status: m.proposal,
          created_at: minutesAgo(m.ago),
          accepted_at: m.proposal === "accepted" ? minutesAgo(o.confirmedAgo) : null,
        });
        await message({ ...m, row: { kind: "proposal", sender_id, proposal_id: proposalId } });
      } else if (m.proof) {
        await message({ ...m, row: { kind: "image", sender_id, image_path: `${id}/comprovativo.webp`, is_payment_proof: true } });
      } else {
        const [, month, day] = (date ?? "--").split("-");
        const body = m.agreed ? `${delivery ? "Entrega combinada" : "Levantamento combinado"} para ${day}/${month}, ${o.schedule.window}` : m.text;
        await message({ ...m, row: { kind: sender_id ? "text" : "system", sender_id, body } });
      }
    }
  }
  await db.exec("alter table order_messages enable trigger user");
  await db.query("select setval('order_ref_seq', $1)", [Math.max(...ORDERS.map((o) => Number(o.ref.slice(3))))]);
}

/** Corre uma função com o papel e o utilizador do pedido: a RLS aplica-se como no Supabase. */
function asUser({ role, uid }, fn) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('app.uid', $1, true)", [uid ?? ""]);
    await tx.exec(`set local role ${role}`);
    return fn(tx);
  });
}

// ─── REST: a parte do PostgREST que a app usa ──────────────────────────────

class HttpError extends Error {
  constructor(status, body) {
    super(body.message ?? body.msg ?? String(status));
    this.status = status;
    this.body = body;
  }
}
const badRequest = (message) => new HttpError(400, { code: "PGRST100", message, details: null, hint: null });

function ident(name) {
  if (!/^[a-z_][a-z0-9_]*$/i.test(name)) throw badRequest(`nome inválido: ${name}`);
  return `"${name}"`;
}
const literal = (v) => `'${String(v).replaceAll("'", "''")}'`;

/** Divide por vírgulas fora de parênteses e de aspas. */
function splitTop(s) {
  const out = [];
  let depth = 0;
  let quoted = false;
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\" && quoted) cur += c + s[++i];
    else {
      if (c === '"') quoted = !quoted;
      else if (!quoted && c === "(") depth++;
      else if (!quoted && c === ")") depth--;
      if (c === "," && !depth && !quoted) {
        out.push(cur);
        cur = "";
      } else cur += c;
    }
  }
  if (cur) out.push(cur);
  return out;
}
const unquote = (v) => (/^".*"$/s.test(v) ? v.slice(1, -1).replace(/\\(.)/g, "$1") : v);

let relations = []; // chaves estrangeiras: { name, from, column, to, ref }
let functions = new Map(); // nome → { set, type, args: { nome: tipo } }

async function introspect() {
  relations = (
    await db.query(`
      select c.conname as name, c.conrelid::regclass::text as "from", a.attname as "column", c.confrelid::regclass::text as "to", r.attname as ref
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      join pg_attribute r on r.attrelid = c.confrelid and r.attnum = c.confkey[1]
      where c.contype = 'f' and c.connamespace = 'public'::regnamespace`)
  ).rows;
  const rows = (
    await db.query(`
      select p.proname, p.proretset, t.typname, p.proargnames, array(select format_type(x, null) from unnest(p.proargtypes) x) as types
      from pg_proc p join pg_type t on t.oid = p.prorettype where p.pronamespace = 'public'::regnamespace`)
  ).rows;
  functions = new Map(
    rows.map((f) => [f.proname, { set: f.proretset, type: f.typname, args: Object.fromEntries(f.types.map((t, i) => [f.proargnames?.[i], t])) }]),
  );
}

/** "id, x:tabela!chave!inner(a, b(c))" → { columns, embeds } */
function parseSelect(text) {
  const node = { columns: [], embeds: [] };
  for (const part of splitTop(text.replace(/\s+/g, "") || "*")) {
    const m = /^(?:(\w+):)?(\w+)((?:!\w+)*)\((.*)\)$/s.exec(part);
    if (m) {
      const hints = m[3].split("!").filter(Boolean);
      node.embeds.push({
        key: m[1] ?? m[2],
        table: m[2],
        inner: hints.includes("inner"),
        hint: hints.find((h) => h !== "inner" && h !== "left"),
        ...parseSelect(m[4]),
      });
    } else {
      const [name, alias] = part.split(":").reverse();
      node.columns.push({ name, alias: alias ?? name });
    }
  }
  return node;
}

const OPS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", like: "like", ilike: "ilike" };

function condition(alias, column, expr) {
  const col = `${alias}.${ident(column)}`;
  const negate = expr.startsWith("not.");
  const [, op, value] = /^(\w+)\.(.*)$/s.exec(negate ? expr.slice(4) : expr) ?? [];
  let sql;
  if (op === "is") {
    if (!/^(null|true|false)$/.test(value)) throw badRequest(`is.${value}`);
    sql = `${col} is ${value}`;
  } else if (op === "in") {
    const list = splitTop(value.slice(1, -1)).map((v) => literal(unquote(v)));
    sql = list.length ? `${col} in (${list.join(", ")})` : "false";
  } else if (op in OPS) {
    const v = op === "like" || op === "ilike" ? value.replaceAll("*", "%") : value;
    sql = `${col} ${OPS[op]} ${literal(v)}`;
  } else throw badRequest(`operador ${expr}`);
  return negate ? `not (${sql})` : sql;
}

/** or=(a.eq.1,and(b.lt.2,c.is.null)) */
function logic(alias, joiner, text) {
  const parts = splitTop(text.slice(1, -1)).map((p) => {
    const group = /^(and|or)(\(.*\))$/s.exec(p);
    if (group) return logic(alias, group[1], group[2]);
    const dot = p.indexOf(".");
    // Só o valor vem entre aspas: created_at.lt."2026-…"
    const [, head, value] = /^((?:not\.)?\w+\.)(.*)$/s.exec(p.slice(dot + 1)) ?? [];
    return condition(alias, p.slice(0, dot), head + (head?.endsWith("in.") ? value : unquote(value)));
  });
  return `(${parts.join(` ${joiner} `)})`;
}

const RESERVED = new Set(["select", "order", "limit", "offset", "columns", "on_conflict"]);

/** Separa os parâmetros da tabela principal dos das relações ("producers.municipality_id"). */
function splitParams(params, embeds) {
  const own = [];
  const nested = new Map();
  for (const [k, v] of params) {
    const dot = k.indexOf(".");
    const head = k.slice(0, dot);
    if (dot > 0 && embeds.some((e) => e.key === head || e.table === head)) {
      nested.set(head, [...(nested.get(head) ?? []), [k.slice(dot + 1), v]]);
    } else own.push([k, v]);
  }
  return { own, nested };
}

function whereOf(alias, own) {
  return own
    .filter(([k]) => !RESERVED.has(k))
    .map(([k, v]) => (k === "or" || k === "and" ? logic(alias, k, v) : condition(alias, k, v)));
}

function orderLimit(alias, own) {
  const get = (k) => own.find(([key]) => key === k)?.[1];
  let sql = "";
  if (get("order")) {
    const terms = splitTop(get("order")).map((t) => {
      const [col, ...mods] = t.split(".");
      const nulls = mods.includes("nullslast") ? " nulls last" : mods.includes("nullsfirst") ? " nulls first" : "";
      return `${alias}.${ident(col)}${mods.includes("desc") ? " desc" : ""}${nulls}`;
    });
    sql += ` order by ${terms.join(", ")}`;
  }
  if (get("limit")) sql += ` limit ${Number(get("limit"))}`;
  if (get("offset")) sql += ` offset ${Number(get("offset"))}`;
  return sql;
}

let aliasSeq = 0;

/** Colunas e condições de uma tabela já com alias, com as relações pedidas. */
function render(table, alias, node, params) {
  const { own, nested } = splitParams(params, node.embeds);
  const cols = node.columns.map((c) => (c.name === "*" ? `${alias}.*` : `${alias}.${ident(c.name)} as ${ident(c.alias)}`));
  const where = whereOf(alias, own);
  for (const e of node.embeds) {
    const usable = relations.filter((r) => !e.hint || r.name === e.hint || r.column === e.hint);
    const one = usable.find((r) => r.from === table && r.to === e.table);
    const many = one ? null : usable.find((r) => r.to === table && r.from === e.table);
    if (!one && !many) throw badRequest(`sem relação entre ${table} e ${e.table}`);
    const a = `t${++aliasSeq}`;
    const sub = render(e.table, a, e, [...(nested.get(e.key) ?? []), ...(e.key === e.table ? [] : (nested.get(e.table) ?? []))]);
    const join = one ? `${a}.${ident(one.ref)} = ${alias}.${ident(one.column)}` : `${a}.${ident(many.column)} = ${alias}.${ident(many.ref)}`;
    const from = `from public.${ident(e.table)} ${a} where ${[join, ...sub.where].join(" and ")}`;
    const rows = `(select ${sub.cols.join(", ")} ${from}${sub.tail}) x`;
    cols.push(`${one ? `(select row_to_json(x) from ${rows})` : `(select coalesce(json_agg(x), '[]'::json) from ${rows})`} as ${ident(e.key)}`);
    if (e.inner) where.push(`exists (select 1 ${from})`);
  }
  return { cols, where, tail: orderLimit(alias, own) };
}

/** O Postgres escreve o JSON: datas e números ficam como no PostgREST. */
const asJson = (query) => `select row_to_json(q)::text as v from (${query}) q`;

async function rest(req, url, who) {
  const name = url.pathname.slice("/rest/v1/".length);
  const prefer = req.headers.prefer ?? "";
  const body = req.method === "GET" || req.method === "HEAD" ? null : (await readBody(req)).toString();

  if (name.startsWith("rpc/")) {
    const fn = name.slice(4);
    const def = functions.get(fn);
    if (!def) throw new HttpError(404, { code: "PGRST202", message: `função ${fn} não existe`, details: null, hint: null });
    const args = Object.entries(JSON.parse(body || "{}"));
    for (const [k] of args) if (!def.args[k]) throw badRequest(`argumento ${k}`);
    const call = `public.${ident(fn)}(${args.map(([k], i) => `${ident(k)} => $${i + 1}::${def.args[k]}`).join(", ")})`;
    const values = args.map(([, v]) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v));
    const { rows } = await asUser(who, (tx) => tx.query(`select to_json(f) as v from ${call} f`, values));
    if (def.type === "void") return { status: 204 };
    return { status: 200, json: def.set ? rows.map((r) => r.v) : (rows[0]?.v ?? null) };
  }

  const table = ident(name).slice(1, -1);
  const params = [...url.searchParams];
  const node = parseSelect(url.searchParams.get("select") ?? "*");
  const single = (req.headers.accept ?? "").includes("vnd.pgrst.object");
  const wantsRows = req.method === "GET" || req.method === "HEAD" || prefer.includes("return=representation");
  let sql;
  let args = [];
  let count = null;

  if (req.method === "GET" || req.method === "HEAD") {
    const q = render(table, "t", node, params);
    const from = `from public.${ident(table)} t${q.where.length ? ` where ${q.where.join(" and ")}` : ""}`;
    sql = asJson(`select ${q.cols.join(", ")} ${from}${q.tail}`);
    if (prefer.includes("count=")) count = `select count(*)::int as n ${from}`;
  } else {
    const filters = whereOf("w", params).join(" and ");
    // Sem filtros o PostgREST do Supabase também recusa.
    if (req.method !== "POST" && !filters) throw new HttpError(400, { code: "21000", message: `${req.method} requires a WHERE clause`, details: null, hint: null });
    let write;
    if (req.method === "DELETE") write = `delete from public.${ident(table)} w where ${filters}`;
    else {
      const parsed = JSON.parse(body);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const keys = [...new Set(list.flatMap((r) => Object.keys(r)))];
      const cols = keys.map(ident);
      args = [JSON.stringify(list)];
      const source = `json_populate_recordset(null::public.${ident(table)}, $1::json) j`;
      if (req.method === "PATCH") {
        write = `update public.${ident(table)} w set ${cols.map((c) => `${c} = j.${c}`).join(", ")} from ${source} where ${filters}`;
      } else {
        write = `insert into public.${ident(table)} (${cols.join(", ")}) select ${cols.map((c) => `j.${c}`).join(", ")} from ${source}`;
        const conflict = url.searchParams.get("on_conflict")?.split(",");
        if (prefer.includes("resolution=") && conflict) {
          const set = keys.filter((k) => !conflict.includes(k)).map((k) => `${ident(k)} = excluded.${ident(k)}`);
          const action = prefer.includes("ignore-duplicates") || !set.length ? "do nothing" : `do update set ${set.join(", ")}`;
          write += ` on conflict (${conflict.map(ident).join(", ")}) ${action}`;
        }
      }
    }
    // Sem representação não se pede `returning`: exigiria também permissão de leitura.
    sql = write;
    if (wantsRows) sql = `with t as (${write} returning ${req.method === "POST" ? "*" : "w.*"}) ${asJson(`select ${render(table, "t", node, []).cols.join(", ")} from t`)}`;
  }

  const result = await asUser(who, async (tx) => ({
    rows: (await tx.query(sql, args)).rows.map((r) => JSON.parse(r.v)),
    total: count ? (await tx.query(count)).rows[0].n : null,
  }));

  if (!wantsRows) return { status: req.method === "POST" ? 201 : 204 };
  if (single && result.rows.length !== 1) {
    throw new HttpError(406, {
      code: "PGRST116",
      message: "Cannot coerce the result to a single JSON object",
      details: `The result contains ${result.rows.length} rows`,
      hint: null,
    });
  }
  const n = result.rows.length;
  return {
    status: req.method === "POST" ? 201 : 200,
    json: single ? result.rows[0] : result.rows,
    headers: { "content-range": `${n ? `0-${n - 1}` : "*"}/${result.total ?? "*"}` },
  };
}

// ─── Auth ──────────────────────────────────────────────────────────────────

const b64 = (v) => Buffer.from(v).toString("base64url");
const sign = (data) => createHmac("sha256", JWT_SECRET).update(data).digest("base64url");

function makeToken(payload) {
  const data = `${b64(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64(JSON.stringify(payload))}`;
  return `${data}.${sign(data)}`;
}

function readToken(token) {
  const [head, payload, signature] = (token ?? "").split(".");
  if (!signature) return null;
  const expected = Buffer.from(sign(`${head}.${payload}`));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const claims = JSON.parse(Buffer.from(payload, "base64url"));
  return claims.exp > Date.now() / 1000 ? claims : null;
}

const userJson = (u) => ({
  id: u.id,
  aud: "authenticated",
  role: "authenticated",
  email: u.email,
  email_confirmed_at: "2026-01-01T00:00:00Z",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: u.meta,
  identities: [{ id: u.id, user_id: u.id, identity_id: u.id, provider: "email", identity_data: { email: u.email } }],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
});

function session(user) {
  const now = Math.floor(Date.now() / 1000);
  const claims = { sub: user.id, aud: "authenticated", role: "authenticated", email: user.email, iat: now, exp: now + SESSION_S, session_id: randomUUID() };
  return {
    access_token: makeToken(claims),
    token_type: "bearer",
    expires_in: SESSION_S,
    expires_at: claims.exp,
    refresh_token: makeToken({ refresh: user.id, exp: now + 30 * SESSION_S }),
    user: userJson(user),
  };
}

const authError = (status, code, msg) => new HttpError(status, { code: status, error_code: code, msg });

async function auth(req, url, who) {
  const route = url.pathname.slice("/auth/v1/".length);
  const raw = req.method === "GET" ? "" : (await readBody(req)).toString();
  const body = raw ? JSON.parse(raw) : {};
  const email = body.email?.trim().toLowerCase();

  if (route === "token") {
    if (url.searchParams.get("grant_type") === "refresh_token") {
      const user = usersById.get(readToken(body.refresh_token)?.refresh);
      if (!user) throw authError(400, "refresh_token_not_found", "Invalid Refresh Token");
      return { status: 200, json: session(user) };
    }
    const user = accounts.get(email);
    if (!user || user.password !== body.password) throw authError(400, "invalid_credentials", "Invalid login credentials");
    return { status: 200, json: session(user) };
  }
  if (route === "signup") {
    if (accounts.has(email)) throw authError(422, "user_already_exists", "User already registered");
    // Sem e-mail para confirmar: a conta fica logo com sessão.
    const id = await addUser({ ...body.data, email, password: body.password, id: randomUUID() });
    return { status: 200, json: session(usersById.get(id)) };
  }
  if (route === "user") {
    const user = usersById.get(who.uid);
    if (!user) throw authError(403, "bad_jwt", "invalid JWT");
    if (req.method === "PUT" && body.password) user.password = body.password;
    return { status: 200, json: userJson(user) };
  }
  if (route === "logout") return { status: 204 };
  // Não há e-mails na demonstração: respondem como se tivessem sido enviados.
  if (route === "recover" || route === "resend") return { status: 200, json: {} };
  if (route === ".well-known/jwks.json") return { status: 200, json: { keys: [] } };
  throw authError(404, "not_found", `sem ${route} na demonstração`);
}

// ─── Storage ───────────────────────────────────────────────────────────────

const files = new Map(); // "bucket/caminho" → { type, data }

/** Comprovativo de exemplo dos pedidos da demonstração. */
const PROOF_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640" viewBox="0 0 480 640" font-family="sans-serif">
<rect width="480" height="640" fill="#F5F8F3"/><rect x="40" y="60" width="400" height="520" rx="24" fill="#fff" stroke="#DCE6D5" stroke-width="2"/>
<circle cx="240" cy="160" r="44" fill="#D8F5CF"/><path d="M220 161l14 14 28-30" fill="none" stroke="#005300" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
<text x="240" y="256" text-anchor="middle" font-size="26" font-weight="700" fill="#141E11">Comprovativo</text>
<text x="240" y="292" text-anchor="middle" font-size="20" fill="#4A5A44">Imagem de exemplo</text>
<g fill="#EEF3EA"><rect x="80" y="340" width="320" height="20" rx="10"/><rect x="80" y="384" width="240" height="20" rx="10"/><rect x="80" y="428" width="280" height="20" rx="10"/></g></svg>`;

async function readObject(bucket, name) {
  const stored = files.get(`${bucket}/${name}`);
  if (stored) return stored;
  if (bucket === "product-images" && name.startsWith("demo/")) {
    // As fotos são pequenas: servem para as duas versões (a pequena é …-400.jpg).
    const file = path.basename(name).replace(/-400\.jpg$/, ".jpg");
    return { type: "image/jpeg", data: await readPhoto(file) };
  }
  if (bucket === "order-images" && name.endsWith("/comprovativo.webp")) return { type: "image/svg+xml", data: Buffer.from(PROOF_SVG) };
  throw new HttpError(404, { statusCode: "404", error: "not_found", message: "Object not found" });
}

async function storage(req, url, who) {
  const parts = decodeURIComponent(url.pathname.slice("/storage/v1/object/".length)).split("/");
  if (req.method === "GET") {
    const kind = parts.shift();
    const bucket = parts.shift();
    const name = parts.join("/");
    const allowed = kind === "public" ? bucket === "product-images" : kind === "sign" && readToken(url.searchParams.get("token"))?.url === `${bucket}/${name}`;
    if (!allowed) throw new HttpError(400, { statusCode: "400", error: "invalid", message: "Object not found" });
    const file = await readObject(bucket, name).catch((e) => {
      throw e.code === "ENOENT" ? new HttpError(404, { statusCode: "404", error: "not_found", message: "Object not found" }) : e;
    });
    return { status: 200, raw: file.data, headers: { "content-type": file.type, "cache-control": "max-age=3600" } };
  }
  if (!who.uid && who.role !== "service_role") throw new HttpError(401, { statusCode: "401", error: "unauthorized", message: "Unauthorized" });
  if (req.method === "POST" && parts[0] === "sign") {
    const [, bucket, ...rest] = parts;
    await readBody(req);
    const name = rest.join("/");
    const token = makeToken({ url: `${bucket}/${name}`, exp: Math.floor(Date.now() / 1000) + 3600 });
    return { status: 200, json: { signedURL: `/object/sign/${bucket}/${encodeURI(name)}?token=${token}` } };
  }
  if (req.method === "DELETE") {
    const { prefixes = [] } = JSON.parse((await readBody(req)).toString() || "{}");
    for (const p of prefixes) files.delete(`${parts[0]}/${p}`);
    return { status: 200, json: prefixes.map((name) => ({ name })) };
  }
  const key = parts.join("/");
  if (files.has(key) && req.headers["x-upsert"] !== "true") {
    throw new HttpError(409, { statusCode: "409", error: "Duplicate", message: "The resource already exists" });
  }
  let type = req.headers["content-type"] ?? "application/octet-stream";
  let data = await readBody(req);
  if (type.startsWith("multipart/form-data")) {
    const form = await new Response(data, { headers: { "content-type": type } }).formData();
    const file = [...form.values()].find((v) => typeof v !== "string");
    type = file.type;
    data = Buffer.from(await file.arrayBuffer());
  }
  if (!/^image\/(webp|jpeg)$/.test(type)) throw new HttpError(415, { statusCode: "415", error: "invalid_mime_type", message: `mime type ${type} is not supported` });
  files.set(key, { type, data });
  return { status: 200, json: { Key: key, Id: randomUUID() } };
}

// ─── Realtime: WebSocket com o protocolo Phoenix (só postgres_changes) ─────

const sockets = new Set();

function frame(text, opcode = 1) {
  const data = Buffer.from(text);
  const head =
    data.length < 126
      ? Buffer.from([0x80 | opcode, data.length])
      : data.length < 65536
        ? Buffer.from([0x80 | opcode, 126, data.length >> 8, data.length & 255])
        : null;
  if (!head) throw new Error("mensagem Realtime demasiado grande");
  return Buffer.concat([head, data]);
}

function onUpgrade(req, socket) {
  const accept = createHash("sha1").update(`${req.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64");
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const client = { topics: new Map(), send: (msg) => socket.writable && socket.write(frame(JSON.stringify(msg))) };
  sockets.add(client);
  socket.on("close", () => sockets.delete(client));
  socket.on("error", () => sockets.delete(client));

  let buffer = Buffer.alloc(0);
  let message = [];
  socket.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length >= 2) {
      let length = buffer[1] & 127;
      let at = 2;
      if (length === 126) {
        if (buffer.length < 4) return;
        length = buffer.readUInt16BE(2);
        at = 4;
      } else if (length === 127) {
        if (buffer.length < 10) return;
        length = Number(buffer.readBigUInt64BE(2));
        at = 10;
      }
      if (buffer.length < at + 4 + length) return;
      const mask = buffer.subarray(at, at + 4);
      const data = Buffer.from(buffer.subarray(at + 4, at + 4 + length)).map((b, i) => b ^ mask[i & 3]);
      const final = buffer[0] & 128;
      const opcode = buffer[0] & 15;
      buffer = buffer.subarray(at + 4 + length);
      if (opcode === 8) return socket.end(frame("", 8));
      if (opcode === 9) socket.write(frame(data, 10));
      if (opcode > 2) continue;
      message.push(data);
      if (!final) continue;
      const text = Buffer.concat(message).toString();
      message = [];
      onMessage(client, text);
    }
  });
}

function onMessage(client, text) {
  let msg;
  try {
    msg = JSON.parse(text);
  } catch {
    return; // mensagens binárias (broadcast): a app não as usa
  }
  const [joinRef, ref, topic, event, payload] = msg;
  let response = {};
  if (event === "phx_join") {
    const bindings = (payload.config?.postgres_changes ?? []).map((b, i) => ({ ...b, id: i + 1 }));
    client.topics.set(topic, { joinRef, bindings });
    response = { postgres_changes: bindings };
  } else if (event === "phx_leave") client.topics.delete(topic);
  else if (event !== "heartbeat") return;
  client.send([joinRef, ref, topic, "phx_reply", { status: "ok", response }]);
  if (event === "phx_join" && response.postgres_changes.length) {
    client.send([joinRef, null, topic, "system", { extension: "postgres_changes", status: "ok", message: "Subscribed to PostgreSQL", channel: topic.replace(/^realtime:/, "") }]);
  }
}

function broadcast({ type, table, id, record }) {
  const columns = Object.keys(record).map((name) => ({ name, type: "text" }));
  const data = { schema: "public", table, type, commit_timestamp: new Date().toISOString(), columns, record, old_record: { id }, errors: null };
  for (const client of sockets) {
    for (const [topic, { joinRef, bindings }] of client.topics) {
      const ids = bindings
        .filter((b) => b.table === table && (b.event === "*" || b.event === type))
        .filter((b) => {
          const [, column, value] = /^(\w+)=eq\.(.*)$/.exec(b.filter ?? "") ?? [];
          return !b.filter || String(record[column]) === value;
        })
        .map((b) => b.id);
      if (ids.length) client.send([joinRef, null, topic, "postgres_changes", { ids, data }]);
    }
  }
}

async function watchChanges() {
  await db.exec(`
    create function public._demo_changed() returns trigger language plpgsql security definer set search_path = '' as $$
    begin
      perform pg_notify('demo', json_build_object('type', tg_op, 'table', tg_table_name, 'id', new.id)::text);
      return null;
    end $$;
    create trigger zz_demo after insert or update on public.orders for each row execute function public._demo_changed();
    create trigger zz_demo after insert or update on public.order_messages for each row execute function public._demo_changed();
    create trigger zz_demo after insert or update on public.delivery_proposals for each row execute function public._demo_changed();
  `);
  await db.listen("demo", async (text) => {
    try {
      const change = JSON.parse(text);
      const { rows } = await db.query(`select row_to_json(t)::text as v from public.${ident(change.table)} t where id = $1`, [change.id]);
      if (rows[0]) broadcast({ ...change, record: JSON.parse(rows[0].v) });
    } catch (e) {
      console.error("Realtime:", e.message);
    }
  });
}

// ─── HTTP ──────────────────────────────────────────────────────────────────

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

/** Papel e utilizador do pedido: chave de serviço, sessão, ou visitante. */
function identify(req) {
  if (/^sb_secret_/.test(req.headers.apikey ?? "")) return { role: "service_role", uid: null };
  const claims = readToken((req.headers.authorization ?? "").replace(/^Bearer /i, ""));
  return claims?.sub ? { role: "authenticated", uid: claims.sub } : { role: "anon", uid: null };
}

function pgError(e) {
  const status = e.code === "23505" ? 409 : e.code === "42501" ? 403 : 400;
  return new HttpError(status, { code: e.code, message: e.message, details: e.detail ?? null, hint: e.hint ?? null });
}

async function handle(req, res) {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*",
    "access-control-allow-methods": "GET, HEAD, POST, PUT, PATCH, DELETE",
    "access-control-expose-headers": "*",
  };
  if (req.method === "OPTIONS") return res.writeHead(204, cors).end();
  const url = new URL(req.url, `http://${HOST}`);
  try {
    const who = identify(req);
    const route = url.pathname.startsWith("/rest/v1/")
      ? rest
      : url.pathname.startsWith("/auth/v1/")
        ? auth
        : url.pathname.startsWith("/storage/v1/object/")
          ? storage
          : null;
    if (!route) throw new HttpError(404, { message: "não existe na demonstração" });
    const out = await route(req, url, who);
    const headers = { ...cors, ...(out.json !== undefined ? { "content-type": "application/json" } : {}), ...out.headers };
    res.writeHead(out.status, headers).end(out.raw ?? (out.json !== undefined ? JSON.stringify(out.json) : undefined));
  } catch (error) {
    const e = error instanceof HttpError ? error : error.code && error.severity ? pgError(error) : null;
    if (!e) console.error(`${req.method} ${url.pathname}:`, error);
    res.writeHead(e?.status ?? 500, { ...cors, "content-type": "application/json" }).end(JSON.stringify(e?.body ?? { message: "erro na demonstração" }));
  }
}

await migrate();
await seed();
await introspect();
await watchChanges();

const server = http.createServer(handle);
server.on("upgrade", onUpgrade);
server.on("error", (e) => {
  console.error(e.code === "EADDRINUSE" ? `✗ A porta ${PORT} já está ocupada (outro servidor de demonstração ou o Supabase local?).` : e);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  console.log(`✓ Dados de demonstração em http://${HOST}:${PORT} (voltam ao início ao reiniciar)`);
  console.log(`  Palavra-passe de todas as contas: ${PASSWORD}`);
  console.log(`  Comprador  ${BUYER.email}`);
  for (const p of PRODUCERS) console.log(`  Produtor   ${p.email.padEnd(28)} ${p.producer.name}`);
});
