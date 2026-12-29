# PWA, avisos e sem rede (Fase 10) e limpeza das imagens (Fase 11)

O que está feito e onde:

| Peça | Ficheiro |
|---|---|
| Manifesto (nome, cores, ícones, atalhos) | `src/app/manifest.ts` |
| Service worker (cache, avisos) | `src/app/sw.ts`, regras em `src/features/pwa/cache-rules.ts` |
| Geração do service worker e precache | `src/app/serwist/[path]/route.ts`, `src/features/pwa/precache.ts` |
| Página sem rede | `src/app/~offline/` |
| Convites 23, 24 e 25 | `src/features/pwa/PwaPrompts.tsx` (decisão em `install.ts`) |
| Interruptor «Avisos» no Perfil | `src/features/pwa/PushToggle.tsx` |
| Limpeza ao terminar sessão | `src/features/pwa/cleanup.ts` (chamado por `signOut()`) |
| Gravar / apagar a subscrição | `src/app/api/push/subscribe/route.ts` |
| Enviar os avisos | `src/app/api/push/dispatch/route.ts` (lógica em `src/features/pwa/server/dispatch.ts`) |
| Apagar as imagens antigas do chat | `src/app/api/cron/cleanup/route.ts` (lógica em `src/features/pwa/server/image-cleanup.ts`) |

## 1. Chaves VAPID

Os avisos usam Web Push com chaves VAPID (sem custo por mensagem). Gera um par por ambiente
(desenvolvimento e produção):

```sh
npx web-push generate-vapid-keys
```

Copia para as variáveis de ambiente (`.env.local` e o alojamento):

```
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<Public Key>
VAPID_PRIVATE_KEY=<Private Key>          # só no servidor
VAPID_SUBJECT=mailto:avisos@dalavra.ao   # ou https://dalavra.ao
```

- A chave pública vai para o browser (é com ela que o telemóvel subscreve); a privada nunca.
- **Mudar as chaves invalida todas as subscrições**: os telemóveis deixam de receber até voltarem a
  ativar os avisos no Perfil (a app refaz a subscrição com a chave nova). As antigas falham com 403 e não
  se apagam sozinhas (só 404/410 apagam): depois de mudar, `delete from push_subscriptions;`.
  Não as mudes sem motivo.

## 2. Segredo das tarefas (`CRON_SECRET`) e Vault do Supabase

As rotas `/api/push/dispatch` e `/api/cron/cleanup` só respondem a
`Authorization: Bearer <CRON_SECRET>` (comparação em tempo constante). O Postgres guarda o mesmo
segredo e o endereço da app no Vault.

1. Gera um segredo (pelo menos 16 caracteres; `src/lib/env.server.ts` valida):

   ```sh
   openssl rand -base64 32
   ```

2. Põe-no em `CRON_SECRET` nas variáveis da app.
3. No SQL Editor do Supabase (uma vez por projeto):

   ```sql
   -- URL pública da app, sem barra no fim (a mesma de NEXT_PUBLIC_SITE_URL)
   select vault.create_secret('https://dalavra.ao', 'app_url', 'Endereço da app para o pg_net');
   -- Igual ao CRON_SECRET da app
   select vault.create_secret('<o segredo>', 'cron_secret', 'Autorização das rotas /api/push/dispatch e /api/cron/cleanup');
   ```

   Para mudar um valor mais tarde:

   ```sql
   select vault.update_secret((select id from vault.secrets where name = 'cron_secret'), '<novo segredo>');
   ```

   Para confirmar que existem (sem mostrar o valor): `select name, created_at from vault.secrets;`

Sem estes dois segredos, `public._call_app()` não faz nada (sai em silêncio) e os avisos ficam por
enviar em `notifications` até os segredos existirem.

## 3. Como o Postgres chama a app

Está em `supabase/migrations/20261224000004_storage_realtime_cron.sql`:

- **Gatilho `notifications_as`** (depois de cada `insert` em `notifications`, uma vez por instrução):
  chama `public._call_app('/api/push/dispatch')`. As funções do pedido (`create_orders`,
  `mark_order_paid`, mensagens do chat…) inserem os avisos; o envio é logo a seguir.
