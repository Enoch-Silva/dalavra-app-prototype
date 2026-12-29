-- Buckets
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images', 'product-images', true,  1048576, array['image/webp','image/jpeg']),
  ('order-images',   'order-images',   false, 1048576, array['image/webp','image/jpeg'])
on conflict (id) do nothing;

-- product-images/{producer_id}/{product_id}/{uuid}.webp
create policy product_images_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy product_images_select_own on storage.objects for select to authenticated using (
  bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy product_images_delete on storage.objects for delete to authenticated using (
  bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- order-images/{order_id}/{uuid}.webp — ninguém apaga nem substitui: só o servidor, na limpeza
create policy order_images_select on storage.objects for select to authenticated using (
  bucket_id = 'order-images' and public.is_order_party(((storage.foldername(name))[1])::uuid));
create policy order_images_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'order-images' and public.is_order_party(((storage.foldername(name))[1])::uuid));

-- Realtime: a RLS de leitura aplica-se aos eventos
alter publication supabase_realtime add table public.order_messages, public.orders, public.delivery_proposals;

-- Tarefas: chamam rotas da app, com segredo guardado no Vault.
-- Antes de ativar, criar no Vault: app_url e cron_secret.
-- O SQL não apaga ficheiros do Storage: a rota /api/cron/cleanup apaga-os pela API.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create function public._call_app(p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  select decrypted_secret into v_url    from vault.decrypted_secrets where name = 'app_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then return; end if;
  perform net.http_post(url := v_url || p_path, body := '{}'::jsonb,
    headers := jsonb_build_object('content-type','application/json','authorization','Bearer ' || v_secret));
end $$;
revoke execute on function public._call_app(text) from public, anon, authenticated;

create function public.after_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public._call_app('/api/push/dispatch');
  return null;
end $$;
revoke execute on function public.after_notification() from public, anon, authenticated;
-- por instrução, não por linha: uma cesta com vários produtores não dispara chamadas a mais
create trigger notifications_as after insert on public.notifications
  for each statement execute function public.after_notification();

select cron.schedule('push-retry',   '*/5 * * * *', $$select public._call_app('/api/push/dispatch')$$);
select cron.schedule('daily-cleanup','17 3 * * *',  $$select public._call_app('/api/cron/cleanup')$$);
