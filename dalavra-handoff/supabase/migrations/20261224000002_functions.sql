create function handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone, terms_accepted_at)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          nullif(new.raw_user_meta_data->>'phone', ''),
          case when (new.raw_user_meta_data->>'terms')::boolean then now() end);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

create function products_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.search_text := lower(extensions.unaccent(new.name));
  new.updated_at := now();
  return new;
end $$;
create trigger products_bw before insert or update on products
  for each row execute function products_before_write();

create function is_order_party(p_order uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.orders
                 where id = p_order and (select auth.uid()) in (buyer_id, producer_id));
$$;

-- Internas (não expostas): aviso + mensagem de sistema
create function _notify(p_user uuid, o public.orders, p_title text, p_body text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, order_id, title, body, url)
  values (p_user, o.id, p_title, p_body,
          case when p_user = o.buyer_id then '/pedidos/' else '/painel/pedidos/' end || o.ref);
$$;
create function _system_message(p_order uuid, p_body text) returns void
language sql security definer set search_path = '' as $$
  insert into public.order_messages (id, order_id, kind, body)
  values (gen_random_uuid(), p_order, 'system', p_body);
$$;
create function _restore_stock(p_order uuid) returns void
language sql security definer set search_path = '' as $$
  update public.products p set stock = p.stock + i.quantity
  from public.order_items i where i.order_id = p_order and i.product_id = p.id;
$$;
-- Bloqueia o pedido e confirma quem chama. p_role: 'buyer' | 'producer' | 'any'
create function _lock_order(p_order uuid, p_role text) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if o.id is null or auth.uid() is null
     or not (   (p_role in ('buyer','any')    and o.buyer_id    = auth.uid())
             or (p_role in ('producer','any') and o.producer_id = auth.uid())) then
    raise exception 'ORDER_NOT_FOUND';
  end if;
  return o;
end $$;

