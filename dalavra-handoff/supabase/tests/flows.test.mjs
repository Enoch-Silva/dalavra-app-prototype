// Corre as migrações e os fluxos do pedido num Postgres em memória, sem Docker.
// npm i -D @electric-sql/pglite && node supabase/tests/flows.test.mjs
import {PGlite} from '@electric-sql/pglite'
import {unaccent} from '@electric-sql/pglite/contrib/unaccent'
import {pg_trgm} from '@electric-sql/pglite/contrib/pg_trgm'
import fs from 'fs'
const db=new PGlite({extensions:{unaccent,pg_trgm}})
await db.exec(`create role anon; create role authenticated; create schema auth; create schema extensions;
grant usage on schema auth, extensions, public to anon, authenticated;
create table auth.users(id uuid primary key, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.uid',true),'')::uuid$$;
alter default privileges in schema public grant all on tables to anon, authenticated;`)
// Imitações mínimas do que o Supabase já traz
await db.exec(`create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid,bucket_id text,name text); alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1]$$;
create publication supabase_realtime; create schema vault; create table vault.decrypted_secrets(name text,decrypted_secret text);
create schema cron; create function cron.schedule(text,text,text) returns bigint language sql as 'select 1::bigint';`)
const dir=new URL('../migrations/',import.meta.url)
for(const f of fs.readdirSync(dir).sort()) await db.exec(fs.readFileSync(new URL(f,dir),'utf8').replace(/create extension if not exists pg_(cron|net);/g,''))
await db.exec(fs.readFileSync(new URL('../seed.sql',import.meta.url),'utf8'))
await db.exec('truncate provinces, municipalities, categories cascade')
const U=n=>`00000000-0000-0000-0000-00000000000${n}`,A=U(1),Q=U(2),H=U(3),X=U(4)
await db.exec(`insert into provinces values(1,'Luanda');insert into municipalities values(1,1,'Viana'),(2,1,'Cacuaco'),(3,1,'Talatona');
insert into categories values(1,'legumes','Legumes');
insert into auth.users select ('00000000-0000-0000-0000-00000000000'||i)::uuid, jsonb_build_object('full_name','U'||i,'phone','+24490000010'||i,'terms',true) from generate_series(1,4) i;`)
let pass=0,fail=0
const as=async(u,q,p=[])=>{await db.exec(`reset role; set app.uid='${u||''}'; set role ${u?'authenticated':'anon'}`);try{return (await db.query(q,p)).rows}finally{await db.exec('reset role')}}
const ok=(n,c)=>{c?pass++:(fail++,console.log('FAIL',n))}
const err=async(n,code,f)=>{try{await f();fail++;console.log('FAIL no error',n)}catch(e){e.message.includes(code)?pass++:(fail++,console.log('FAIL',n,e.message))}}
for(const [u,n,d] of [[Q,'Quinta',true],[H,'Horta',false]]){
 await as(u,`insert into producers(id,name,municipality_id,whatsapp_phone,pickup_address,delivery_enabled,delivery_fee) values($1,$2,1,'+244900000101','Kikuxi',$3,1000)`,[u,n,d])
 await as(u,`insert into producer_payment values($1,'+244900000101')`,[u])}
