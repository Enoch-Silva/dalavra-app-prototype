create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create type order_status        as enum ('pending','confirmed','delivered','cancelled');
create type payment_timing      as enum ('prepaid','on_delivery');
create type payment_status      as enum ('unpaid','paid');
create type fulfillment         as enum ('pickup','delivery');
create type pay_method          as enum ('cash','mcx');
create type product_unit        as enum ('kg','un','molho','dz','caixa','saco');
create type proposal_status     as enum ('open','accepted','superseded');
create type message_kind        as enum ('text','image','system','proposal');

-- Referência geográfica e categorias (preenchidas no seed)
create table provinces (id int primary key, name text not null unique);
create table municipalities (
  id int primary key,
  province_id int not null references provinces,
  name text not null,
  unique (province_id, name)
);
create table categories (
  id int primary key, slug text not null unique, name text not null,
  image_path text, sort int not null default 0
);

-- Privado: só o próprio lê
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  phone text check (phone is null or phone ~ '^\+2449\d{8}$'),
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  label text not null check (length(label) between 1 and 40),
  street text not null check (length(street) between 3 and 200),
  municipality_id int not null references municipalities,
  reference text check (length(reference) <= 200),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index addresses_one_default on addresses (user_id) where is_default;

-- Público: tudo nesta tabela pode ser lido por qualquer visitante
create table producers (
  id uuid primary key references profiles on delete cascade,
  name text not null check (length(name) between 2 and 80),
  description text check (length(description) <= 600),
  municipality_id int not null references municipalities,
  neighborhood text,
  whatsapp_phone text not null check (whatsapp_phone ~ '^\+2449\d{8}$'),
  pickup_enabled boolean not null default true,
  pickup_address text,
  pickup_hours text,
  delivery_enabled boolean not null default false,
  delivery_fee int not null default 0 check (delivery_fee >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (pickup_enabled or delivery_enabled),
  check (not pickup_enabled or length(pickup_address) > 0)
);
create table producer_delivery_zones (
  producer_id uuid not null references producers on delete cascade,
  municipality_id int not null references municipalities,
  primary key (producer_id, municipality_id)
);
-- Separado de producers porque a RLS filtra linhas e não colunas
create table producer_payment (
  producer_id uuid primary key references producers on delete cascade,
  mcx_phone text not null check (mcx_phone ~ '^\+2449\d{8}$')
);

create table products (
  id uuid primary key default gen_random_uuid(),
  producer_id uuid not null default auth.uid() references producers on delete cascade,
  category_id int not null references categories,
  name text not null check (length(name) between 2 and 80),
  description text check (length(description) <= 1000),
  price int not null check (price > 0),              -- kwanzas inteiros
  unit product_unit not null,
  stock int not null default 0 check (stock >= 0),
  delivery_available boolean not null default false,
  is_active boolean not null default true,
  search_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_catalog on products (created_at desc, id) where is_active;
create index products_producer on products (producer_id);
create index products_search on products using gin (search_text extensions.gin_trgm_ops);

create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  path text not null,                                -- bucket product-images
  position int not null check (position between 0 and 3),
  unique (product_id, position)
);

create sequence order_ref_seq start 1001;
create table orders (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default 'TD-' || nextval('order_ref_seq'),
  checkout_id uuid not null,                         -- agrupa os pedidos da mesma cesta
  buyer_id uuid not null references profiles,
  producer_id uuid not null references producers,
  status order_status not null default 'pending',
  payment_timing payment_timing not null,
  payment_status payment_status not null default 'unpaid',
  fulfillment fulfillment not null,
  pay_on_delivery_method pay_method,
  -- fotografia do momento do pedido: não muda se o perfil ou a morada mudarem
  buyer_name text not null,
  producer_name text not null,
  place_text text not null,
  place_reference text,
  address_id uuid references addresses on delete set null,
  items_total int not null check (items_total > 0),
  delivery_fee int not null default 0 check (delivery_fee >= 0),
  total int generated always as (items_total + delivery_fee) stored,
  scheduled_date date,
  scheduled_window text,
  proof_sent_at timestamptz,
  paid_at timestamptz,
  confirmed_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now(),
  unique (checkout_id, producer_id),
  check (buyer_id <> producer_id)
);
create index orders_buyer on orders (buyer_id, created_at desc);
create index orders_producer on orders (producer_id, created_at desc);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  product_id uuid references products on delete set null,
  name text not null, unit product_unit not null, image_path text,
  unit_price int not null, quantity int not null check (quantity > 0),
  line_total int generated always as (unit_price * quantity) stored
);
create index order_items_order on order_items (order_id);

create table delivery_proposals (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  proposed_by uuid not null references profiles,
  date date not null,
  time_window text not null check (time_window in ('8h–10h','10h–12h','14h–16h','16h–18h')),
  note text check (length(note) <= 200),
  status proposal_status not null default 'open',
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create unique index one_open_proposal on delivery_proposals (order_id) where status = 'open';

create table order_messages (
  id uuid primary key,                               -- gerado no cliente: torna o reenvio da fila idempotente
  order_id uuid not null references orders on delete cascade,
  sender_id uuid references profiles,                -- null = mensagem de sistema
  kind message_kind not null default 'text',
  body text check (length(body) <= 2000),
  image_path text,                                   -- bucket privado order-images
  is_payment_proof boolean not null default false,
  proposal_id uuid references delivery_proposals on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index order_messages_thread on order_messages (order_id, created_at);
create index order_messages_unread on order_messages (order_id) where read_at is null;

create table order_issues (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  reported_by uuid not null default auth.uid() references profiles,
  description text not null check (length(description) between 5 and 1000),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create table push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  p256dh text not null, auth text not null,
  created_at timestamptz not null default now()
);
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  order_id uuid references orders on delete cascade,
  title text not null, body text not null, url text not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