-- p_orders: [{producer_id, fulfillment, payment_timing, address_id|null,
--             items:[{product_id, quantity, expected_price}]}]
-- Tudo ou nada: se um produto falhar, nenhum pedido é criado e a cesta mantém-se.
create function create_orders(p_checkout uuid, p_orders jsonb) returns setof public.orders
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid(); me public.profiles; pr public.producers; a public.addresses;
  g jsonb; o public.orders; it record; p public.products;
  v_place text; v_ref text; v_fee int; v_sum int; v_deliv boolean;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_checkout::text, 0));
  -- repetição do mesmo envio (rede fraca, duplo toque): devolve o que já existe
  if exists (select 1 from public.orders where checkout_id = p_checkout and buyer_id = uid) then
    return query select * from public.orders where checkout_id = p_checkout and buyer_id = uid;
    return;
  end if;
  select * into me from public.profiles where id = uid;
  if coalesce(me.full_name,'') = '' or me.phone is null then raise exception 'PROFILE_INCOMPLETE'; end if;
  if jsonb_typeof(p_orders) is distinct from 'array' or jsonb_array_length(p_orders) = 0 then
    raise exception 'EMPTY_CART';
  end if;

  -- bloqueia os produtos sempre pela mesma ordem, para duas cestas não se bloquearem uma à outra
  perform 1 from public.products where id in (
    select (i->>'product_id')::uuid from jsonb_array_elements(p_orders) x, jsonb_array_elements(x->'items') i
  ) order by id for update;

  for g in select * from jsonb_array_elements(p_orders) loop
    select * into pr from public.producers where id = (g->>'producer_id')::uuid and is_active;
    if pr.id is null then raise exception 'PRODUCER_UNAVAILABLE'; end if;
    if pr.id = uid then raise exception 'OWN_PRODUCT'; end if;

    v_deliv := (g->>'fulfillment') = 'delivery';
    if v_deliv then
      if not pr.delivery_enabled then raise exception 'DELIVERY_UNAVAILABLE'; end if;
      select * into a from public.addresses where id = (g->>'address_id')::uuid and user_id = uid;
      if a.id is null then raise exception 'ADDRESS_REQUIRED'; end if;
      if not exists (select 1 from public.producer_delivery_zones z
                     where z.producer_id = pr.id and z.municipality_id = a.municipality_id) then
        raise exception 'ADDRESS_OUT_OF_ZONE';
      end if;
      select a.street || ' — ' || m.name into v_place from public.municipalities m where m.id = a.municipality_id;
      v_ref := a.reference; v_fee := pr.delivery_fee;
    else
      if not pr.pickup_enabled then raise exception 'PICKUP_UNAVAILABLE'; end if;
      select concat_ws(', ', pr.pickup_address, m.name) into v_place from public.municipalities m where m.id = pr.municipality_id;
      v_ref := pr.pickup_hours; v_fee := 0; a := null;
    end if;

    v_sum := 0;
    if coalesce(jsonb_array_length(g->'items'), 0) = 0 then raise exception 'EMPTY_CART'; end if;
    for it in select (i->>'product_id')::uuid pid, (i->>'quantity')::int qty, (i->>'expected_price')::int price
              from jsonb_array_elements(g->'items') i loop
      select * into p from public.products where id = it.pid and producer_id = pr.id and is_active;
      if p.id is null then raise exception 'PRODUCT_UNAVAILABLE' using detail = it.pid::text; end if;
      if it.qty is null or it.qty < 1 then raise exception 'INVALID_QUANTITY'; end if;
      if p.stock < it.qty then raise exception 'OUT_OF_STOCK' using detail = it.pid::text; end if;
      if p.price is distinct from it.price then raise exception 'PRICE_CHANGED' using detail = it.pid::text; end if;
      if v_deliv and not p.delivery_available then
        raise exception 'PRODUCT_NOT_DELIVERABLE' using detail = it.pid::text;
      end if;
      v_sum := v_sum + p.price * it.qty;
    end loop;

    insert into public.orders (checkout_id, buyer_id, producer_id, payment_timing, fulfillment,
                               buyer_name, producer_name, place_text, place_reference, address_id,
                               items_total, delivery_fee)
    values (p_checkout, uid, pr.id, (g->>'payment_timing')::public.payment_timing,
            (g->>'fulfillment')::public.fulfillment, me.full_name, pr.name, v_place, v_ref, a.id, v_sum, v_fee)
    returning * into o;

    for it in select (i->>'product_id')::uuid pid, (i->>'quantity')::int qty
              from jsonb_array_elements(g->'items') i loop
      insert into public.order_items (order_id, product_id, name, unit, unit_price, quantity, image_path)
      select o.id, x.id, x.name, x.unit, x.price, it.qty,
             (select path from public.product_images where product_id = x.id order by position limit 1)
      from public.products x where x.id = it.pid;
      update public.products set stock = stock - it.qty where id = it.pid;  -- CHECK (stock >= 0) trava duplicados
    end loop;

    perform public._system_message(o.id, 'Pedido enviado');
    perform public._notify(o.producer_id, o, 'Novo pedido ' || o.ref, me.full_name || ' enviou um pedido.');
    return next o;
  end loop;
end $$;

-- «Marcar como pago» (pagamento antecipado)
create function mark_order_paid(p_order uuid) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare o public.orders := public._lock_order(p_order, 'producer');
begin
  if o.payment_status = 'paid' then return o; end if;
  if o.payment_timing <> 'prepaid' or o.status <> 'pending' then raise exception 'INVALID_STATE'; end if;
  update public.orders set payment_status = 'paid', paid_at = now() where id = o.id returning * into o;
  perform public._system_message(o.id, 'Pagamento confirmado pelo produtor');
  perform public._notify(o.buyer_id, o, 'Pagamento confirmado',
    'O produtor confirmou o pagamento do pedido ' || o.ref || '.');
  return o;
end $$;

