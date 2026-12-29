# Backend no Supabase: plano de implementação pela API

Pôr de pé o backend do daLavra em projetos Supabase reais, sem depender do painel: cada passo é um pedido à **Management API** que se pode repetir, rever e automatizar.

- **Estado a 29-12-2026:** o esquema, as funções, a RLS e as rotas do servidor estão escritos e testados num Postgres em memória. **Ainda não existe nenhum projeto Supabase.**
- **Substitui** os passos «no painel» de [supabase.md](supabase.md) e de [email.md](email.md). O funcionamento dos avisos continua em [pwa-e-avisos.md](pwa-e-avisos.md).
- **Fontes:** a [especificação OpenAPI da Management API](https://api.supabase.com/api/v1-json) e a documentação do Supabase, lidas a 29-12-2026 (lista no [fim](#fontes)). O que não se pôde confirmar sem um projeto real está marcado com **[confirmar em dev]**.

## Índice

1. [Resumo e ordem](#1-resumo-e-ordem)
2. [Decisões a tomar primeiro](#2-decisões-a-tomar-primeiro)
3. [O que a API faz e o que não faz](#3-o-que-a-api-faz-e-o-que-não-faz)
4. [Problemas já encontrados](#4-problemas-já-encontrados)
5. [Fase 0: token, segredos e comandos](#fase-0-token-segredos-e-comandos)
6. [Fase 1: criar o projeto](#fase-1-criar-o-projeto)
7. [Fase 2: esquema da base de dados](#fase-2-esquema-da-base-de-dados)
8. [Fase 3: dados de referência](#fase-3-dados-de-referência)
9. [Fase 4: chaves da API e de assinatura](#fase-4-chaves-da-api-e-de-assinatura)
10. [Fase 5: autenticação e e-mail](#fase-5-autenticação-e-e-mail)
11. [Fase 6: Data API, Realtime, Storage e rede](#fase-6-data-api-realtime-storage-e-rede)
12. [Fase 7: Vault, tarefas e avisos](#fase-7-vault-tarefas-e-avisos)
13. [Fase 8: ligar a app](#fase-8-ligar-a-app)
14. [Fase 9: verificação](#fase-9-verificação)
15. [Fase 10: apagar conta](#fase-10-apagar-conta)
16. [Fase 11: cópias de segurança e restauro](#fase-11-cópias-de-segurança-e-restauro)
17. [Fase 12: produção](#fase-12-produção)
18. [Fase 13: automatizar](#fase-13-automatizar)
19. [Operação](#operação)
20. [Riscos](#riscos)
21. Anexos: [A. Migração de permissões e manutenção](#anexo-a-migração-de-permissões-e-manutenção) · [B. Migração de apagar conta](#anexo-b-migração-de-apagar-conta) · [C. Inventário](#anexo-c-inventário-do-backend) · [D. Permissões do token](#anexo-d-permissões-do-token)

---

## 1. Resumo e ordem

Faz-se tudo primeiro no projeto de **desenvolvimento** (fases 0 a 11) e repete-se em **produção** (fase 12) com outro ficheiro de variáveis.

| Fase | Resultado | Depende de |
|---|---|---|
| 0 | Token, segredos e comandos `sb` prontos | Conta no Supabase |
| 1 | Projeto criado e saudável | Região (D1) |
| 2 | 17 tabelas, funções, RLS, buckets e tarefas aplicados | 1 |
| 3 | Categorias, províncias e municípios | 2 |
| 4 | Chave pública e secreta; tokens com assinatura assimétrica | 1 |
| 5 | Contas, limites, SMTP e e-mails em português | Domínio e SMTP (D3) |
| 6 | Data API, Realtime, Storage e rede configurados | 2 |
| 7 | Avisos e limpeza a funcionar | 4 e um endereço HTTPS da app |
| 8 | App ligada ao projeto e tipos gerados | 2 e 4 |
| 9 | Tudo confirmado com testes automáticos | 2 a 8 |
| 10 | Apagar conta | Regras aprovadas (D4) |
| 11 | Cópia cifrada e restauro ensaiado | 2 |
| 12 | Projeto de produção | 9 e 11, plano (D2) |
| 13 | Os mesmos passos num script e no GitHub Actions | 9 |

**Começa já pelo domínio e pelo SMTP (D3).** É o único ponto com espera de terceiros (propagação de DNS e validação do domínio), e num projeto gratuito os modelos de e-mail em português ficam bloqueados até haver SMTP próprio.

## 2. Decisões a tomar primeiro

| # | Decisão | Recomendação | Porquê |
|---|---|---|---|
| D1 | **Região** | `sa-east-1` (São Paulo), se a medição da fase 1 o confirmar num telemóvel em Luanda | Medido nesta máquina a 29-12-2026: São Paulo 125 ms; Londres 196; Paris 201; Irlanda 203; Frankfurt 208. **Não se muda depois sem criar outro projeto.** A app deve ficar alojada na mesma região |
| D2 | **Plano de produção** | Pro (25 USD/mês; confirmar em [supabase.com/pricing](https://supabase.com/pricing)) a partir do piloto com pessoas reais | O gratuito não tem cópias de segurança e pode ser suspenso ao fim de 7 dias com pouco uso. É um custo novo: precisa da tua aprovação |
| D3 | **Domínio e SMTP** | Confirmar que `dalavra.ao` é nosso; Resend ou Brevo no plano gratuito | Sem SMTP próprio só saem 2 e-mails por hora, e só para a equipa do projeto |
| D4 | **Apagar conta** | Bloquear enquanto houver pedidos em aberto; depois anonimizar quem tem pedidos e apagar quem não tem | Regra e textos novos, que não estão no design (fase 10) |
| D5 | **Quem guarda o token e as palavras-passe** | Um gestor de palavras-passe com pelo menos duas pessoas com acesso | Perder a palavra-passe da base ou o acesso à conta para tudo |
| D6 | **Dados pessoais fora de Angola** | Confirmar com um jurista as obrigações da Lei n.º 22/11 (proteção de dados) antes do lançamento | Nome, telemóvel e morada ficam num servidor no estrangeiro, em qualquer das regiões |

**Projetos e organizações.** O plano gratuito dá 2 projetos ativos por pessoa, e uma organização não mistura planos. Por isso:

| Ambiente | Organização | Projeto | Serve para |
|---|---|---|---|
| Desenvolvimento | gratuita | `dalavra-dev` | Dia a dia, dados de demonstração e `npm run test:integration` |
| Produção | própria, para poder passar a Pro sozinha | `dalavra-prod` | Pessoas reais. Nunca recebe dados de demonstração nem testes |

## 3. O que a API faz e o que não faz

| Tarefa | Como | Notas |
|---|---|---|
| Criar projeto, ver estado | API | `POST /v1/projects` |
| Migrações | API | `POST …/database/migrations`, com `Idempotency-Key` |
| SQL avulso (seed, Vault, verificações) | API | `POST …/database/query`, marcado como **Beta** |
| Auth, SMTP, modelos, limites | API | `PATCH …/config/auth` |
| Chaves e assinatura dos tokens | API | `…/api-keys`, `…/config/auth/signing-keys` |
| Data API, Realtime, Storage, SSL, rede | API | Um endpoint para cada |
| Tipos TypeScript, Advisors, registos | API | Advisors marcado como **experimental** |
| Criar o token de acesso | **Painel** | [supabase.com/dashboard/account/tokens](https://supabase.com/dashboard/account/tokens) |
| Mudar de plano e pagar | **Painel** | *Organization → Billing* |
| Exportar a base (cópia lógica) | **CLI** ou `pg_dump` | A API só lista e repõe as cópias dos planos pagos |

**Porque não a CLI para tudo?** A CLI também serve, mas tem dois problemas aqui. As migrações por `db push` precisam da palavra-passe da base e de ligação direta ao Postgres. E a versão atual (3.8) mudou: os comandos apontam para a base **local** por omissão e só vão ao projeto com `--remote`.

> **Regra:** as migrações aplicam-se sempre pela API. A API regista cada uma com a versão que ela própria atribui, e não com o número do ficheiro. Se alguém correr `supabase db push` no mesmo projeto, a CLI não reconhece as que já lá estão.

**Limites da API:** 120 pedidos por minuto, por utilizador, projeto e endpoint. Ao passar disso responde 429 até ao fim do minuto. O endpoint das migrações aceita pedidos até 3 minutos.

## 4. Problemas já encontrados

Surgiram ao preparar este plano. Os quatro primeiros resolvem-se com a migração do [anexo A](#anexo-a-migração-de-permissões-e-manutenção).

| # | Problema | Efeito se nada se fizer | Solução |
|---|---|---|---|
| P1 | O Supabase está a deixar de dar permissões automáticas às tabelas novas, **incluindo ao `service_role`**. As migrações atuais contam com elas | `/api/push/dispatch` e `/api/cron/cleanup` falham com `permission denied for table notifications` (reproduzido em teste): nenhum aviso chega e as imagens antigas não se apagam | Permissões explícitas (anexo A) |
| P2 | O `pg_net` desiste ao fim de **2 segundos** por omissão e `_call_app` não define outro limite | Um arranque a frio da app pode cortar o envio dos avisos | `timeout_milliseconds := 15000` (anexo A) |
| P3 | `push-retry` chama a app 288 vezes por dia, mesmo sem nada para enviar | Gasto inútil no alojamento | Só chama se houver avisos por enviar (anexo A) |
| P4 | O histórico do `pg_cron` e a tabela `notifications` nunca se limpam | Vão enchendo os 500 MB do plano gratuito | Duas tarefas de limpeza (anexo A) |
| P5 | Projetos gratuitos criados desde 3-6-2026 não mudam os modelos de e-mail com o envio de origem | A API responde `entitlement_required` e os e-mails saem em inglês, com ligações que não passam por `/auth/confirm` | SMTP primeiro, modelos depois (fase 5) |
| P6 | Ao ligar o SMTP pela API, o limite continua em **2 e-mails por hora** até se mudar | A terceira pessoa a criar conta não recebe o e-mail | `rate_limit_email_sent` no mesmo pedido (fase 5) |
| P7 | `npm run db:types` usa `--project-id`, que a CLI 3.8 já não tem; `db push` sem `--remote` vai para a base local | O comando falha ou aplica no sítio errado | Tipos pela API (fase 8) |
| P8 | O repositório do GitHub é **público** | Uma cópia da base guardada como *artifact* do Actions ficaria acessível a outros | As cópias nunca passam pelo GitHub (fase 11) |

---

## Fase 0: token, segredos e comandos

### 0.1 Criar o token de acesso

No painel, em *Account → Access Tokens*, cria um token **com âmbito** (não o de acesso total, marcado *Legacy*):

- um token por ambiente, limitado à organização desse ambiente;
- as permissões do [anexo D](#anexo-d-permissões-do-token);
- validade curta, se o painel a oferecer.

> Este token tem mais poder do que a chave de serviço: muda a palavra-passe da base, lê chaves e apaga projetos. **Nunca vai para o código, para o alojamento da app nem para variáveis `NEXT_PUBLIC_`.** Só existe no computador de quem administra e, na fase 13, num segredo do GitHub com aprovação.

### 0.2 Ficheiro de variáveis

Um ficheiro por ambiente, na raiz do projeto. O `.gitignore` já exclui `.env*`; confirma antes de escrever segredos:

```bash
git check-ignore .env.supabase.dev .env.supabase.prod   # tem de mostrar os dois nomes
```

Cria `.env.supabase.dev` com este conteúdo e preenche o que falta:

```ini
# Management API
SUPABASE_ACCESS_TOKEN=
SB_NAME=dalavra-dev
SB_ORG=
SB_REGION=sa-east-1
SB_REF=

# App. SITE_URL sem barra no fim
SITE_URL=http://localhost:3000
SB_REDIRECTS="http://localhost:3000/auth/confirm**"

# SMTP (fase 5). A porta é texto na API
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=nao-responder@dalavra.ao
SMTP_SENDER=daLavra
```

Junta os segredos gerados. O `umask` faz com que só tu possas ler o ficheiro. `SB_ENV` escolhe o ambiente e é a única coisa a mudar em produção:

```bash
SB_ENV=.env.supabase.dev
umask 077
{
  echo "SB_DB_PASS=$(openssl rand -hex 24)"
  echo "CRON_SECRET=$(openssl rand -hex 32)"
  echo "BACKUP_PASS=$(openssl rand -hex 32)"
} >> "$SB_ENV"
chmod 600 "$SB_ENV"
```

`SB_DB_PASS` em hexadecimal evita problemas de caracteres especiais no endereço da base. **Guarda os três valores também no gestor de palavras-passe:** sem `BACKUP_PASS` as cópias não se abrem.

### 0.3 Comandos usados no resto do plano

Precisa de `curl` 7.76 ou mais recente e de `jq`. Cola isto no terminal (zsh ou bash), na raiz do projeto. Repete quando abrires outro terminal.

```bash
SB_ENV=.env.supabase.dev   # em produção: .env.supabase.prod
set -a; . "./$SB_ENV"; set +a

# sbapi MÉTODO /v1/... [opções do curl]
# O token vai por um descritor, para não aparecer na lista de processos.
sbapi() {
  local metodo=$1 caminho=$2; shift 2
  curl -sS --fail-with-body -X "$metodo" "${SB_API:-https://api.supabase.com}$caminho" \
    -H @<(printf 'Authorization: Bearer %s\n' "$SUPABASE_ACCESS_TOKEN") \
    -H 'Content-Type: application/json' "$@"
}

# sb MÉTODO /caminho: o mesmo, dentro do projeto atual
sb() {
  local metodo=$1 caminho=$2; shift 2
  sbapi "$metodo" "/v1/projects/${SB_REF:?falta SB_REF}$caminho" "$@"
}

# sbsql 'select ...': corre SQL e devolve JSON
sbsql() { jq -n --arg q "$1" '{query: $q}' | sb POST /database/query -d @-; }
```

> Antes de cada sessão, confirma o alvo com `echo "$SB_NAME $SB_REF"`. Desenvolvimento e produção usam os mesmos comandos; só muda o ficheiro carregado.

**Pronto quando:** `sbapi GET /v1/organizations` devolve a tua organização.

---

## Fase 1: criar o projeto

### 1.1 Escolher a região

Corre isto num computador ligado à **rede móvel** em Luanda, que é a rede das pessoas que vão usar a app. Mostra a melhor de três ligações a cada região:

```bash
for r in sa-east-1 eu-west-1 eu-west-2 eu-west-3 eu-central-1; do
  for i in 1 2 3; do
    curl -s -o /dev/null -m 10 -w "%{time_connect} %{time_namelookup}\n" "https://dynamodb.$r.amazonaws.com/ping"
  done | awk -v r="$r" '{d=($1-$2)*1000; if (!m || d<m) m=d} END {printf "%-13s %.0f ms\n", r, m}'
done
```

Confirma que a região está disponível para a organização:

```bash
sbapi GET "/v1/projects/available-regions?organization_slug=$SB_ORG" | jq -r '.all.specific[].code'
```

### 1.2 Criar

```bash
sbapi GET /v1/organizations | jq -r '.[] | "\(.slug)  \(.name)"'   # valor para SB_ORG
```

```bash
SB_REF=$(jq -n '{
  name: $ENV.SB_NAME,
  organization_slug: $ENV.SB_ORG,
  db_pass: $ENV.SB_DB_PASS,
  region_selection: { type: "specific", code: $ENV.SB_REGION },
  data_api_revoke_default_privileges: true
}' | sbapi POST /v1/projects -d @- | jq -er .ref) && echo "SB_REF=$SB_REF"
```

Copia o valor para a linha `SB_REF=` do ficheiro de variáveis.

`data_api_revoke_default_privileges: true` pede desde já o comportamento novo (P1). Assim, desenvolvimento e produção ficam iguais, seja qual for a data em que se criem.

### 1.3 Esperar que fique saudável

```bash
until [ "$(sb GET '' | jq -r .status)" = ACTIVE_HEALTHY ]; do sleep 10; done
sb GET '/health?services=auth,db,rest,realtime,storage,pooler' | jq -r '.[] | "\(.name): \(.status)"'
```

**Pronto quando:** os seis serviços mostram `ACTIVE_HEALTHY`.

---

## Fase 2: esquema da base de dados

### 2.1 Criar a migração complementar

- [ ] Criar `supabase/migrations/20261229000001_permissoes_e_manutencao.sql` com o conteúdo do [anexo A](#anexo-a-migração-de-permissões-e-manutenção).
- [ ] Em `supabase/tests/flows.test.mjs`, acrescentar `create role service_role;` às imitações do Supabase, na linha que cria `anon` e `authenticated`.
- [ ] Acrescentar três verificações: `service_role` lê `notifications`; uma tabela nova não fica acessível a `anon`; uma função nova não é executável por `anon`.
- [ ] `npm run test:db` a passar.

O anexo A já foi testado: as 51 verificações atuais passam com ele, com e sem permissões automáticas. A do [anexo B](#anexo-b-migração-de-apagar-conta) só entra na fase 10.

### 2.2 Aplicar

O ciclo salta as que já estão no histórico, por isso pode repetir-se:

```bash
aplicadas=$(sb GET /database/migrations | jq -r '.[].name // empty')
for f in supabase/migrations/*.sql; do
  nome=$(basename "$f" .sql)
  if printf '%s\n' "$aplicadas" | grep -qx "$nome"; then echo "= $nome"; continue; fi
  jq -n --rawfile q "$f" --arg n "$nome" '{query: $q, name: $n}' \
    | sb POST /database/migrations -H "Idempotency-Key: $nome" -d @- >/dev/null || { echo "✗ $nome"; break; }
  echo "+ $nome"
done
```

| Migração | Conteúdo |
|---|---|
| `…24000001_schema` | Tipos, 17 tabelas, índices, `pg_trgm` e `unaccent` |
| `…24000002_functions` | Funções do pedido, gatilhos e a vista `producer_dashboard` |
| `…24000003_rls` | RLS em todas as tabelas, permissões e políticas |
| `…24000004_storage_realtime_cron` | Buckets, políticas do Storage, Realtime, `pg_cron`, `pg_net` |
| `…29000001_permissoes_e_manutencao` | Anexo A |

**[confirmar em dev]** duas coisas que a especificação não diz:

1. Se uma migração que falha a meio é desfeita por inteiro. Se não for, em desenvolvimento apaga-se o projeto e recomeça-se; em produção corrige-se com uma migração nova.
2. Se o `name` volta igual em `GET /database/migrations`. O ciclo depende disso.

### 2.3 Confirmar

```bash
sbsql "select count(*) as tabelas, count(*) filter (where not relrowsecurity) as sem_rls
       from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'"
sbsql "select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by 1"
sbsql "select jobname, schedule, active from cron.job order by 1"
sbsql "select id, public, file_size_limit from storage.buckets order by 1"
```

**Pronto quando:**

- [ ] 17 tabelas e 0 sem RLS;
- [ ] Realtime em `delivery_proposals`, `order_messages` e `orders`;
- [ ] tarefas `daily-cleanup`, `purge-cron-history`, `purge-notifications` e `push-retry`, todas ativas;
- [ ] `product-images` público e `order-images` privado, ambos com 1 MB por ficheiro.

---

## Fase 3: dados de referência

### 3.1 Seed do design

Cria 6 categorias, 4 províncias e 6 municípios. **Corre uma só vez**, porque não aceita repetição:

```bash
if [ "$(sbsql 'select count(*)::int as n from public.categories' | jq '.[0].n')" = 0 ]; then
  jq -n --rawfile q supabase/seed.sql '{query: $q}' | sb POST /database/query -d @- >/dev/null && echo "seed aplicado"
fi
```

### 3.2 Lista oficial de municípios (antes do lançamento)

A divisão administrativa mudou com a [Lei n.º 14/24, de 5 de setembro](https://lex.ao/docs/assembleia-nacional/2024/lei-n-o-14-24-de-05-de-setembro/): 21 províncias e 326 municípios. Houve uma [retificação, a n.º 10/24](https://www.angolex.com/paginas/outros/rectificacao-lei-divisao-politico-administrativa-10a-24a.html).

- [ ] Transcrever a lista a partir do Diário da República, já com a retificação, e pedir a outra pessoa que a confira.
- [ ] Criá-la como **migração** (`…_divisao_administrativa.sql`) e não no seed, para chegar igual a todos os ambientes.
- [ ] Manter os `id` atuais (1 a 4 e 101 a 201): há moradas e produtores ligados a eles. Usar `insert … on conflict (id) do update set name = excluded.name`.
- [ ] Seguir a mesma regra de numeração: província × 100 + número.
- [ ] Teste: 21 províncias, 326 municípios, nenhum sem província.

Não usar a Wikipédia nem listas anteriores a 2025 como fonte.

### 3.3 Dados de demonstração (só desenvolvimento)

Depois da fase 8: `npm run seed:demo -- --yes`. Cria 6 produtores e 35 produtos com fotografias. **Nunca em produção.**

**Pronto quando:** o catálogo mostra as 6 categorias e o formulário de morada lista os municípios.

---

## Fase 4: chaves da API e de assinatura

### 4.1 Chave pública e chave secreta

Usam-se só as chaves novas (`sb_publishable_…` e `sb_secret_…`). O Supabase anunciou o fim das antigas, `anon` e `service_role`, para o início de 2027.

Vê o que o projeto já traz, sem mostrar valores:

```bash
sb GET /api-keys | jq -r '.[] | "\(.type)  \(.name)"'
```

Cria só as que faltarem:

```bash
tipos=$(sb GET /api-keys | jq -r '.[].type')
printf '%s\n' "$tipos" | grep -qx publishable || sb POST /api-keys -d '{"type":"publishable","name":"app_web"}' >/dev/null
printf '%s\n' "$tipos" | grep -qx secret      || sb POST /api-keys -d '{"type":"secret","name":"app_server"}' >/dev/null
```

Lê os valores para variáveis, sem os escrever no ecrã:

```bash
chaves=$(sb GET '/api-keys?reveal=true')
SB_PUB=$(jq -er '[.[] | select(.type=="publishable")][0].api_key' <<<"$chaves")
SB_SEC=$(jq -er '[.[] | select(.type=="secret")][0].api_key' <<<"$chaves")
unset chaves; echo "pública: ${SB_PUB:0:16}…  secreta: ${SB_SEC:0:12}…"
```

| Chave | Onde vive | O que pode |
|---|---|---|
| Pública | Browser e servidor da app | Só o que a RLS deixa |
| Secreta | Servidor da app, e só em `/api/push/*` e `/api/cron/*` | Tudo: ignora a RLS |

### 4.2 Desligar as chaves antigas

Só depois de a fase 9 passar com as novas:

```bash
sb PUT '/api-keys/legacy?enabled=false'
```

### 4.3 Assinatura dos tokens de sessão

A app valida a sessão com `getClaims()`, no `proxy.ts` e em `lib/auth.ts`. Com uma chave assimétrica (ES256), a validação faz-se localmente. Com o segredo antigo (HS256), cada página obriga a uma ida ao servidor de Auth.

```bash
sb GET /config/auth/signing-keys | jq -r '.keys[] | "\(.id)  \(.algorithm)  \(.status)"'
```

- **Se a que está `in_use` já é ES256:** não há nada a fazer.
- **Se é HS256:** cria a nova, roda e só depois revoga a antiga.

```bash
nova=$(sb POST /config/auth/signing-keys -d '{"algorithm":"ES256","status":"standby"}' | jq -er .id)
sleep 1200   # 20 minutos: tempo máximo de cache da chave pública
sb PATCH "/config/auth/signing-keys/$nova" -d '{"status":"in_use"}'
```

Espera pelo menos 1 h 15 min, que é a validade de um token mais uma margem. Confirma que as chaves antigas da API estão desligadas (4.2) e revoga a que ficou `previously_used`:

```bash
sb PATCH "/config/auth/signing-keys/<id-da-antiga>" -d '{"status":"revoked"}'
```

**Pronto quando:** existe uma chave de cada tipo e a de assinatura em uso é ES256.

---

## Fase 5: autenticação e e-mail

### 5.1 Definições gerais

```bash
jq -n '{
  site_url: $ENV.SITE_URL,
  uri_allow_list: $ENV.SB_REDIRECTS,
  disable_signup: false,
  external_email_enabled: true,
  external_phone_enabled: false,
  external_anonymous_users_enabled: false,
  mailer_autoconfirm: false,
  mailer_allow_unverified_email_sign_ins: false,
  mailer_secure_email_change_enabled: true,
  mailer_otp_exp: 3600,
  password_min_length: 8,
  jwt_exp: 3600,
  refresh_token_rotation_enabled: true,
  security_refresh_token_reuse_interval: 10
}' | sb PATCH /config/auth -d @- >/dev/null && echo "auth ok"
```

| Campo | Valor | Porquê |
|---|---|---|
| `site_url` | endereço da app | Os modelos de e-mail usam `{{ .SiteURL }}` |
| `uri_allow_list` | `…/auth/confirm**`, separados por vírgula | Sem isto perde-se o `?next=` e a pessoa não volta à cesta. Em produção só entra o domínio real |
| `mailer_autoconfirm` | `false` | Obriga a confirmar o e-mail |
| `mailer_secure_email_change_enabled` | `true` | Mudar o e-mail pede confirmação no antigo e no novo |
| `mailer_otp_exp` | 1 hora | Acima disto, os Advisors avisam |
| `password_min_length` | 8 | Igual ao formulário |
| `jwt_exp` | 1 hora | Limita o tempo em que uma sessão de conta apagada ainda funciona |
| `external_phone_enabled` | `false` | SMS é pago e não faz parte do MVP |

**Não ligar por agora:**

- `security_captcha_enabled`: os formulários ainda não enviam o código do captcha e ninguém conseguiria entrar. É a melhor defesa contra registos automáticos; fazer se aparecer abuso.
- `security_update_password_require_reauthentication`: o ecrã de palavra-passe nova não pede código.

### 5.2 Domínio e SMTP

- [ ] Criar conta no serviço escolhido e adicionar o domínio.
- [ ] Criar os registos **SPF**, **DKIM** e **DMARC** no DNS (valores em [email.md](email.md)) e esperar pela validação.
- [ ] **Desligar o rastreio de cliques.** Reescreve as ligações e estraga os links de uso único.
- [ ] Preencher `SMTP_*` no ficheiro de variáveis.

| Serviço | `SMTP_HOST` | `SMTP_USER` |
|---|---|---|
| Resend | `smtp.resend.com` | `resend` |
| Brevo | `smtp-relay.brevo.com` | o que o painel indicar |

```bash
jq -n '{
  smtp_host: $ENV.SMTP_HOST,
  smtp_port: $ENV.SMTP_PORT,
  smtp_user: $ENV.SMTP_USER,
  smtp_pass: $ENV.SMTP_PASS,
  smtp_admin_email: $ENV.SMTP_FROM,
  smtp_sender_name: $ENV.SMTP_SENDER,
  smtp_max_frequency: 60,
  rate_limit_email_sent: 30
}' | sb PATCH /config/auth -d @- >/dev/null && echo "smtp ok"
```

`rate_limit_email_sent` é por hora e para o projeto todo. Ajusta-o ao limite diário do serviço: num plano de 100 e-mails por dia, 30 por hora esgotam-no em pouco mais de 3 horas.

### 5.3 Modelos em português

Só depois do SMTP (P5). O `sed` retira o comentário do topo de cada ficheiro:

```bash
modelo() { sed '/^<!--/,/-->/d' "supabase/templates/$1.html"; }
jq -n \
  --arg confirmar "$(modelo confirmar-conta)" \
  --arg recuperar "$(modelo recuperar-palavra-passe)" \
  --arg mudar "$(modelo mudar-email)" '{
  mailer_subjects_confirmation: "Confirme a sua conta no daLavra",
  mailer_templates_confirmation_content: $confirmar,
  mailer_subjects_recovery: "Escolha uma palavra-passe nova",
  mailer_templates_recovery_content: $recuperar,
  mailer_subjects_email_change: "Confirme o seu novo e-mail no daLavra",
  mailer_templates_email_change_content: $mudar
}' | sb PATCH /config/auth -d @- >/dev/null && echo "modelos ok"
```

### 5.4 Limites de tentativas

| Limite | Valor de origem | O que fazer |
|---|---|---|
| Criar conta, recuperar, reenviar (`rate_limit_otp`) | 30 por 5 min, por IP | Manter |
| Entrar e renovar sessão (`rate_limit_token_refresh`) | 150 por 5 min, por IP | Manter |
| Confirmar links (`rate_limit_verify`) | 30 por 5 min, por IP | Manter |
| Novo e-mail para a mesma pessoa (`smtp_max_frequency`) | 60 s | Manter |

Dois motivos para vigiar estes limites depois do lançamento:

- **Redes móveis:** é comum muitos telemóveis saírem pelo mesmo IP, e o limite passa a ser partilhado por todos.
- **Servidor da app:** `proxy.ts` renova sessões e o `/auth/confirm` valida links a partir do IP do alojamento, que também é um só. O limite de confirmação (30 por 5 minutos) é o primeiro a sentir-se num dia de muitas contas novas.

Se aparecerem respostas 429 nos registos, sobe-se o valor com o mesmo `PATCH /config/auth`.

### 5.5 Confirmar

```bash
sb GET /config/auth | jq '{site_url, uri_allow_list, mailer_autoconfirm, password_min_length, smtp_host, smtp_admin_email, rate_limit_email_sent, mailer_subjects_confirmation}'
```

**Pronto quando**, com um endereço Gmail e um Outlook que não sejam da equipa:

- [ ] criar conta → e-mail em português, fora do spam → «Confirmar conta» → sessão iniciada e regresso à página de origem;
- [ ] recuperar a palavra-passe → escolher outra → entrar;
- [ ] abrir o mesmo link outra vez → `/entrar` com «O link expirou ou já foi usado».

> **Limite conhecido:** alguns filtros de e-mail abrem as ligações antes da pessoa e gastam o link de uso único. Se acontecer no piloto, `/auth/confirm` passa a mostrar um botão antes de validar.

---

## Fase 6: Data API, Realtime, Storage e rede

```bash
# Data API: só o esquema public; no máximo 1000 linhas por resposta
sb PATCH /postgrest -d '{"db_schema":"public","max_rows":1000}' >/dev/null

# Realtime: a app usa canais públicos com postgres_changes, filtrados pela RLS
sb PATCH /config/realtime -d '{"private_only":false,"presence_enabled":false}'

# Storage: o limite global igual ao dos buckets (1 MB)
sb PATCH /config/storage -d '{"fileSizeLimit":1048576}' >/dev/null

# Postgres: recusar ligações sem TLS
sb PUT /ssl-enforcement -d '{"requestedConfig":{"database":true}}' >/dev/null
```

| Definição | Cuidado |
|---|---|
| `max_rows` | Tem de ser superior a 326, senão a lista de municípios aparece cortada **sem erro nenhum** |
| `private_only` | `true` desliga o chat e o painel em direto: a app teria de usar canais privados com políticas em `realtime.messages` |
| Realtime em geral | Qualquer alteração desliga quem está ligado. Em produção, fazer fora das horas de uso |
| Transformação de imagens | Não ativar. É paga, e a app já envia as fotos em dois tamanhos |

### Restringir o acesso direto ao Postgres (recomendado em produção)

A app só usa as APIs por HTTPS e nunca se liga diretamente ao Postgres. Pode fechar-se a base a todos menos ao computador que faz as cópias:

```bash
ip=$(curl -s https://checkip.amazonaws.com)
jq -n --arg ip "$ip/32" '{dbAllowedCidrs: [$ip]}' | sb POST /network-restrictions/apply -d @- | jq '{config, status}'
```

- Não afeta a app, a Auth, o Storage nem o Realtime.
- Se o IP mudar, o que é normal em redes domésticas, a cópia falha até se atualizar.
- Para reabrir: `{"dbAllowedCidrs":["0.0.0.0/0"],"dbAllowedCidrsV6":["::/0"]}`.
- **[confirmar em dev]** que `sbsql` continua a funcionar com a restrição ativa.

**Pronto quando:** os quatro pedidos respondem sem erro e o chat continua a receber mensagens em direto (fase 9).

---

## Fase 7: Vault, tarefas e avisos

O Postgres chama a app para enviar avisos e apagar imagens antigas. Precisa do endereço da app e de um segredo, guardados no Vault. Enquanto faltarem, `_call_app` não faz nada e não dá erro.

### 7.1 Chaves VAPID

Um par por ambiente. **Não se mudam depois:** quem já ativou os avisos deixaria de os receber.

```bash
npx --yes web-push generate-vapid-keys --json | jq -r '"VAPID_PUBLIC=\(.publicKey)\nVAPID_PRIVATE=\(.privateKey)"' >> "$SB_ENV"
set -a; . "./$SB_ENV"; set +a
```

### 7.2 Segredos no Vault

`vault_set NOME VARIÁVEL DESCRIÇÃO` cria ou atualiza. O valor segue como parâmetro, para não ficar no texto do SQL:

```bash
vault_set() {
  jq -n --arg nome "$1" --arg var "$2" --arg desc "$3" '{
    query: "select case when exists (select 1 from vault.secrets where name = $2) then (select vault.update_secret(id, $1)::text from vault.secrets where name = $2) else vault.create_secret($1, $2, $3)::text end as r",
    parameters: [$ENV[$var], $nome, $desc]
  }' | sb POST /database/query -d @- >/dev/null && echo "vault: $1"
}
vault_set cron_secret CRON_SECRET 'Autorização de /api/push/dispatch e /api/cron/cleanup'
vault_set app_url SITE_URL 'Endereço da app para o pg_net, sem barra no fim'
```

O `CRON_SECRET` tem de ser igual ao da app (fase 8).

> **Em desenvolvimento** o Supabase não chega a `localhost`. Só faz sentido gravar `app_url` quando houver uma pré-visualização com HTTPS. Até lá, testam-se as rotas à mão com `curl` (ver [pwa-e-avisos.md](pwa-e-avisos.md)).

### 7.3 Confirmar

```bash
sbsql "select name, updated_at from vault.secrets order by 1"
sbsql "select public._call_app('/api/push/dispatch')"
sleep 5
sbsql "select status_code, timed_out, error_msg, created from net._http_response order by created desc limit 5"
```

| Resultado | Significado |
|---|---|
| `200` | Tudo certo |
| `401` | `CRON_SECRET` diferente na app e no Vault |
| `500` | Ver os registos da app. `permission denied` quer dizer que falta a migração do anexo A |
| `timed_out` | A app demorou mais de 15 s |
| Sem linhas | Falta um dos segredos no Vault |

**Pronto quando:**

- [ ] `200` em `net._http_response`;
- [ ] uma mensagem no chat chega como aviso a um Android com a app fechada;
- [ ] o mesmo num iPhone com a app no ecrã principal.

---

## Fase 8: ligar a app

### 8.1 Variáveis da app

O bloco guarda uma cópia do `.env.local` atual antes de o substituir:

```bash
[ -e .env.local ] && cp -p .env.local ".env.local.anterior-$(date +%Y%m%d-%H%M%S)"
umask 077
cat > .env.local <<FIM
NEXT_PUBLIC_SITE_URL=$SITE_URL
NEXT_PUBLIC_SUPABASE_URL=https://$SB_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$SB_PUB
NEXT_PUBLIC_VAPID_PUBLIC_KEY=$VAPID_PUBLIC
SUPABASE_SECRET_KEY=$SB_SEC
VAPID_PRIVATE_KEY=$VAPID_PRIVATE
VAPID_SUBJECT=mailto:avisos@dalavra.ao
CRON_SECRET=$CRON_SECRET
FIM
```

No alojamento põem-se as mesmas oito variáveis. As `NEXT_PUBLIC_*` entram no código durante a build: **mudar uma obriga a publicar de novo**.

### 8.2 Tipos TypeScript

```bash
sb GET '/types/typescript?included_schemas=public' | jq -er .types > /tmp/database.types.ts \
  && mv /tmp/database.types.ts src/lib/supabase/database.types.ts
npm run typecheck
```

- [ ] O ficheiro atual foi escrito à mão: rever as diferenças com `git diff` antes de aceitar.
- [ ] Voltar a ver o `CLEAR_IMAGE … as never` em `/api/cron/cleanup`, que só existe por causa dos tipos à mão.
- [ ] Trocar o `db:types` do `package.json` por este pedido à API (P7).

**Pronto quando:** `npm run typecheck && npm run lint && npm test && npm run build` passa e a app abre com dados do projeto real.

---

## Fase 9: verificação

### 9.1 Permissões vistas de fora

```bash
URL="https://$SB_REF.supabase.co"
pedir() { curl -s -o /dev/null -w "%{http_code}" "$URL/rest/v1/$1" -H "apikey: $2"; }
echo "catálogo, visitante:    $(pedir 'categories?select=slug' "$SB_PUB")  (200)"
echo "pedidos, visitante:     $(pedir 'orders?select=id' "$SB_PUB")  (401)"
echo "perfis, visitante:      $(pedir 'profiles?select=id' "$SB_PUB")  (401)"
echo "número MCX, visitante:  $(pedir 'producer_payment?select=mcx_phone' "$SB_PUB")  (401)"
echo "avisos, visitante:      $(pedir 'notifications?select=id' "$SB_PUB")  (401)"
echo "avisos, servidor:       $(pedir 'notifications?select=id&limit=1' "$SB_SEC")  (200)"
```

O último é o teste do problema P1: `403` ou `401` quer dizer que falta a migração do anexo A.

### 9.2 Testes de integração

Confirmam no projeto real que um terceiro não lê pedidos, mensagens, número MCX nem imagens, e não recebe eventos em direto. **Só em desenvolvimento**, porque criam contas:

```bash
umask 077
cat > .env.test.local <<FIM
SUPABASE_TEST_URL=https://$SB_REF.supabase.co
SUPABASE_TEST_PUBLISHABLE_KEY=$SB_PUB
SUPABASE_TEST_SECRET_KEY=$SB_SEC
FIM
npm run test:integration
```

### 9.3 Advisors

```bash
for tipo in security performance; do
  echo "== $tipo"
  sb GET "/advisors/$tipo" | jq -r '.lints[] | [.level, .name, .detail] | @tsv'
done
```

| Aviso esperado | Explicação |
|---|---|
| `rls_enabled_no_policy` em `notifications` | De propósito: só o servidor lê |
| Funções `security definer` ao alcance de `authenticated` | De propósito: são a única forma de mudar um pedido. Todas têm `search_path` vazio e confirmam quem chama |
| `multiple_permissive_policies` em `products`, `product_images`, `producer_delivery_zones` | Leitura pública e escrita do dono. Aceitável neste volume |
| `unindexed_foreign_keys` em 7 colunas (por exemplo `municipality_id`, `sender_id`) | A app não pesquisa por elas |
| `unused_index` | Normal numa base sem uso |
| `auth_leaked_password_protection` | Só no plano Pro (fase 12) |
| `network_restrictions_not_set`, `pitr_not_enabled` | Decididos nas fases 6 e 11 |

Qualquer outro aviso de **segurança** trata-se antes de avançar.

### 9.4 Percurso completo

- [ ] Duas contas reais: pagar agora (comprovativo, pago, proposta, entregue) e pagar ao receber.
- [ ] Cancelar repõe o stock.
- [ ] Chat em direto entre dois telemóveis, incluindo modo de avião.
- [ ] `/api/cron/cleanup` apaga a imagem de um pedido pago há mais de 30 dias. Em desenvolvimento, recua-se `paid_at` por SQL.

**Pronto quando:** tudo o que está acima passa. Marcar então no `PLANO.md` as caixas em aberto das fases 2, 3 e 10.

---

## Fase 10: apagar conta

Está no `PLANO.md` (fase 11) e ainda não existe. **Precisa da decisão D4 e dos textos aprovados** («Conta apagada», «Morada apagada» e a mensagem de bloqueio).

**Como funciona**

1. A pessoa pede no Perfil. A app chama `delete_my_account()` com a sessão dela.
2. A função recusa com `ACCOUNT_HAS_OPEN_ORDERS` se houver pedidos por fechar ou por pagar, como comprador ou produtor.
3. Apaga moradas, subscrições, avisos, número MCX, zonas e produtos. Se houver pedidos antigos, deixa-os com «Conta apagada» no lugar do nome e sem a morada.
4. Regista o pedido em `account_deletions` e chama logo `/api/cron/cleanup`.
5. A rota apaga as fotografias do Storage e depois o utilizador, pela API de administração.

Assim a chave de serviço continua só em `/api/cron/*`, como manda o `CLAUDE.md`.

**Tarefas**

- [ ] Migração `20261229000002_apagar_conta.sql` ([anexo B](#anexo-b-migração-de-apagar-conta), já testada em Postgres local).
- [ ] Em `/api/cron/cleanup`, por cada linha com `finished_at` a `null`:
  1. listar e apagar `product-images/{user_id}/…` pela API do Storage. O Supabase recusa apagar um utilizador que ainda seja dono de ficheiros;
  2. `admin.auth.admin.deleteUser(user_id, has_orders)`. Com `true` a remoção é parcial: a pessoa deixa de poder entrar e a linha fica, porque os pedidos apontam para ela;
  3. pôr `finished_at`. Sem pedidos, a linha desaparece com o utilizador.
- [ ] `ACCOUNT_HAS_OPEN_ORDERS` em `lib/errors.ts`, com teste.
- [ ] Botão no Perfil, com confirmação. Ecrã por desenhar: mostrar antes de fechar.
- [ ] Testes SQL: com pedido aberto recusa; com pedido fechado anonimiza; sem pedidos apaga; repetir não falha.

**A saber:** o token de sessão continua válido até 1 hora depois. A app termina a sessão logo a seguir ao pedido. As mensagens de texto do chat ficam, porque fazem parte da conversa da outra pessoa; convém dizê-lo na página Privacidade.

---

## Fase 11: cópias de segurança e restauro

| Plano | O que o Supabase faz | O que falta fazer |
|---|---|---|
| Gratuito | **Nada** | Cópia diária por nós |
| Pro | Cópia diária, guardada 7 dias | Cópia semanal fora do Supabase. Apagar o projeto apaga também as cópias dele |
| Pro + PITR | Reposição ao segundo | Cerca de 100 USD/mês: não se justifica no piloto |

Nenhuma cópia inclui os **ficheiros** do Storage, só o registo deles.

### 11.1 Fazer a cópia

Precisa do Docker ligado. Correr num computador de confiança, **nunca no GitHub Actions**, porque o repositório é público (P8):

```bash
anfitriao=$(sb GET /config/database/pooler | jq -er '.[0].db_host')
DB_URL="postgresql://postgres.$SB_REF:$SB_DB_PASS@$anfitriao:5432/postgres?sslmode=require"
umask 077; destino="$HOME/dalavra-copias"; mkdir -p "$destino"; tmp=$(mktemp -d)
npx --yes supabase@3 db dump --remote="$DB_URL" -f "$tmp/roles.sql" --role-only \
  && npx --yes supabase@3 db dump --remote="$DB_URL" -f "$tmp/schema.sql" \
  && npx --yes supabase@3 db dump --remote="$DB_URL" -f "$tmp/data.sql" --use-copy --data-only \
       -x storage.buckets_vectors -x storage.vector_indexes \
  && tar -C "$tmp" -cz roles.sql schema.sql data.sql \
     | openssl enc -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASS -out "$destino/$SB_NAME-$(date +%Y%m%d-%H%M).tar.gz.enc"
rm -rf "$tmp"; ls -lh "$destino" | tail -3
```

- [ ] Guardar também fora do computador (disco externo ou nuvem privada). O ficheiro já vai cifrado.
- [ ] Manter 7 cópias diárias e 4 semanais.
- [ ] Decidir se se copiam as fotografias dos produtos. Seria um script com a chave de serviço, o que abre outra exceção à regra do `CLAUDE.md`, como a do `seed:demo`. As imagens do chat não se copiam: apagam-se ao fim de 30 dias.

### 11.2 Ensaiar o restauro

Uma cópia só conta depois de reposta uma vez. No plano gratuito é preciso suspender primeiro o projeto de desenvolvimento, porque os suspensos não contam para o limite de 2.

1. Criar um projeto `dalavra-ensaio` (fase 1).
2. Abrir a cópia:

   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASS -in "<ficheiro>.tar.gz.enc" | tar -xz -C "<pasta-vazia>"
   ```

3. Repor com `psql` (`brew install postgresql@17`), no endereço do projeto novo:

   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1 \
     --file roles.sql --file schema.sql \
     --command 'SET session_replication_role = replica' \
     --file data.sql --dbname "<DB_URL do projeto novo>"
   ```

   O `replica` desliga os gatilhos, para não se enviarem avisos antigos.
4. Refazer o que **não** vem na cópia: definições de Auth e SMTP (fase 5), Realtime e Storage (fase 6), segredos do Vault (fase 7) e chaves (fase 4). **[confirmar em dev]** se as tarefas do `pg_cron` e a publicação do Realtime vieram; se não, repetem-se os comandos das migrações.
5. Comparar o número de linhas de `orders`, `order_messages` e `auth.users` com o original.
6. Anotar quanto tempo levou e apagar o projeto de ensaio.

**Pronto quando:** o ensaio foi feito uma vez, com o tempo e os problemas anotados neste documento.

---

## Fase 12: produção

Repetir as fases 0 a 8 com `SB_ENV=.env.supabase.prod`, e da fase 9 só os pontos 9.1 e 9.3. O que muda:

| Definição | Desenvolvimento | Produção |
|---|---|---|
| Segredos, token, VAPID, `CRON_SECRET` | próprios | **outros**, nunca copiados |
| `SITE_URL` | `http://localhost:3000` | `https://dalavra.ao` |
| `SB_REDIRECTS` | `http://localhost:3000/auth/confirm**` | `https://dalavra.ao/auth/confirm**`, sem `localhost` |
| Seed de demonstração e testes de integração | sim | **nunca** |
| Lista oficial de municípios | opcional | obrigatória |
| Chaves antigas da API | desligadas | desligadas |
| Restrição de rede | opcional | sim |
| `password_hibp_enabled` | não disponível | `true`, se for Pro |

No plano Pro, ligar a recusa de palavras-passe conhecidas em fugas de dados:

```bash
sb PATCH /config/auth -d '{"password_hibp_enabled":true}' >/dev/null
```

**Antes de abrir ao público**

- [ ] Plano escolhido (D2) e limite de gastos ligado na organização.
- [ ] Alojamento na mesma região da base, com termos que permitam uso comercial.
- [ ] Cópia feita e restauro ensaiado.
- [ ] Termos, Privacidade e Ajuda com os textos finais.
- [ ] Advisors de segurança sem avisos por explicar.
- [ ] Avisos testados num Android e num iPhone reais contra a produção.
- [ ] Autenticação de dois fatores nas contas do Supabase, do GitHub, do domínio e do alojamento.
- [ ] Piloto com 2 ou 3 produtores.

---

## Fase 13: automatizar

Depois de os passos manuais funcionarem em desenvolvimento, passam a um script. Assim a produção é aplicada da mesma forma e nota-se quando alguém muda algo no painel.

**Ficheiros a criar**

| Ficheiro | Conteúdo |
|---|---|
| `scripts/supabase/api.mjs` | Cliente da API com `fetch`: token, erros legíveis, nova tentativa em 429 com `X-RateLimit-Reset` |
| `scripts/supabase/cli.mjs` | Os comandos da tabela seguinte |
| `supabase/ambientes/dev.json` e `prod.json` | Definições **sem segredos** de Auth, Data API, Realtime e Storage. Vão para o Git |

| Comando | Faz | Fases |
|---|---|---|
| `npm run sb -- estado` | Saúde, migrações por aplicar, versão do Postgres | 1, 2 |
| `npm run sb -- migrar` | Aplica as que faltam, por ordem, e para à primeira falha | 2 |
| `npm run sb -- config --ver` | Mostra as diferenças entre o ficheiro e o projeto | 5, 6 |
| `npm run sb -- config --aplicar` | Envia só o que difere | 5, 6 |
| `npm run sb -- modelos` | Envia os três e-mails | 5 |
| `npm run sb -- vault` | Cria ou atualiza `app_url` e `cron_secret` | 7 |
| `npm run sb -- tipos` | Gera `database.types.ts` | 8 |
| `npm run sb -- verificar` | Permissões, Advisors, tarefas e buckets | 9 |

**Regras do script**

- Mostra sempre o nome do projeto. Em produção pede para escrever esse nome antes de mudar algo.
- Nunca escreve segredos no ecrã nem nos registos. As respostas de `/config/auth` trazem dados do SMTP.
- Não tem comandos para apagar projetos nem para desfazer migrações.
- Sem dependências novas: Node 22 já traz `fetch` e `--env-file`.
- Testes de unidade com uma API falsa.

**GitHub Actions** (`.github/workflows/supabase.yml`), com arranque manual:

```yaml
name: Supabase

on:
  workflow_dispatch:
    inputs:
      ambiente:
        type: choice
        options: [dev, prod]
        required: true

permissions:
  contents: read

concurrency: supabase-${{ inputs.ambiente }}

jobs:
  aplicar:
    runs-on: ubuntu-latest
    environment: supabase-${{ inputs.ambiente }}
    env:
      SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
      SB_REF: ${{ vars.SB_REF }}
      SB_NAME: ${{ vars.SB_NAME }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run test:db
      - run: npm run sb -- migrar
      - run: npm run sb -- verificar
```

- [ ] Criar os ambientes `supabase-dev` e `supabase-prod` no GitHub. O de produção exige aprovação de uma pessoa e só aceita o ramo `main`.
- [ ] O token de cada ambiente fica no segredo desse ambiente, só com as permissões *Migrations*, *Database*, *Advisors*, *Project settings* (leitura) e *Storage* (leitura).
- [ ] Nunca usar `pull_request_target` nem dar segredos a pedidos vindos de cópias do repositório, que é público.

**Pronto quando:** uma migração nova chega a produção sem ninguém abrir o painel.

---

## Operação

### Todos os dias no piloto, depois uma vez por semana

```bash
# Problemas comunicados e ainda por resolver: a app não avisa ninguém deles
sbsql "select o.ref, i.description, i.created_at from public.order_issues i join public.orders o on o.id = i.order_id where i.resolved_at is null order by i.created_at"

# Avisos presos há mais de 15 minutos
sbsql "select count(*) from public.notifications where sent_at is null and created_at < now() - interval '15 minutes'"

# Tarefas que falharam nas últimas 24 horas
sbsql "select j.jobname, d.status, d.return_message, d.start_time from cron.job_run_details d join cron.job j using (jobid) where d.status = 'failed' and d.start_time > now() - interval '1 day' order by d.start_time desc limit 20"

# Espaço usado pela base e pelos ficheiros
sbsql "select pg_size_pretty(pg_database_size(current_database())) as base, (select pg_size_pretty(coalesce(sum((metadata->>'size')::bigint), 0)) from storage.objects) as ficheiros"
```

As descrições dos problemas podem ter dados pessoais: não as copiar para conversas nem para o GitHub.

### Limites do plano gratuito

| Recurso | Limite | O que o gasta aqui |
|---|---|---|
| Base de dados | 500 MB | Mensagens e pedidos; as limpezas do anexo A seguram o resto |
| Ficheiros | 1 GB | Fotos dos produtos (400 px e 1200 px) e imagens do chat, estas até 30 dias |
| Tráfego de saída | 5 GB/mês | Fotos do catálogo. O service worker guarda 80 no telemóvel |
| Ligações em direto | 200 ao mesmo tempo | Cada chat ou painel aberto |
| Mensagens em direto | 2 milhões/mês | Mensagens e mudanças de estado |

### Trocar segredos

| Segredo | Quando | Como | Efeito |
|---|---|---|---|
| Token de acesso | Saída de alguém, ou uma vez por ano | Painel | Nenhum na app |
| Chave secreta | Suspeita de fuga | Criar outra (4.1), trocar no alojamento, publicar, `DELETE /api-keys/{id}` | Nenhum, se for por esta ordem |
| `CRON_SECRET` | Suspeita de fuga | Trocar na app, publicar, `vault_set` | Avisos atrasados alguns minutos; o `push-retry` recupera |
| Palavra-passe da base | Saída de alguém | `PATCH /database/password` | Só as cópias a usam |
| SMTP | Suspeita de fuga | Fase 5.2 | Nenhum |
| Chaves VAPID | **Só em caso de fuga** | Fase 7.1 | Todos têm de voltar a ativar os avisos |

Se a chave secreta tiver mesmo sido exposta, apaga-se logo, antes de publicar. Os avisos param uns minutos, mas a base fica protegida:

```bash
sb DELETE '/api-keys/<id>?was_compromised=true&reason=fuga'
```

### Mudar o esquema em produção

1. Migração nova. As aplicadas nunca se editam.
2. `npm run test:db`, depois desenvolvimento, depois a app.
3. Cópia de segurança.
4. Produção: **primeiro a base, depois a app**, com alterações que a versão antiga da app ainda aguente. Para retirar uma coluna, a app deixa de a usar numa versão e a coluna sai na seguinte.

Se correr mal, corrige-se com outra migração. Existe `DELETE /database/migrations`, que desfaz e apaga do histórico: **não usar em produção**.

---

## Riscos

| Risco | Probabilidade | Impacto | Resposta |
|---|---|---|---|
| Região errada | Média | Alto: obriga a mudar de projeto | Medir em rede móvel antes de criar (1.1) |
| Projeto gratuito suspenso | Média, com pouco uso | Alto: app parada | Pro em produção. As tarefas do `pg_cron` não garantem atividade suficiente |
| Endpoints Beta ou experimentais mudam (`database/query`, `advisors`) | Média | Baixo | Estão isolados num só ficheiro (fase 13). Alternativa: `supabase db query --remote` e `db advisors --remote` |
| Aplicar em produção por engano | Média | Alto | Ficheiros separados, nome do projeto sempre visível, aprovação no GitHub |
| Limites por IP em redes móveis | Média | Médio: pessoas sem conseguir entrar | Vigiar os 429 e subir o limite (5.4) |
| E-mails no spam | Média | Alto: ninguém confirma a conta | SPF, DKIM, DMARC e domínio próprio |
| Fuga da chave secreta | Baixa | Muito alto | Só no servidor, em rotas próprias, com troca ensaiada |
| Nenhum restauro testado | Alta, se adiado | Muito alto | Fase 11 antes do lançamento |

---

## Anexo A: migração de permissões e manutenção

Ficheiro: `supabase/migrations/20261229000001_permissoes_e_manutencao.sql`. Resolve P1 a P4.

```sql
-- Projetos Supabase novos podem não dar permissões automáticas às tabelas, nem ao service_role.
-- As rotas /api/push/* e /api/cron/* e o seed de demonstração precisam destas.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Daqui para a frente nada fica exposto sem um grant escrito na migração,
-- seja qual for a data de criação do projeto.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, service_role;
alter default privileges for role postgres
  revoke execute on functions from public;

-- O pg_net desiste ao fim de 2 s por omissão: pouco para um arranque a frio da app.
create or replace function public._call_app(p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  select decrypted_secret into v_url    from vault.decrypted_secrets where name = 'app_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cron_secret';
  if v_url is null or v_secret is null then return; end if;
  perform net.http_post(url := v_url || p_path, body := '{}'::jsonb,
    headers := jsonb_build_object('content-type','application/json','authorization','Bearer ' || v_secret),
    timeout_milliseconds := 15000);
end $$;

-- Índices para o que a app e as tarefas consultam e ainda não tem índice
create index notifications_unsent        on public.notifications (created_at) where sent_at is null;
create index notifications_user          on public.notifications (user_id);
create index notifications_order         on public.notifications (order_id);
create index push_subscriptions_user     on public.push_subscriptions (user_id);
create index addresses_user              on public.addresses (user_id);
create index products_category           on public.products (category_id);
create index order_items_product         on public.order_items (product_id);
create index delivery_proposals_order    on public.delivery_proposals (order_id);
create index order_messages_proposal     on public.order_messages (proposal_id);
create index order_issues_order          on public.order_issues (order_id);

-- push-retry: só chama a app quando há avisos por enviar (o mesmo nome substitui a tarefa)
select cron.schedule('push-retry', '*/5 * * * *', $$
  select public._call_app('/api/push/dispatch')
  where exists (select 1 from public.notifications where sent_at is null)$$);

-- O histórico do pg_cron não se limpa sozinho; os avisos enviados também não
select cron.schedule('purge-cron-history', '37 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$);
select cron.schedule('purge-notifications', '47 3 * * *',
  $$delete from public.notifications where created_at < now() - interval '30 days'$$);
```

## Anexo B: migração de apagar conta

Ficheiro: `supabase/migrations/20261229000002_apagar_conta.sql`. **Só entra depois da decisão D4.** «Conta apagada» e «Morada apagada» são propostas de texto, porque não vêm do design.

```sql
-- Fila lida por /api/cron/cleanup, que apaga os ficheiros e o utilizador pela API de administração.
create table public.account_deletions (
  user_id uuid primary key references public.profiles on delete cascade,
  has_orders boolean not null,          -- true: a linha fica, anónima, porque há pedidos ligados
  requested_at timestamptz not null default now(),
  finished_at timestamptz
);
alter table public.account_deletions enable row level security;  -- sem políticas: só o servidor
revoke all on public.account_deletions from anon, authenticated;
grant select, update, delete on public.account_deletions to service_role;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); v_orders boolean;
begin
  if uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  -- bloqueia primeiro os produtos, pela mesma ordem de create_orders: nenhum pedido entra a meio
  perform 1 from public.products where producer_id = uid order by id for update;
  perform 1 from public.profiles where id = uid for update;

  if exists (select 1 from public.orders where uid in (buyer_id, producer_id)
             and (status in ('pending','confirmed')
                  or (status = 'delivered' and payment_status = 'unpaid'))) then
    raise exception 'ACCOUNT_HAS_OPEN_ORDERS';
  end if;
  v_orders := exists (select 1 from public.orders where uid in (buyer_id, producer_id));

  delete from public.push_subscriptions      where user_id = uid;
  delete from public.notifications           where user_id = uid;
  delete from public.addresses               where user_id = uid;
  delete from public.producer_payment        where producer_id = uid;
  delete from public.producer_delivery_zones where producer_id = uid;
  delete from public.products                where producer_id = uid;

  if v_orders then
    update public.producers set name = 'Conta apagada', description = null, neighborhood = null,
           whatsapp_phone = '+244900000000', pickup_enabled = true, pickup_address = '—',
           pickup_hours = null, delivery_enabled = false, delivery_fee = 0, is_active = false
     where id = uid;
    update public.orders set buyer_name = 'Conta apagada',
           place_text      = case when fulfillment = 'delivery' then 'Morada apagada' else place_text end,
           place_reference = case when fulfillment = 'delivery' then null else place_reference end
     where buyer_id = uid;
    update public.orders set producer_name = 'Conta apagada',
           place_text      = case when fulfillment = 'pickup' then 'Morada apagada' else place_text end,
           place_reference = case when fulfillment = 'pickup' then null else place_reference end
     where producer_id = uid;
    update public.profiles set full_name = 'Conta apagada', phone = null where id = uid;
  else
    delete from public.producers where id = uid;
  end if;

  insert into public.account_deletions (user_id, has_orders) values (uid, v_orders)
  on conflict (user_id) do nothing;
  perform public._call_app('/api/cron/cleanup');   -- não espera pela tarefa da noite
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Uma conta apagada não tem contacto: devolve null em vez do número de substituição
create or replace function public.get_order_contact(p_order uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when auth.uid() = o.buyer_id then nullif(pr.whatsapp_phone, '+244900000000') else b.phone end
  from public.orders o
  join public.producers pr on pr.id = o.producer_id
  join public.profiles b on b.id = o.buyer_id
  where o.id = p_order and auth.uid() in (o.buyer_id, o.producer_id)
    and o.status <> 'cancelled' and (o.payment_status = 'paid' or o.status in ('confirmed','delivered'));
$$;
```

## Anexo C: inventário do backend

### Tabelas

Todas têm RLS. O que não está na tabela não é permitido.

| Tabela | Visitante | Com sessão | Só o servidor |
|---|---|---|---|
| `provinces`, `municipalities`, `categories` | lê | lê | escreve |
| `producers` | lê os ativos | cria e edita o seu | |
| `producer_delivery_zones` | lê | gere as suas | |
| `products`, `product_images` | lê os ativos | gere os seus | |
| `profiles` | — | lê e edita o seu | |
| `addresses` | — | gere as suas | |
| `producer_payment` (número MCX) | — | o dono; e quem tem um pedido não cancelado com ele | |
| `orders`, `order_items`, `delivery_proposals` | — | as duas partes leem; **escrever só pelas funções** | |
| `order_messages` | — | as duas partes leem e enviam | limpa `image_path` |
| `order_issues` | — | as duas partes leem e criam | marca como resolvido |
| `push_subscriptions` | — | gere as suas | lê e apaga as inválidas |
| `notifications` | — | — | tudo |
| `account_deletions` (anexo B) | — | — | tudo |

### Funções ao alcance de quem tem sessão

`create_orders`, `mark_order_paid`, `propose_delivery`, `accept_proposal`, `set_pay_method`, `confirm_received`, `complete_on_delivery`, `cancel_order`, `mark_messages_read`, `get_order_contact`, `is_order_party` e, com o anexo B, `delete_my_account`. Visitantes não executam nenhuma.

### Storage

| Bucket | Acesso | Caminho | Quem envia | Quem apaga |
|---|---|---|---|---|
| `product-images` | público | `{producer_id}/{product_id}/{uuid}.webp` | o dono da pasta | o dono da pasta |
| `order-images` | privado, com URL assinada | `{order_id}/{uuid}.webp` | as duas partes do pedido | só a limpeza, ao fim de 30 dias |

Ambos aceitam WebP e JPEG até 1 MB. **Melhoria a considerar:** hoje qualquer conta pode enviar ficheiros para a sua pasta em `product-images`, mesmo sem ser produtor. Exigir uma linha em `producers` na política de envio evita que se encha 1 GB com contas falsas.

### Tarefas agendadas

Horas em UTC; Luanda é mais uma hora.

| Tarefa | Quando | O que faz |
|---|---|---|
| `push-retry` | de 5 em 5 minutos | Chama `/api/push/dispatch` se houver avisos por enviar |
| `daily-cleanup` | 03:17 | Chama `/api/cron/cleanup` |
| `purge-cron-history` | 03:37 | Apaga o histórico do `pg_cron` com mais de 7 dias |
| `purge-notifications` | 03:47 | Apaga avisos com mais de 30 dias |

### Rotas da app com a chave de serviço

| Rota | Quem chama | Proteção |
|---|---|---|
| `/api/push/subscribe` | a app | sessão da pessoa |
| `/api/push/dispatch` | o Postgres | `CRON_SECRET` |
| `/api/cron/cleanup` | o Postgres | `CRON_SECRET` |

## Anexo D: permissões do token

Nomes como aparecem no painel ao criar um token com âmbito.

| Permissão | Acesso | Fase |
|---|---|---|
| Organizations | leitura | 0 |
| Organization projects | leitura e escrita | 1 |
| Project settings | leitura e escrita | 1, 5 |
| Migrations | leitura e escrita | 2 |
| Database | leitura e escrita | 2, 3, 7, 8, 9 |
| API keys | leitura e escrita | 4 |
| API key secrets | leitura | 4 |
| Auth signing keys | leitura e escrita | 4 |
| Auth config | leitura e escrita | 5 |
| Data API config | leitura e escrita | 6 |
| Realtime config | leitura e escrita | 6 |
| Storage config | leitura e escrita | 6 |
| SSL enforcement | leitura e escrita | 6 |
| Network restrictions | leitura e escrita | 6 |
| Advisors | leitura | 9 |
| Connection pooling | leitura | 11 |
| Backups | leitura | 11 |
| Database config | leitura e escrita | só para trocar a palavra-passe da base |

Um `403` quer dizer que falta uma permissão. As escritas em `config/auth` pedem duas ao mesmo tempo: *Auth config* e *Project settings*.

## Fontes

Consultadas a 29-12-2026.

- [Especificação OpenAPI da Management API](https://api.supabase.com/api/v1-json) e [introdução, com os limites de pedidos](https://supabase.com/docs/reference/api/introduction)
- [Tokens de acesso e permissões](https://supabase.com/docs/guides/platform/personal-access-tokens)
- [Permissões da Data API e fim das automáticas](https://supabase.com/docs/guides/api/securing-your-api)
- [Chaves da API](https://supabase.com/docs/guides/api/api-keys) e [chaves de assinatura](https://supabase.com/docs/guides/auth/signing-keys)
- [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [modelos de e-mail](https://supabase.com/docs/guides/auth/auth-email-templates) e [limites da Auth](https://supabase.com/docs/guides/auth/rate-limits)
- [Endereços de regresso](https://supabase.com/docs/guides/auth/redirect-urls) e [apagar utilizadores](https://supabase.com/docs/guides/auth/managing-user-data)
- [Realtime: definições](https://supabase.com/docs/guides/realtime/settings) e [limites](https://supabase.com/docs/guides/realtime/limits)
- [Vault](https://supabase.com/docs/guides/database/vault), [Cron](https://supabase.com/docs/guides/cron/quickstart) e [pg_net](https://supabase.com/docs/guides/database/extensions/pg_net)
- [Restrições de rede](https://supabase.com/docs/guides/platform/network-restrictions)
- [Cópias de segurança](https://supabase.com/docs/guides/platform/backups) e [restauro com a CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
- [Suspensão de projetos gratuitos](https://supabase.com/docs/guides/platform/free-project-pausing), [planos e limites](https://supabase.com/docs/guides/platform/billing-on-supabase) e [preços](https://supabase.com/pricing)
- [Lei n.º 14/24, divisão político-administrativa de Angola](https://lex.ao/docs/assembleia-nacional/2024/lei-n-o-14-24-de-05-de-setembro/)