- **`push-retry`** (`*/5 * * * *`): chama o mesmo endereço de 5 em 5 minutos, para os avisos que
  ficaram por enviar (app em baixo, segredos ainda por criar).
- **`daily-cleanup`** (`17 3 * * *`, hora UTC do pg_cron = 04:17 em Luanda): chama `/api/cron/cleanup`.

`_call_app` lê `app_url` e `cron_secret` do Vault e faz `net.http_post` (pg_net, assíncrono) com o
cabeçalho `Authorization: Bearer …`.

### O que as rotas fazem

**`POST /api/push/dispatch`** — reclama os avisos por enviar
(`update notifications set sent_at = now() where sent_at is null returning …`, em lotes de 100: escolhe
os mais antigos e o `sent_at is null` no `update` garante que duas chamadas ao mesmo tempo não enviam o
mesmo aviso), envia com `web-push` para todas as subscrições de cada utilizador, com
`tag` = referência do pedido (`/pedidos/TD-1042` → `TD-1042`, para um aviso novo do mesmo pedido
substituir o anterior), TTL de 24 h e urgência alta. Apaga as subscrições que respondam 404 ou 410.
Avisos com mais de 24 h são reclamados mas não enviados. Responde, por exemplo:

```json
{ "claimed": 3, "sent": 4, "failed": 1, "expired": 0, "withoutSubscription": 1, "removedSubscriptions": 1 }
```

Um aviso reclamado não volta a ser enviado, mesmo que o envio falhe (o serviço de avisos já tenta
entregar durante o TTL).

**`POST /api/cron/cleanup`** — procura mensagens com imagem de pedidos pagos (`paid_at`) ou
cancelados (`cancelled_at`) há mais de 30 dias, apaga os ficheiros do bucket `order-images` pela API do
Storage (lotes de 100; apagar linhas de `storage.objects` por SQL não apaga os ficheiros) e põe
`image_path` a `null`. O chat mostra «Imagem apagada» numa mensagem `kind = 'image'` sem `image_path`.
Responde `{ "cutoff": "…", "messages": 12, "files": 12, "failedBatches": 0 }`.

Nos registos só vão códigos de erro e contagens: nunca telefones, endpoints nem o texto das mensagens.

### Testar à mão

```sh
curl -X POST "$APP_URL/api/push/dispatch" -H "Authorization: Bearer $CRON_SECRET"
curl -X POST "$APP_URL/api/cron/cleanup"  -H "Authorization: Bearer $CRON_SECRET"
```

No Supabase:

```sql
select jobname, status, start_time from cron.job_run_details d join cron.job j using (jobid)
  order by start_time desc limit 20;                                  -- execuções do pg_cron
select id, status_code, created from net._http_response order by created desc limit 20;  -- respostas do pg_net
select count(*) filter (where sent_at is null) as por_enviar, count(*) from notifications;
```

Em desenvolvimento, o pg_net de um projeto Supabase na nuvem não chega a `localhost`: usa o `curl`
acima, ou um endereço HTTPS público (pré-visualização do alojamento) em `app_url`.

## 4. Service worker e cache

O service worker só existe na build de produção (`npm run build && npm start`); em `next dev` está
desligado. No telemóvel precisa de HTTPS (o `localhost` do computador é a única exceção).

| O quê | Estratégia | Cache |
|---|---|---|
| Página sem rede `/~offline`, JS de arranque, JS do layout e da própria página, CSS, Poppins pré-carregada, ícones dos avisos | precache (~600 KB, uma vez por versão) | `serwist-precache-v2-…` |
| Páginas do catálogo `/`, `/produto/*`, `/produtor/*` | rede primeiro, 3 s de limite; só **sem sessão** | `dalavra-paginas-v1` (30 páginas, 7 dias) |
| Fotos: bucket público `product-images`, `/categorias/*`, `/campo-hero.jpg` | cache primeiro | `dalavra-fotos-v1` (80, 30 dias desde o último uso) |
| `/_next/static/*` (JS e CSS com hash) | cache primeiro | `dalavra-estaticos-v1` (200, 30 dias) |
| Poppins (`/_next/static/media/*.woff2`) | cache primeiro | `dalavra-fontes-v1` |
| Outras páginas (com sessão ou ações) | só rede; sem rede, `/~offline` | — |