-- «Enviar proposta» (produtor) e «Sugerir outra» (comprador, só em resposta a uma proposta)
create function propose_delivery(p_order uuid, p_date date, p_window text, p_note text default null)
returns public.delivery_proposals
language plpgsql security definer set search_path = '' as $$
declare o public.orders := public._lock_order(p_order, 'any'); d public.delivery_proposals;
begin
  if o.status not in ('pending','confirmed')
     or (o.payment_timing = 'prepaid' and o.payment_status <> 'paid') then raise exception 'INVALID_STATE'; end if;
  if p_date < (now() at time zone 'Africa/Luanda')::date then raise exception 'DATE_IN_PAST'; end if;
  if auth.uid() = o.buyer_id and not exists (select 1 from public.delivery_proposals where order_id = o.id) then
    raise exception 'PRODUCER_PROPOSES_FIRST';
  end if;
  update public.delivery_proposals set status = 'superseded' where order_id = o.id and status = 'open';
  insert into public.delivery_proposals (order_id, proposed_by, date, time_window, note)
  values (o.id, auth.uid(), p_date, p_window, nullif(trim(p_note), '')) returning * into d;
  insert into public.order_messages (id, order_id, sender_id, kind, proposal_id)
  values (gen_random_uuid(), o.id, auth.uid(), 'proposal', d.id);
  perform public._notify(case when auth.uid() = o.buyer_id then o.producer_id else o.buyer_id end, o,
    case when o.fulfillment = 'delivery' then 'Proposta de entrega' else 'Proposta de levantamento' end,
    to_char(p_date, 'DD/MM') || ', ' || p_window || ' · pedido ' || o.ref);
  return d;
end $$;

-- «Aceitar»: só a outra parte pode aceitar
create function accept_proposal(p_proposal uuid) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare d public.delivery_proposals; o public.orders;
begin
  select * into d from public.delivery_proposals where id = p_proposal;
  if d.id is null then raise exception 'ORDER_NOT_FOUND'; end if;
  o := public._lock_order(d.order_id, 'any');
  select * into d from public.delivery_proposals where id = p_proposal;  -- relê depois do bloqueio
  if d.status <> 'open' or d.proposed_by = auth.uid() or o.status not in ('pending','confirmed') then
    raise exception 'INVALID_STATE';
  end if;
  update public.delivery_proposals set status = 'accepted', accepted_at = now() where id = d.id;
  update public.orders set status = 'confirmed', confirmed_at = coalesce(confirmed_at, now()),
         scheduled_date = d.date, scheduled_window = d.time_window
   where id = o.id returning * into o;
  perform public._system_message(o.id,
    case when o.fulfillment = 'delivery' then 'Entrega combinada para ' else 'Levantamento combinado para ' end
    || to_char(d.date, 'DD/MM') || ', ' || d.time_window);
  perform public._notify(d.proposed_by, o, 'Proposta aceite', 'Pedido ' || o.ref || ' combinado.');
  return o;
end $$;

-- «Vou pagar com»
create function set_pay_method(p_order uuid, p_method public.pay_method) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare o public.orders := public._lock_order(p_order, 'buyer');
begin
  if o.payment_timing <> 'on_delivery' or o.payment_status = 'paid' or o.status not in ('pending','confirmed') then
    raise exception 'INVALID_STATE';
  end if;
  update public.orders set pay_on_delivery_method = p_method where id = o.id returning * into o;
  return o;
end $$;

-- «Recebi os produtos» (comprador). Não mexe no pagamento.
create function confirm_received(p_order uuid) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare o public.orders := public._lock_order(p_order, 'buyer');
begin
  if o.status = 'delivered' then return o; end if;
  if o.status <> 'confirmed' then raise exception 'INVALID_STATE'; end if;
  update public.orders set status = 'delivered', delivered_at = now() where id = o.id returning * into o;
  perform public._system_message(o.id, 'O cliente confirmou que recebeu os produtos');
  perform public._notify(o.producer_id, o, 'Produtos recebidos', o.buyer_name || ' confirmou o pedido ' || o.ref || '.');
  return o;
end $$;

-- «Recebi o pagamento e entreguei» (produtor). Aceita também o pedido que o cliente já marcou como recebido.
create function complete_on_delivery(p_order uuid) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare o public.orders := public._lock_order(p_order, 'producer');
begin
  if o.payment_timing = 'on_delivery' and o.payment_status = 'paid' then return o; end if;
  if o.payment_timing <> 'on_delivery' or o.status not in ('confirmed','delivered') then
    raise exception 'INVALID_STATE';
  end if;
  update public.orders set status = 'delivered', delivered_at = coalesce(delivered_at, now()),
         payment_status = 'paid', paid_at = now() where id = o.id returning * into o;
  perform public._system_message(o.id, 'Pagamento recebido e produtos entregues');
  perform public._notify(o.buyer_id, o, 'Pedido entregue', 'O pedido ' || o.ref || ' foi fechado.');
  return o;
