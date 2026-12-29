# Supabase: projeto de desenvolvimento (Fase 2)

## 1. Criar o projeto e aplicar o esquema

1. Cria um projeto em supabase.com (região mais próxima de Angola: `eu-west`/Frankfurt ou Londres).
2. Instala a CLI quando precisares: `npx supabase --version` (não precisa de instalação global).
3. Liga a pasta ao projeto e aplica as migrações e o seed:

   ```sh
   npx supabase login
   npx supabase link --project-ref <ref-do-projeto>
   npx supabase db push            # aplica supabase/migrations/*
   npx supabase db execute --file supabase/seed.sql   # ou cola o seed no SQL Editor
   ```

   Se a CLI não tiver `db execute`, abre o SQL Editor do painel e cola `supabase/seed.sql`.

4. Em *Project Settings → API* copia para `.env.local` (a partir de `.env.example`):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY`.
5. Gera os tipos a partir do projeto real (substituem os escritos à mão):

   ```sh
   SUPABASE_PROJECT_ID=<ref> npm run db:types
   ```

6. Dados de demonstração (só desenvolvimento): `npm run seed:demo`.

## 2. Autenticação

- *Authentication → URL Configuration*: `Site URL` = `NEXT_PUBLIC_SITE_URL`; acrescenta `http://localhost:3000/**` aos *Redirect URLs*.
- *Authentication → Emails*: modelos em português em `supabase/templates/` e SMTP próprio (ver `docs/email.md`). O envio de origem do Supabase é só para testes.
- *Authentication → Rate Limits*: rever os limites de tentativas antes do lançamento (Fase 11).

## 3. Confirmar no projeto real

O teste SQL (`npm run test:db`) corre num Postgres em memória com imitações do Supabase.
As políticas do Storage, o Realtime e as tarefas agendadas só se confirmam num projeto real:

```sh
# .env.test.local, com um projeto de TESTE (nunca o de produção)
SUPABASE_TEST_URL=https://<ref>.supabase.co
SUPABASE_TEST_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_TEST_SECRET_KEY=sb_secret_...

npm run test:integration
```

`supabase/tests/integration/privacy.test.ts` confirma que um terceiro não lê o pedido nem as mensagens,
não vê o número MCX, não lê nem envia para `order-images`, não escreve na pasta de outro produtor
em `product-images`, e não recebe eventos Realtime de pedidos alheios.

## 4. Avisos de segurança (Advisors)

Em *Advisors → Security Advisor*, corre a análise e trata cada aviso. Esperados e explicados:

- `notifications` tem RLS ligada e nenhuma política: é intencional, só o servidor (chave de serviço) lê.
- Funções `security definer` (`create_orders`, `mark_order_paid`, …): é intencional; todas têm
  `set search_path = ''` e verificam quem chama com `_lock_order`. O `execute` foi retirado a `public`
  e dado só a `authenticated`.
- `producer_dashboard` é uma vista `security_invoker`, filtrada por `auth.uid()`.

## 5. Tarefas agendadas e avisos

Ver `docs/pwa-e-avisos.md` (segredos `app_url` e `cron_secret` no Vault, `pg_cron` e `pg_net`).