**Nunca vão para a cache:** respostas com sessão, `/painel`, `/api`, `/pedidos`, `/perfil`, `/vender`,
`/cesta`, `/auth`, `/entrar`, chamadas ao Supabase (`/rest/v1`, `/auth/v1`, `/realtime`) e URLs
assinadas (`/storage/v1/object/sign/…`). O plugin `cacheWillUpdate` usa `canCache()`
(`src/features/pwa/cache-rules.ts`, com testes).

Como se sabe que uma página tem sessão: o Next marca **todas** as páginas dinâmicas com
`Cache-Control: private, no-store`, com ou sem sessão, por isso esse cabeçalho não distingue o catálogo
público de uma página da conta. O `src/lib/supabase/proxy.ts` acrescenta `x-dalavra-sessao: 1|0` a cada
resposta e o service worker só guarda páginas marcadas `0`. Onde o browser tem CookieStore no service
worker (Chrome, Safari 18.4+), também recusa se houver cookie `sb-…-auth-token`. Nos restantes ficheiros
(fotos, JS) o `private`/`no-store` é respeitado à letra.

Consequência: com sessão iniciada, as páginas não ficam guardadas e, sem rede, abre `/~offline`, que
mostra a faixa «Sem internet» e os «Vistos recentemente» guardados no telemóvel (dados públicos do
catálogo, `src/features/catalogo/offline-store.ts`). Sem sessão, o início e os produtos abertos como
página completa ficam guardados.

As fotos de outra origem são pedidas em modo `cors` (o Storage do Supabase responde com
`Access-Control-Allow-Origin: *`), para não guardar respostas opacas, que o browser conta como vários MB
na quota. Se um dia o CORS falhar, as fotos aparecem na mesma, só não ficam guardadas.

O `SerwistProvider` (em `src/app/layout.tsx`) tem `reloadOnOnline={false}`: com rede fraca o «online»
vai e vem e recarregar a página perdia o que se estava a escrever.

Ao **terminar sessão**, `signOut()` chama `unsubscribePush()` (cancela no browser e `DELETE` no
servidor) e `clearPrivateCaches()` (apaga todas as caches menos fotos, JS/CSS, fontes e precache).
Nenhuma das duas faz falhar a saída.

## 5. Quando aparecem os convites

- **Instalar (23 Android, 24 iPhone):** a partir da 2.ª visita ou depois do primeiro pedido enviado.
  Conta-se uma visita por dia (data de Luanda), não por sessão: no telemóvel um separador fica aberto
  dias seguidos e cada abertura da app instalada é uma sessão nova, por isso «voltou noutro dia» é o
  sinal que interessa. Não aparece se a app já estiver instalada (`display-mode: standalone` ou
  `navigator.standalone`) nem depois de «Agora não» / «Percebi» (fica lembrado). No Android só com o
  `beforeinstallprompt` do Chrome; no iPhone só no Safari (os passos falam da barra do Safari). Não
  aparece no computador nem no iPad (a barra do Safari do iPad está em cima).
- **Avisos (25):** só depois de um pedido enviado, com sessão, e a permissão do browser só se pede ao
  tocar em «Ativar avisos». No iPhone só com a app no ecrã principal; no Safari aparece antes o 24, que
  explica isso. A app instalada no iPhone tem armazenamento próprio: se o pedido foi enviado no Safari,
  pergunta-se ao servidor se a conta já tem pedidos.
- No máximo um convite por sessão do browser; o de avisos logo depois de enviar passa à frente.
- Chaves no `localStorage`: `dalavra:visitas`, `dalavra:pedido-enviado`, `dalavra:instalar-dispensado`,
  `dalavra:avisos-dispensado`; no `sessionStorage`: `dalavra:convite-mostrado`. Apagá-las repõe os
  convites para testar.

## 6. Teste manual em telemóveis reais

Precisa da build de produção num endereço HTTPS (pré-visualização do alojamento), das chaves VAPID, do
`CRON_SECRET` e dos segredos do Vault. Duas contas: um comprador e um produtor (com um produto).

### Android (Chrome)