end $$;

-- «Cancelar pedido» e «O cliente não apareceu»
create function cancel_order(p_order uuid, p_reason text default null, p_no_show boolean default false)
returns public.orders
language plpgsql security definer set search_path = '' as $$
declare o public.orders := public._lock_order(p_order, 'any'); is_buyer boolean;
begin
  is_buyer := auth.uid() = o.buyer_id;
  if o.status not in ('pending','confirmed') or o.payment_status = 'paid' then raise exception 'INVALID_STATE'; end if;
  if is_buyer and o.proof_sent_at is not null then raise exception 'PROOF_ALREADY_SENT'; end if;
  if p_no_show and (is_buyer or o.payment_timing <> 'on_delivery' or o.status <> 'confirmed'
      or o.scheduled_date > (now() at time zone 'Africa/Luanda')::date) then raise exception 'INVALID_STATE'; end if;
  update public.orders set status = 'cancelled', cancelled_at = now(),
         cancel_reason = case when p_no_show then 'no_show' else nullif(trim(p_reason), '') end
   where id = o.id returning * into o;
  update public.delivery_proposals set status = 'superseded' where order_id = o.id and status = 'open';
  perform public._restore_stock(o.id);
  perform public._system_message(o.id, case when p_no_show then 'Cancelado: o cliente não apareceu'
    when is_buyer then 'Pedido cancelado pelo cliente' else 'Pedido cancelado pelo produtor' end);
  perform public._notify(case when is_buyer then o.producer_id else o.buyer_id end, o,
    'Pedido cancelado', 'O pedido ' || o.ref || ' foi cancelado.');
  return o;
end $$;

create function mark_messages_read(p_order uuid) returns void
language sql security definer set search_path = '' as $$
  update public.order_messages set read_at = now()
   where order_id = p_order and read_at is null and public.is_order_party(p_order)
     and sender_id is distinct from (select auth.uid());
$$;

-- WhatsApp da outra parte: só a partir de Pago ou Combinado
create function get_order_contact(p_order uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when auth.uid() = o.buyer_id then pr.whatsapp_phone else b.phone end
  from public.orders o
  join public.producers pr on pr.id = o.producer_id
  join public.profiles b on b.id = o.buyer_id
  where o.id = p_order and auth.uid() in (o.buyer_id, o.producer_id)
    and o.status <> 'cancelled' and (o.payment_status = 'paid' or o.status in ('confirmed','delivered'));
$$;

-- Depois de cada mensagem escrita por uma pessoa: marca o comprovativo e avisa a outra parte
create function after_order_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if new.kind not in ('text','image') then return new; end if;
  select * into o from public.orders where id = new.order_id;
  if new.is_payment_proof then
    update public.orders set proof_sent_at = coalesce(proof_sent_at, new.created_at) where id = o.id;
  end if;
  perform public._notify(case when new.sender_id = o.buyer_id then o.producer_id else o.buyer_id end, o,
    case when new.is_payment_proof then 'Comprovativo recebido' else 'Nova mensagem' end,
    case when new.is_payment_proof then 'Confirme no seu Multicaixa Express · ' || o.ref
         else left(coalesce(new.body, 'Imagem'), 80) end);
  return new;
end $$;
create trigger order_messages_ai after insert on order_messages
  for each row execute function after_order_message();

-- Hora do servidor e campos que o cliente não decide
create function before_order_message() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.created_at := now(); new.read_at := null;
  return new;
end $$;
create trigger order_messages_bi before insert on order_messages
  for each row execute function before_order_message();

create view producer_dashboard with (security_invoker = true) as
select producer_id,
  count(*) filter (where status = 'pending' and payment_timing = 'prepaid'
                     and payment_status = 'unpaid' and proof_sent_at is not null)          as to_confirm,
  coalesce(sum(total) filter (where status <> 'cancelled' and payment_status = 'unpaid'),0) as receivable,
  coalesce(sum(total) filter (where status <> 'cancelled' and payment_status = 'paid'
                     and paid_at > now() - interval '7 days'),0)                            as paid_7d
from orders where producer_id = (select auth.uid()) group by producer_id;
