alter table provinces enable row level security;
alter table municipalities enable row level security;
alter table categories enable row level security;
alter table profiles enable row level security;
alter table addresses enable row level security;
alter table producers enable row level security;
alter table producer_delivery_zones enable row level security;
alter table producer_payment enable row level security;
alter table products enable row level security;
alter table product_images enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table delivery_proposals enable row level security;
alter table order_messages enable row level security;
alter table order_issues enable row level security;
alter table push_subscriptions enable row level security;
alter table notifications enable row level security;

-- Parte de zero: o Supabase dá privilégios amplos por omissão
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant select on provinces, municipalities, categories, producers, producer_delivery_zones,
                products, product_images to anon, authenticated;
grant select on profiles, addresses, producer_payment, orders, order_items, delivery_proposals,
                order_messages, order_issues, push_subscriptions, producer_dashboard to authenticated;
grant update (full_name, phone, terms_accepted_at) on profiles to authenticated;
grant insert, update, delete on addresses, producer_delivery_zones, products, product_images to authenticated;
grant insert, update on producers, producer_payment to authenticated;
grant insert (id, order_id, sender_id, kind, body, image_path, is_payment_proof) on order_messages to authenticated;
grant insert (order_id, description) on order_issues to authenticated;
grant insert, delete on push_subscriptions to authenticated;
grant execute on function is_order_party(uuid), create_orders(uuid, jsonb), mark_order_paid(uuid),
  propose_delivery(uuid, date, text, text), accept_proposal(uuid), set_pay_method(uuid, pay_method),
  confirm_received(uuid), complete_on_delivery(uuid), cancel_order(uuid, text, boolean),
  mark_messages_read(uuid), get_order_contact(uuid) to authenticated;

create policy read_all on provinces      for select using (true);
create policy read_all on municipalities for select using (true);
create policy read_all on categories     for select using (true);
create policy own_select on profiles for select to authenticated using (id = (select auth.uid()));
create policy own_update on profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own on addresses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy read_active on producers for select using (is_active or id = (select auth.uid()));
create policy own_insert on producers for insert to authenticated with check (id = (select auth.uid()));
create policy own_update on producers for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy read_all on producer_delivery_zones for select using (true);
create policy own_write on producer_delivery_zones for all to authenticated
  using (producer_id = (select auth.uid())) with check (producer_id = (select auth.uid()));

-- O número MCX só aparece a quem já tem um pedido com o produtor
create policy own_or_customer on producer_payment for select to authenticated using (
  producer_id = (select auth.uid())
  or exists (select 1 from orders o where o.producer_id = producer_payment.producer_id
             and o.buyer_id = (select auth.uid()) and o.status <> 'cancelled'));
create policy own_insert on producer_payment for insert to authenticated with check (producer_id = (select auth.uid()));
create policy own_update on producer_payment for update to authenticated
  using (producer_id = (select auth.uid())) with check (producer_id = (select auth.uid()));

create policy read_catalog on products for select using (
  producer_id = (select auth.uid())
  or (is_active and exists (select 1 from producers p where p.id = producer_id and p.is_active)));
create policy own_write on products for all to authenticated
  using (producer_id = (select auth.uid())) with check (producer_id = (select auth.uid()));
create policy read_catalog on product_images for select using (
  exists (select 1 from products p where p.id = product_id));
create policy own_write on product_images for all to authenticated
  using (exists (select 1 from products p where p.id = product_id and p.producer_id = (select auth.uid())))
  with check (exists (select 1 from products p where p.id = product_id and p.producer_id = (select auth.uid())));

-- Pedidos: leitura pelas duas partes; escrita só pelas funções acima
create policy parties on orders for select to authenticated
  using ((select auth.uid()) in (buyer_id, producer_id));
create policy parties on order_items for select to authenticated using (is_order_party(order_id));
create policy parties on delivery_proposals for select to authenticated using (is_order_party(order_id));
create policy parties_read on order_messages for select to authenticated using (is_order_party(order_id));
create policy parties_write on order_messages for insert to authenticated with check (
  sender_id = (select auth.uid())
  and is_order_party(order_id)
  and ((kind = 'text' and length(trim(body)) > 0 and image_path is null)
       or (kind = 'image' and image_path like order_id::text || '/%'))
  and (not is_payment_proof or (kind = 'image' and exists (
        select 1 from orders o where o.id = order_id and o.buyer_id = (select auth.uid())
        and o.payment_status = 'unpaid' and o.status <> 'cancelled'))));
create policy parties_read on order_issues for select to authenticated using (is_order_party(order_id));
create policy parties_write on order_issues for insert to authenticated
  with check (reported_by = (select auth.uid()) and is_order_party(order_id));
create policy own on push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- notifications: sem políticas nem grants. Só o servidor (service role) lê.