1. **Instalar:** abre o site, envia um pedido (ou volta noutro dia). Aparece «Instalar o daLavra» (23).
   «Instalar» abre o diálogo do Chrome; o ícone fica no ecrã principal. Abre pelo ícone: sem barra do
   browser, barra de estado verde (#006E01), fundo #F5F8F3 no arranque. Fecha e volta: o convite não
   reaparece.
2. **Ativar avisos:** depois de enviar um pedido aparece «Quer ser avisado?» (25). «Ativar avisos» →
   permissão do Chrome → «Avisos ativados.». Confirma uma linha em `push_subscriptions` com o
   `user_id` do comprador.
3. **Aviso com a app fechada:** tira a app dos recentes. Com a conta do produtor, escreve no chat do
   pedido e marca-o como pago. Chegam «Nova mensagem» e «Pagamento confirmado» com o ícone e o badge;
   o segundo substitui o primeiro (mesma referência) e volta a tocar. Tocar abre `/pedidos/TD-…`.
4. **Perfil → Avisos:** desligar apaga a linha em `push_subscriptions`; voltar a ligar cria-a. Bloqueia
   as notificações nas definições do Chrome e volta ao Perfil: aparece a explicação de como reativar.
5. **Modo de avião:** com a app aberta num pedido, liga o modo de avião e escreve duas mensagens (ficam
   «Na fila»). Abre o início: catálogo guardado (sem sessão) ou a página «Sem internet» com os
   «Vistos recentemente» (com sessão); fotos já vistas aparecem, as outras mostram «Foto não guardada».
   Desliga o modo de avião: as duas mensagens seguem uma única vez (confirma em `order_messages`).
6. **Terminar sessão:** a linha em `push_subscriptions` desaparece; em `chrome://inspect` → Application
   → Cache Storage fica só `dalavra-fotos-v1`, `dalavra-estaticos-v1`, `dalavra-fontes-v1` e o precache.

Para ver o service worker e o `localStorage`: `chrome://inspect` no computador, com o telemóvel ligado
por USB e a depuração USB ativa.

### iPhone (iOS 16.4 ou mais recente, Safari)

1. **Instalar:** no Safari, envia um pedido (ou volta noutro dia). Aparece «Adicionar ao ecrã principal»
   (24) com os três passos e o aviso sobre os avisos. Segue os passos; o ícone fica no ecrã principal.
2. Abre pelo ícone. **A app instalada tem cookies e armazenamento próprios**: entra outra vez. Como a
   conta já tem pedidos, aparece «Quer ser avisado?» (25) ao fim de uns segundos; se não, Perfil →
   Avisos.
3. «Ativar avisos» → permissão do iOS → confirma a linha em `push_subscriptions`
   (endpoint `web.push.apple.com`).
4. **Aviso com a app fechada:** fecha a app (deslizar para cima). Repete o passo 3 do Android; os avisos
   chegam ao ecrã bloqueado; tocar abre o pedido.
5. No Safari (sem instalar), Perfil → Avisos mostra «Só com o daLavra no ecrã principal» e o botão
   «Como adicionar ao ecrã principal».
6. **Modo de avião:** como no Android (o iPhone não tem Background Sync: a fila do chat envia ao voltar
   a rede ou ao voltar à app).

Para depurar: no Mac, Safari → Programador → [o iPhone] → a app (precisa de «Inspetor Web» ativo nas
definições do Safari do iPhone).

## 7. Limites conhecidos

- O iPhone só recebe avisos com a app no ecrã principal e pode deixar cair subscrições de apps que não
  se abrem há muito tempo; o envio apaga-as quando o serviço responder 410.
- Cada aviso enviado tem de mostrar uma notificação (`userVisibleOnly`): o service worker mostra sempre.
- Um telemóvel que muda de conta passa a subscrição para o novo dono (`upsert` pelo `endpoint`).
  Ao terminar sessão a subscrição é apagada; ao abrir o Perfil com avisos ligados volta a gravar-se para
  a conta atual.
- Só se aceitam endpoints dos serviços de avisos dos browsers (Google, Mozilla, Apple, Microsoft): o
  servidor faz POST a esse endereço e não pode ser levado a chamar outros.