await as(Q,`insert into producer_delivery_zones values($1,1),($1,2)`,[Q])
const mk=async(u,n,pr,st,dv)=>(await as(u,`insert into products(category_id,name,price,unit,stock,delivery_available) values(1,$1,$2,'kg',$3,$4) returning id,search_text`,[n,pr,st,dv]))[0]
const t=await mk(Q,'Tomate maduro',1500,40,true),c=await mk(Q,'Cenoura',1200,25,true),b=await mk(Q,'Brócolos',1800,8,false),k=await mk(H,'Couve',400,3,false)
ok('unaccent',b.search_text==='brocolos')
ok('anon catalog',(await as(null,'select * from products')).length===4)
await err('anon orders','permission denied',()=>as(null,'select * from orders'))
await err('anon profiles','permission denied',()=>as(null,'select * from profiles'))
await err('anon mcx','permission denied',()=>as(null,'select * from producer_payment'))
ok('mcx hidden before',(await as(A,'select * from producer_payment')).length===0)
const ad=async(m)=>(await as(A,`insert into addresses(label,street,municipality_id) values('Casa','Rua 12',$1) returning id`,[m]))[0].id
const viana=await ad(1),tal=await ad(3)
const it=(p,q,e)=>({product_id:p.id,quantity:q,expected_price:e})
const co=(ch,o,u=A)=>as(u,'select * from create_orders($1,$2)',[ch,JSON.stringify(o)])
const g1=(x={})=>({producer_id:Q,fulfillment:'delivery',payment_timing:'prepaid',address_id:viana,items:[it(t,2,1500),it(c,1,1200)],...x})
const g2=(x={})=>({producer_id:H,fulfillment:'pickup',payment_timing:'on_delivery',items:[it(k,2,400)],...x})
const R=()=>crypto.randomUUID()
await err('zone','ADDRESS_OUT_OF_ZONE',()=>co(R(),[g1({address_id:tal})]))
await err('price','PRICE_CHANGED',()=>co(R(),[g1({items:[it(t,1,1400)]})]))
await err('notdeliv','PRODUCT_NOT_DELIVERABLE',()=>co(R(),[g1({items:[it(b,1,1800)]})]))
await err('stock','OUT_OF_STOCK',()=>co(R(),[g1(),g2({items:[it(k,9,400)]})]))
await err('dup stock','products_stock_check',()=>co(R(),[g2({items:[it(k,2,400),it(k,2,400)]})]))
await err('own','OWN_PRODUCT',()=>co(R(),[g1()],Q))
await err('deliv n/a','DELIVERY_UNAVAILABLE',()=>co(R(),[g2({fulfillment:'delivery',address_id:viana})]))
ok('atomic',(await as(A,'select * from orders')).length===0)
const ch=R();const [o1,o2]=await co(ch,[g1(),g2()])
ok('totals',o1.total===5200&&o2.total===800&&o1.place_text==='Rua 12 — Viana')
const again=await co(ch,[g1(),g2()]);ok('idempotent',again.length===2&&again.some(z=>z.id===o1.id))
const st=async p=>(await db.query('select stock from products where id=$1',[p.id])).rows[0].stock
ok('stock dec',await st(t)===38&&await st(k)===1)
ok('mcx visible',(await as(A,'select * from producer_payment')).length===2)
ok('outsider',(await as(X,'select * from orders')).length===0&&(await as(X,'select * from order_messages')).length===0)
await err('direct update','permission denied',()=>as(A,`update orders set payment_status='paid'`))
await err('internal fn','permission denied',()=>as(A,`select _restore_stock($1)`,[o1.id]))
await err('buyer paid','ORDER_NOT_FOUND',()=>as(A,'select mark_order_paid($1)',[o1.id]))
await err('propose before paid','INVALID_STATE',()=>as(Q,`select propose_delivery($1,'2099-01-01','10h–12h')`,[o1.id]))
ok('contact hidden',(await as(A,'select get_order_contact($1) c',[o1.id]))[0]?.c==null)
const msg=(u,o,s={})=>{const m={id:R(),kind:'text',body:'oi',image_path:null,proof:false,sender:u,...s};return as(u,`insert into order_messages(id,order_id,sender_id,kind,body,image_path,is_payment_proof) values($1,$2,$3,$4,$5,$6,$7)`,[m.id,o.id,m.sender,m.kind,m.body,m.image_path,m.proof])}
await msg(Q,o1)
await err('outsider msg','row-level security',()=>msg(X,o1))
await err('spoof','row-level security',()=>msg(A,o1,{sender:Q}))
await err('fake system','row-level security',()=>msg(A,o1,{kind:'system'}))
await err('producer proof','row-level security',()=>msg(Q,o1,{kind:'image',image_path:o1.id+'/a.webp',proof:true}))
await err('foreign path','row-level security',()=>msg(A,o1,{kind:'image',image_path:o2.id+'/a.webp'}))
await msg(A,o1,{kind:'image',image_path:o1.id+'/a.webp',proof:true,body:null})
ok('proof set',(await as(A,'select proof_sent_at from orders where id=$1',[o1.id]))[0].proof_sent_at)
let d=(await as(Q,'select * from producer_dashboard'))[0];ok('dash',Number(d.to_confirm)===1&&Number(d.receivable)===5200)
await err('cancel after proof','PROOF_ALREADY_SENT',()=>as(A,'select cancel_order($1)',[o1.id]))
await as(Q,'select mark_order_paid($1)',[o1.id])
ok('contact',(await as(A,'select get_order_contact($1) c',[o1.id]))[0].c==='+244900000101'&&(await as(Q,'select get_order_contact($1) c',[o1.id]))[0].c==='+244900000101')
await err('buyer first','PRODUCER_PROPOSES_FIRST',()=>as(A,`select propose_delivery($1,'2099-01-01','10h–12h')`,[o1.id]))
await err('past','DATE_IN_PAST',()=>as(Q,`select propose_delivery($1,'2020-01-01','10h–12h')`,[o1.id]))
const p1=(await as(Q,`select * from propose_delivery($1,'2099-01-01','10h–12h','Ligo')`,[o1.id]))[0]
await err('self accept','INVALID_STATE',()=>as(Q,'select accept_proposal($1)',[p1.id]))
const p2=(await as(A,`select * from propose_delivery($1,'2099-01-02','14h–16h')`,[o1.id]))[0]
await err('old accept','INVALID_STATE',()=>as(A,'select accept_proposal($1)',[p1.id]))
await err('receive early','INVALID_STATE',()=>as(A,'select confirm_received($1)',[o1.id]))
let z=(await as(Q,'select * from accept_proposal($1)',[p2.id]))[0];ok('confirmed',z.status==='confirmed'&&z.scheduled_window==='14h–16h')
await err('cancel paid','INVALID_STATE',()=>as(Q,'select cancel_order($1)',[o1.id]))
z=(await as(A,'select * from confirm_received($1)',[o1.id]))[0];ok('delivered',z.status==='delivered')
// on_delivery
const today=(await db.query(`select to_char(now() at time zone 'Africa/Luanda','YYYY-MM-DD') d`)).rows[0].d
await err('paid on delivery','INVALID_STATE',()=>as(H,'select mark_order_paid($1)',[o2.id]))
const q1=(await as(H,`select * from propose_delivery($1,$2,'8h–10h')`,[o2.id,today]))[0]
await as(A,'select accept_proposal($1)',[q1.id]);await as(A,`select set_pay_method($1,'cash')`,[o2.id])
await as(A,'select confirm_received($1)',[o2.id])
z=(await as(H,'select * from complete_on_delivery($1)',[o2.id]))[0];ok('complete',z.payment_status==='paid'&&z.status==='delivered')
// no show
const [o3]=await co(R(),[g2({items:[it(k,1,400)]})]);ok('k0',await st(k)===0)
const q3=(await as(H,`select * from propose_delivery($1,$2,'8h–10h')`,[o3.id,today]))[0];await as(A,'select accept_proposal($1)',[q3.id])
await err('buyer noshow','INVALID_STATE',()=>as(A,'select cancel_order($1,null,true)',[o3.id]))
z=(await as(H,'select * from cancel_order($1,null,true)',[o3.id]))[0];ok('noshow',z.cancel_reason==='no_show'&&await st(k)===1)
await as(A,'select mark_messages_read($1)',[o1.id]);ok('read',(await db.query('select count(*)::int n from order_messages where order_id=$1 and read_at is null and sender_id is distinct from $2',[o1.id,A])).rows[0].n===0)
await err('notifs','permission denied',()=>as(A,'select * from notifications'))
await as(A,`insert into order_issues(order_id,description) values($1,'faltou tomate')`,[o1.id])
await err('bad phone','violates check',()=>as(A,`update profiles set phone='123' where id=$1`,[A]))
ok('foreign product upd',(await as(H,`update products set price=1 where id=$1 returning id`,[t.id])).length===0)
await as(Q,`update products set is_active=false where id=$1`,[t.id]);ok('hidden',(await as(null,'select * from products')).length===3)
console.log({pass,fail,notifs:(await db.query('select count(*)::int n from notifications')).rows[0].n})
process.exit(fail?1:0)
