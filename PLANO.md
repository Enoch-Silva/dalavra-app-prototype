# daLavra — plano de implementação

Marketplace agrícola local: o comprador encontra produtos, envia um pedido a cada produtor, paga diretamente ao produtor (Multicaixa Express ou dinheiro) e combina a entrega no chat do pedido.

Fonte: design «daLavra — MVP Mobile» (27 ecrãs mobile e 12 web, cada um em claro e escuro, e 3 logótipos) e as notas que lá estão.

## 0. Como usar com o Claude Code

1. Descomprime esta pasta e abre-a no IDE. O `CLAUDE.md` é lido automaticamente.
2. Lê a secção 8 e muda o que não concordares. São decisões que o design deixou em aberto.
3. Pede uma fase de cada vez, numa sessão nova: **«Lê o PLANO.md e implementa a Fase N. Mostra-me o plano da fase antes de escrever código.»**
4. No fim de cada fase, confirma os critérios «Pronto quando», faz commit e só depois avança.

```
CLAUDE.md                 regras permanentes para o Claude Code
PLANO.md                  este ficheiro
design/views/             PNG de cada ecrã a 2× (mobile/ e web/ em claro, mobile-escuro/ e web-escuro/, marca/)
design/html/              o mesmo ecrã em HTML, nas mesmas pastas: medidas, cores, textos e ícones SVG exatos
design/tokens.css         cores dos dois temas, prontas a usar
design/fotos/             fotografias usadas no design
design/marca/             símbolo em SVG e ícones da PWA já no tamanho certo
supabase/migrations/      esquema, funções, RLS, storage e tarefas
supabase/seed.sql         categorias e municípios que aparecem no design
supabase/tests/           teste dos fluxos do pedido
```

O HTML do design tem estilos inline e serve de referência. Não é código para copiar: transforma-se em componentes com Tailwind. As cores aparecem como `var(--…)`, com os nomes de `design/tokens.css`.

## 1. Âmbito do MVP

**Entra:** catálogo público com pesquisa e filtros; conta por e-mail; perfil de produtor; publicar produtos; cesta com vários produtores; pagar agora ou ao receber; chat por pedido com imagens; proposta de dia e hora; PWA instalável com avisos e modo sem rede; modo claro, escuro e automático.

**Fica de fora:** pagamento integrado, mensagens de áudio, app nativa, avaliações, mapas, comissões, painel de administração (usa-se o Supabase Studio). Play Store como TWA vem depois, sem reescrever nada.

## 2. Stack

| Camada | Escolha | Porquê |
|---|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript | Definido no design: um só código para web e telemóvel |
| Estilo | Tailwind CSS 4, Poppins via `next/font` | Tokens da secção 3 |
| Dados | Supabase: Postgres, Auth, Realtime, Storage | Definido no design (RLS, Realtime, pg_cron) |
| Dados no cliente | TanStack Query | Cache, atualização otimista do chat |
| Cesta | Zustand + `localStorage` | Funciona sem conta e sem rede |
| Formulários | React Hook Form + Zod | O mesmo esquema valida no cliente e no servidor |
| PWA | Serwist (`@serwist/turbopack`) | O Next 16 usa Turbopack por omissão |
| Fila sem rede | IndexedDB com `idb` | Mensagens do chat |
| Avisos | `web-push` com chaves VAPID | Sem custo por mensagem |
| Testes | Vitest, Playwright, PGlite | O teste do SQL corre sem Docker |

- Instala as versões que o `create-next-app@latest` escolher e a última estável do resto. Versões no npm a 24-12-2026: next 16.5, @supabase/ssr 0.12, serwist 9.6, tailwindcss 4.3, zod 4.6, web-push 4.0.
- No Next 16 o antigo `middleware.ts` chama-se **`proxy.ts`**, e `params`, `searchParams` e `cookies()` são assíncronos. Confirma na documentação atual antes de escrever código de Next, Serwist ou `@supabase/ssr`: mudam depressa.

### Custos a controlar
- **Imagens:** gerar no telemóvel duas versões WebP, 400 px (catálogo) e 1200 px (detalhe). Servir com `<img>` ou `next/image` com `unoptimized`. Assim não se paga transformação de imagens.
- **E-mail:** o envio de origem do Supabase é só para testes. Configurar um SMTP próprio com plano gratuito antes do lançamento.
- **Alojamento:** confirmar os termos antes de escolher. Tanto quanto sei, o plano gratuito da Vercel não permite uso comercial e o do Supabase suspende projetos sem atividade. Por isso as tarefas agendadas estão no Postgres e não no alojamento: a app pode mudar de casa.

## 3. Sistema visual

Logótipo: **opção A, Rebento**. Fonte: **Poppins** 400, 500, 600, 700. Todos os ecrãs existem em **claro e escuro**.

### O que dá identidade
Fazer estas peças uma vez e reutilizar:

- **Etiqueta de preço** (`PriceTag`): sobre a fotografia, com ponta e furo, como numa banca. Fica clara nos dois temas.
- **Talão** (`Ticket`): o que é pagamento (número e referência MCX, valor a pagar ou a receber). Verde-escuro com picotado.
- **Barra escura** (`BottomNav`, `TopNav`, menu do produtor, caixa de mensagem): o item ativo é uma pílula `sprout`.
- **Sulcos** (`Furrows`): as linhas do logótipo ampliadas, só em momentos de marca (faixa «Quero vender»). Não espalhar.

As fotografias mandam: grandes, sem véus nem gradientes por cima, e iguais no modo escuro.

### Cores
`design/tokens.css` tem os dois temas prontos a usar em `app/globals.css`.

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `bg` | #F5F8F3 | #0F160C | Fundo da página |
| `surface` | #FFFFFF | #182214 | Cartões e campos |
| `fill` | #E8EFE3 | #232F1E | Botões secundários, fundo dos seletores |
| `seg` | #FFFFFF | #3A4B31 | Opção escolhida num seletor |
| `ink`, `ink2`, `ink3` | #141E11 #3C4B36 #55654E | #EEF4EB #C6D2C0 #9CAB94 | Texto principal, secundário e de apoio |
| `line` | #DCE5D6 | #2D3B27 | Separadores e contorno de campos |
| `primary`, `on-primary` | #006E01 #FFFFFF | #1C821F #FFFFFF | Botões principais, mensagens enviadas |
| `link` | #005F00 | #7FE27F | Ligações e texto verde |
| `sprout`, `on-sprout` | #13EC13 #0A2B0A | #13EC13 #0A2B0A | Item ativo na barra escura, contadores, ação dentro do talão. Nunca texto em fundo claro |
| `bar`, `bar-ink` | #141E11 #C6D2C0 | #24311F #BFCCB8 | Barra escura e o seu texto |
| `bar-fill`, `bar-text` | #2A3725 #FFFFFF | #354530 #FFFFFF | Caixas dentro da barra escura |
| `tag`, `tag-ink`, `tag-hole` | #FFFFFF #141E11 #A9BBA1 | #F1F6EE #141E11 #8FA386 | Etiqueta de preço |
| `ticket`, `ticket-ink`, `ticket-ink2` | #0E4A12 #FFFFFF #C4E5BD | #12390F #FFFFFF #BADDB3 | Talão: fundo e textos |
| `ticket-fill`, `ticket-line` | #1C5B1F #4C8A4C | #1D4A19 #43783E | Talão: botões e picotado |
| `warn-bg`, `warn-ink` | #FFEDB8 #5C4200 | #3D3108 #FFD96B | Pendente e avisos |
| `ok-bg`, `ok-ink` | #D5F4CB #004D00 | #17391A #9EE89E | Pago, Aceite |
| `info-bg`, `info-ink` | #DFE8FF #1B357E | #1B294C #BCCEFF | Combinado |
| `done-bg`, `done-ink` | #006E01 #FFFFFF | #13EC13 #0A2B0A | Entregue |
| `bad-bg`, `bad-ink` | #FFDAD6 #8C0009 | #491B17 #FFB4AB | Cancelado e ações destrutivas |

Fora dos tokens há só: o logótipo (`#006E01`, `#13EC13`, branco), os avatares de iniciais (`#3C4B36`, `#7A4A50`, `#1B357E` ou `ticket`, com texto branco), o véu das folhas inferiores (`rgba(6, 12, 4, 0.56)`) e a opção escolhida dentro do talão (branco com `#141E11`).

O texto dos ecrãs do design passa o contraste AA nos dois temas. Manter assim.

### Modo claro e escuro
- Três valores: `claro`, `escuro` e `auto`. Por omissão `auto`, que segue o telemóvel.
- A escolha fica em `localStorage` (`tema`), por aparelho. Um script curto no `<head>` põe `data-tema` no `<html>` antes de pintar (`<html suppressHydrationWarning>`). Não usar cookie: as páginas guardadas pelo service worker viriam com o tema antigo, e ler cookies no layout tornava todas as páginas dinâmicas.

```ts
// src/lib/theme.ts — corre no <head>, antes de pintar
export const themeScript = `(function(){var t;try{t=localStorage.getItem('tema')}catch(e){}document.documentElement.dataset.tema=(t==='claro'||t==='escuro')?t:'auto'})()`
```

- O `auto` é resolvido no CSS com `prefers-color-scheme`: o JavaScript não precisa de ouvir o sistema.
- Os componentes usam só os tokens (`bg-surface`, `text-ink3`). **Sem `dark:` e sem cores fixas novas.**
- `theme-color`: duas entradas em `viewport.themeColor` por `prefers-color-scheme` (`#F5F8F3` e `#0F160C`). Com o tema forçado, atualizar o conteúdo das duas por JavaScript.
- Onde se muda: **Perfil → Aparência** (Claro, Escuro, Auto), no mobile e no web. No cabeçalho web, o botão sol/lua passa para o contrário do que está visível e fixa a escolha.

### Forma e tamanhos
- **Raios:** botões `16px`; botões de ícone, chips e campos `14px`; seletores `16px` por fora e `12px` por dentro; cartões `22–26px`; fotografias `18px`; talão `22px`; barra de navegação `26px` (itens `20px`); folhas inferiores `30px 30px 0 0`; estados `8px` (não são pílulas); balões `22px` com um canto de `6px`; interruptores e contadores redondos.
- **Tamanhos de letra:** 11 a 15 px no corpo, 20 a 22 nos títulos de secção, 29 a 40 nos valores e títulos grandes. Os campos de formulário usam **16 px no telemóvel**, mesmo onde o design tem 14: abaixo disso o Safari do iPhone faz zoom ao tocar.
- **Alvos de toque:** mínimo 44 × 44 px. O seletor de quantidade da cesta mede 36 px: alargar a área de toque sem mudar o desenho.
- **Foco:** contorno de 3 px em `--ring`: `primary` no claro; `sprout` no escuro e sobre o talão ou a barra escura (classe `on-dark`).
- **Largura:** conteúdo até 1200 px, uma só base responsiva. Abaixo de 1024 px usam-se os ecrãs mobile (navegação inferior, folhas); a partir daí os web (cabeçalho com pesquisa, colunas).
- **Ícones:** SVG de traço do design. Usar `lucide-react` onde houver igual e copiar do HTML os que não houver.

### Componentes base (Fase 1)
`Button` (primary, sprout, soft, ghost, text, danger), `IconButton`, `Field`, `PasswordField`, `PhoneField` (+244), `Select`, `Switch`, `RadioCard`, `Chip`, `SegmentedControl`, `StatusBadge`, `QtyStepper`, `PriceTag`, `Ticket`, `CopyRow`, `ProductCard`, `Avatar`, `Card`, `Notice`, `BottomSheet` (no web é diálogo), `ConfirmDialog`, `EmptyState`, `Skeleton`, `Toast`, `BottomNav`, `TopNav`, `ThemeSwitcher`, `ThemeToggle`, `OrderTimeline`, `BuyerShell`, `ProducerShell`, `Logo`, `Furrows`.

## 4. Ecrãs e rotas

Uma rota serve os dois tamanhos e os dois temas. Os ficheiros estão em `design/views/…png` e `design/html/…html`: em claro nas pastas `mobile/` e `web/`, em escuro nas pastas `mobile-escuro/` e `web-escuro/`, com o mesmo nome. Os números das tabelas valem para os dois.

### Comprador
| Rota | Mobile | Web | Notas |
|---|---|---|---|
| `/` | `01` | `w01` | Filtros na URL (`?q=&categoria=&municipio=&min=&max=&entrega=1&ordem=`). No mobile abrem em folha |
| `/produto/[id]` | `02` | `w02` | Botão fixo em baixo no mobile |
| `/cesta` | `03` | `w03` | Um cartão por produtor; opções de receção e pagamento em cada um |
| `/pedidos/enviados/[checkoutId]` | `04` | faixa verde em `w04` | No web vai para `/pedidos` com a faixa |
| `/pedidos` | `05` | `w04` (coluna esquerda) | |
| `/pedidos/[ref]` | `14`, `15`, `19`, `20`, `21` | `w04`, `w11` | Um só ecrã; o topo muda com o estado (secção 6) |
| `/entrar`, `/criar-conta` | `06`, `07` | `w05` | |
| `/perfil` | `08` | `w06` | |
| `/perfil/moradas` | `17` | `w06` | Com `?produtor=` valida a zona e volta à cesta |

### Produtor
| Rota | Mobile | Web | Notas |
|---|---|---|---|
| `/vender` | `09` | `w06` (secção Vender) | Também serve para editar o perfil |
| `/painel` | `10` | `w07` | |
| `/painel/pedidos` | — | — | Lista completa; não desenhada (secção 9) |
| `/painel/pedidos/[ref]` | `11`, `16`, `18`, `22` | `w08`, `w12` | Mobile: detalhe e chat em separadores. Web: lado a lado |
| `/painel/produtos` | `12` | `w09` | |
| `/painel/produtos/novo`, `/painel/produtos/[id]` | `13` | `w10` | Mesmo formulário |

### PWA
`23` instalar Android · `24` instalar iPhone · `25` ativar avisos · `26` catálogo sem rede · `27` chat sem rede.

## 5. Dados

O esquema completo está em `supabase/migrations/`. Segue as notas do design, com estas diferenças:

| No design | No esquema | Porquê |
|---|---|---|
| `producers.mcx_phone` | tabela `producer_payment` | A RLS filtra linhas, não colunas. Dentro de `producers`, o número ficaria público |
| `producers.delivery_municipalities[]` | tabela `producer_delivery_zones` | Integridade com `municipalities` e filtro simples |
| `orders.address_id` | também `place_text` e `place_reference` | Editar a morada depois não pode mudar um pedido já feito |
| pg_cron apaga as imagens | pg_cron chama `/api/cron/cleanup` | Apagar linhas de `storage.objects` por SQL não apaga os ficheiros |
| — | `orders.checkout_id` | Agrupa a cesta e impede pedidos repetidos com rede fraca |
| — | `order_messages.id` gerado no cliente | Reenviar a fila não duplica mensagens |

### Funções (única forma de mudar um pedido)
| Função | Quem | Botão no design |
|---|---|---|
| `create_orders(checkout, orders)` | comprador | Enviar N pedidos |
| `mark_order_paid(order)` | produtor | Marcar como pago |
| `propose_delivery(order, date, window, note)` | produtor primeiro, depois ambos | Enviar proposta / Sugerir outra |
| `accept_proposal(proposal)` | a outra parte | Aceitar |
| `set_pay_method(order, method)` | comprador | Dinheiro / Multicaixa Express |
| `confirm_received(order)` | comprador | Recebi os produtos |
| `complete_on_delivery(order)` | produtor | Recebi o pagamento e entreguei |
| `cancel_order(order, reason, no_show)` | ambos / produtor | Cancelar pedido / O cliente não apareceu |
| `mark_messages_read(order)` | ambos | — |
| `get_order_contact(order)` | ambos | WhatsApp da outra parte, ou `null` |

As funções devolvem códigos estáveis em `error.message`; em alguns, `error.details` traz o id do produto. Mapear em `lib/errors.ts`:

| Código | Mensagem |
|---|---|
| `PRICE_CHANGED` | O preço de {produto} mudou. Reveja a cesta antes de enviar. |
| `OUT_OF_STOCK` | Já não há {produto} nessa quantidade. |
| `PRODUCT_UNAVAILABLE`, `PRODUCER_UNAVAILABLE` | {produto} deixou de estar disponível. |
| `PRODUCT_NOT_DELIVERABLE` | {produto} só pode ser levantado no local. |
| `DELIVERY_UNAVAILABLE`, `PICKUP_UNAVAILABLE` | O produtor mudou as opções de entrega. Escolha outra vez. |
| `ADDRESS_REQUIRED`, `ADDRESS_OUT_OF_ZONE` | Escolha uma morada dentro da zona de entrega. |
| `PROFILE_INCOMPLETE` | Complete o nome e o telemóvel para enviar o pedido. |
| `OWN_PRODUCT` | Não pode comprar os seus próprios produtos. |
| `PROOF_ALREADY_SENT` | Já enviou o comprovativo. Fale com o produtor no chat. |
| `DATE_IN_PAST` | Escolha hoje ou outro dia. |
| `INVALID_STATE` | O pedido mudou entretanto. (recarregar os dados) |

**O que foi testado:** as migrações e 51 verificações (fluxos completos, permissões, stock, reenvio) passam num Postgres em memória, com imitações do que o Supabase já traz. As políticas do Storage, o Realtime e as tarefas agendadas só foram verificados na sintaxe: confirmar num projeto Supabase real na Fase 2.

## 6. Regras do pedido

```
                 mark_order_paid        proposta aceite        confirm_received
Pagar agora:  Pendente ───────────▶ Pago ─────────▶ Pago + entrega combinada ─────▶ Entregue
Ao receber:   Pendente ───── proposta aceite ─────▶ Combinado ─ complete_on_delivery ▶ Entregue
Sem pagamento registado, Pendente e Combinado podem passar a Cancelado (repõe o stock)
```

Etiqueta (`lib/order-status.ts`), por esta ordem: 1) `cancelled` → **Cancelado**; 2) `delivered` → **Entregue**; 3) `payment_status = paid` → **Pago**; 4) `confirmed` → **Combinado**; 5) resto → **Pendente**.
Cores: Pendente `warn`, Pago `ok`, Combinado `info`, Entregue `done`, Cancelado `bad` com o total riscado.

### Topo de `/pedidos/[ref]` (comprador)
| Condição | Mostra | View |
|---|---|---|
| Pagar agora, por pagar | Talão: valor, número MCX, referência, copiar | `14` |
| … e comprovativo enviado | O mesmo, com o aviso «A aguardar que o produtor confirme» | `14` |
| Pago, sem proposta aceite | Faixa verde «Falta combinar o dia» | `19` |
| Pago e combinado | Cartão da entrega, WhatsApp, Recebi os produtos | `20` |
| Ao receber, pendente | Valor fixo e «O produtor propõe o dia no chat» | `04` (cartão TD-1043) |
| Ao receber, combinado | Talão, «Vou pagar com», Recebi os produtos | `21` |

### Topo de `/painel/pedidos/[ref]` (produtor)
| Condição | Mostra | View |
|---|---|---|
| Pagar agora, por pagar | Pedido e «Marcar como pago» | `11`, `16`, `w08` |
| Pago, ou ao receber e pendente | «Propor entrega» ou «Propor levantamento» | `18`, `w12` |
| Ao receber, combinado | Valor a receber, duas confirmações, «Recebi o pagamento e entreguei» | `22` |

Outras regras:
- **Preço fixo:** itens, taxa e total ficam copiados no pedido.
- **Entrega ao domicílio** só se todos os produtos daquele produtor a permitirem e a morada estiver na zona. Se um não permitir, desativar a opção e dizer qual é.
- **O comprovativo não prova o pagamento.** Manter o aviso do design junto de «Marcar como pago».
- **«O cliente não apareceu»** só a partir do dia combinado.
- **WhatsApp dentro do pedido** só com Pago ou Combinado: usar `get_order_contact`.
- **Textos** variam com `fulfillment`: entrega/levantamento, «na quinta», «Proposta de levantamento».

## 7. Fases

### Fase 0 — Projeto
- [x] Criar a app com `create-next-app` numa pasta temporária (TypeScript, Tailwind, ESLint, App Router, `src/`) e mover para aqui sem apagar `CLAUDE.md`, `PLANO.md`, `design/` e `supabase/`
- [x] Scripts `typecheck`, `lint`, `test`, `test:db` (`node supabase/tests/flows.test.mjs`, com `@electric-sql/pglite`), `test:e2e`, `db:types`
- [x] `.env.example` com as variáveis da secção 10, validadas com Zod no arranque
- [x] Clientes Supabase de browser, servidor e `proxy.ts` com `@supabase/ssr`; `lib/supabase/admin.ts` com `import "server-only"`
- [ ] CI no GitHub Actions com typecheck, lint, testes e build

```
src/app/(comprador)/…   (auth)/…   (produtor)/painel/…   api/…
src/components/ui/      componentes base
src/features/           catalogo · cesta · pedidos · chat · produtor · conta · pwa
src/lib/                supabase · errors · format · order-status · dates · images
```

**Pronto quando:** `npm run build` e `npm run test:db` passam e a CI está verde.

### Fase 1 — Sistema visual
- [x] `design/tokens.css` no `globals.css`, Poppins e os componentes base da secção 3
- [x] Tema claro, escuro e auto (secção 3), com `ThemeSwitcher` e `ThemeToggle`
- [x] `BuyerShell` e `ProducerShell` com navegação inferior (mobile) e cabeçalho ou menu lateral (web)
- [x] `formatKz`, `formatUnit`, datas em pt e Africa/Luanda («Sábado, 21 nov»)
- [x] Página `/dev/ui` com todos os componentes e estados, nos dois temas, só em desenvolvimento

**Views:** `01`, `08`, `10`, `w01`, `w07` (claro e escuro), `marca/logo-a-rebento-ESCOLHIDA`.
**Pronto quando:** `/dev/ui` corresponde às views nos dois temas; a escolha mantém-se depois de recarregar, sem piscar; em Auto, mudar o tema do telemóvel muda a app; tudo se usa por teclado e o foco é visível.

### Fase 2 — Base de dados
- [ ] Criar um projeto Supabase de desenvolvimento e aplicar as migrações e o seed
- [x] Copiar as fotos das categorias para `public/categorias/`: `tomate`→`legumes`, `banana`→`frutas`, `verduras-couve`→`verduras`, `ovos`→`ovos`, `morango`→`frutos-vermelhos`
- [ ] Gerar os tipos TypeScript
- [x] Script de dados de demonstração (4 produtores, 10 produtos com `design/fotos/`), só para desenvolvimento
- [ ] Confirmar no projeto real: um terceiro não lê nem envia para `order-images`, e não recebe eventos Realtime de pedidos alheios
- [ ] Correr os avisos de segurança do Supabase (Advisors) e tratar o que aparecer

**Pronto quando:** as confirmações acima têm teste automático e nenhum Advisor de segurança fica por explicar.

### Fase 3 — Conta
- [x] Criar conta (nome, telemóvel, termos em `user_metadata`: `full_name`, `phone`, `terms`), confirmação por e-mail, entrar, sair, recuperar palavra-passe
- [x] Rotas protegidas em `proxy.ts` e verificadas de novo no servidor; depois de entrar, voltar a `?next=` (só caminhos internos)
- [x] Perfil (com o bloco «Aparência») e moradas (criar, editar, apagar, tornar padrão)
- [ ] SMTP próprio e modelos de e-mail em português

**Views:** `06`, `07`, `08`, `17`, `w05`, `w06`.
**Pronto quando:** uma conta nova percorre criar → confirmar → entrar → adicionar morada, e um visitante vê o catálogo sem conta.

### Fase 4 — Produtor e produtos
- [x] `/vender`: criar e editar `producers`, `producer_payment` e zonas
- [x] Formulário de produto com até 4 fotos: comprimir no telemóvel, ordenar, a primeira é a principal
- [x] Lista com interruptor de disponibilidade (otimista) e «Esgotado» quando o stock é 0
- [x] Pré-visualização no web
- [x] Impedir publicar um produto que não se possa nem levantar nem entregar

**Views:** `09`, `12`, `13`, `w06`, `w09`, `w10`.
**Pronto quando:** se publica um produto com 3 fotos numa ligação «Slow 4G» e cada foto enviada tem no máximo 300 KB.

### Fase 5 — Catálogo
- [x] Início no servidor, com filtros na URL, ordenação e «Ver mais» por cursor (`created_at`, `id`)
- [x] Pesquisa sem acentos em `search_text`; retirar os acentos também ao texto pesquisado
- [x] Detalhe com galeria, stock, entrega, pagamento e outros produtos do produtor
- [x] Metadados e imagem de partilha para o WhatsApp
- [x] Estados: a carregar, sem resultados, erro

**Views:** `01`, `02`, `w01`, `w02`.
**Pronto quando:** «brocolos» encontra «Brócolos», um filtro partilhado por ligação abre igual, e o Lighthouse mobile dá 90 ou mais em Performance e Acessibilidade, nos dois temas.

### Fase 6 — Cesta e pedidos
- [x] Cesta local agrupada por produtor, revalidada ao abrir (preço, stock, disponibilidade)
- [x] Receção e pagamento por produtor, com a escolha de morada
- [x] Envio com `create_orders`. O `checkout_id` nasce ao tocar em «Enviar» e **repete-se nas novas tentativas**; só muda depois do sucesso ou se a cesta mudar
- [x] Sem sessão: entrar e voltar à cesta intacta
- [x] Ecrã «Pedidos enviados», lista de pedidos, «Repetir pedido» (com os preços atuais)

**Views:** `03`, `04`, `05`, `17`, `w03`, `w04`.
**Pronto quando:** dois toques rápidos ou uma rede que cai a meio criam cada pedido uma só vez, e todos os códigos da secção 5 mostram a sua mensagem.

### Fase 7 — Chat e pagamento
- [x] Conversa com `postgres_changes` filtrado por `order_id`. Ao voltar à app ou à rede, ir buscar o que falta desde a última mensagem
- [x] Envio otimista com `id` do cliente; se já existir (erro `23505`), contar como enviada
- [x] Imagens: comprimir para cerca de 240 KB em WebP, enviar para `order-images/{order_id}/{uuid}.webp`, mostrar com URL assinada
- [x] Comprovativo com interruptor e aviso de privacidade; copiar número e referência
- [x] Produtor: «Marcar como pago», com confirmação do valor e da referência
- [x] «Visto» com `mark_messages_read`, contagem de não lidas, menu ⋮ com «Cancelar pedido»

**Views:** `11`, `14`, `15`, `16`, `w04`, `w08`.
**Pronto quando:** duas sessões trocam mensagens em direto, o comprovativo muda o painel do produtor, e uma terceira conta não consegue abrir o pedido nem a imagem.

### Fase 8 — Entrega e fecho
- [x] Folha «Propor entrega»: três dias rápidos, «Outro dia», quatro horários, nota
- [x] Cartão da proposta no chat: aberta, aceite, substituída; «Sugerir outra» reutiliza a folha
- [x] Entrega combinada, WhatsApp com texto pronto, «Vou pagar com»
- [x] «Recebi os produtos», «Recebi o pagamento e entreguei», «O cliente não apareceu»
- [x] «Houve um problema» grava em `order_issues` e mostra o contacto do produtor

**Views:** `18`–`22`, `w11`, `w12`.
**Pronto quando:** há testes Playwright, com duas contas, dos dois percursos da secção 6 até Entregue e de um cancelamento que repõe o stock.

### Fase 9 — Painel do produtor
- [x] Indicadores de `producer_dashboard` e contagem de produtos ativos
- [x] Pedidos em curso, pagos recentemente e lista completa com filtros
- [x] Alternar entre modo comprador e produtor

**Views:** `10`, `w07`.
**Pronto quando:** os números batem certo com os pedidos da demonstração depois de cada mudança de estado.

### Fase 10 — PWA, avisos e sem rede
- [ ] `app/manifest.ts`: nome daLavra, `standalone`, `theme_color` e `background_color` `#F5F8F3`, ícones de `design/marca/`. Tanto quanto sei, o manifest não tem variante escura, por isso o ecrã de arranque fica claro
- [ ] Confirmar que as páginas sem rede abrem no tema escolhido
- [ ] Service worker com Serwist: páginas do catálogo em *network-first* com limite de 3 s; fotos em *cache-first*, até 80. **Nunca guardar em cache** respostas com sessão, `/painel`, `/api` nem URLs assinadas
- [x] «Vistos recentemente» e hora dos dados guardados; «Foto não guardada»
- [x] Fila do chat em IndexedDB, por ordem, enviada nos eventos `online` e `visibilitychange`. Não depender de Background Sync: o iPhone não o tem
- [ ] Limpar fila, cache privada e subscrição push ao terminar sessão
- [ ] Instalar: a partir da 2.ª visita ou depois do primeiro pedido. Android com `beforeinstallprompt`; iPhone com os três passos
- [ ] Avisos: pedir só depois de um pedido enviado e após o toque em «Ativar avisos». No iPhone, só com a app no ecrã principal
- [ ] `/api/push/subscribe`: verificar a sessão e gravar com o cliente de serviço, para um telemóvel que muda de conta passar para o novo dono
- [ ] `/api/push/dispatch` (protegida por `CRON_SECRET`): reclamar com `update … set sent_at = now() where sent_at is null` e devolver as linhas, enviar com `tag` = referência do pedido, apagar subscrições que respondam 404 ou 410
- [ ] Ligar e desligar avisos no Perfil
- [ ] Criar `app_url` e `cron_secret` no Vault do Supabase

**Views:** `23`–`27`.
**Pronto quando:** foi testado num Android e num iPhone reais: instalar, receber um aviso com a app fechada, escrever em modo de avião e ver a mensagem seguir uma única vez.

### Fase 11 — Lançamento
- [ ] `/api/cron/cleanup`: apagar as imagens dos pedidos pagos ou cancelados há mais de 30 dias pela API do Storage; pôr `image_path` a `null` e mostrar «Imagem apagada»
- [ ] Termos, Privacidade e Ajuda, com textos revistos por ti
- [ ] Apagar conta (anonimizar quem tem pedidos) e limites de tentativas nas contas
- [ ] Cabeçalhos de segurança (CSP com o hash do script do tema, `frame-ancestors`), registo de erros sem números de telefone nem mensagens
- [ ] Lista oficial de municípios; projeto Supabase de produção separado; cópia de segurança e teste de restauro
- [ ] Teste piloto com 2 ou 3 produtores reais

**Pronto quando:** um pedido real é feito, pago, entregue e fechado por pessoas fora do projeto.

## 8. Decisões a confirmar

O plano já segue a coluna «Assumido». Se mudares alguma, altera-a aqui antes da fase indicada.

| # | Questão | Assumido | Fase |
|---|---|---|---|
| 1 | **WhatsApp na página do produto.** Os ecrãs `02` e `w02` mostram-no a todos; a nota de entregas diz «visível a partir de Pago ou Combinado» | Fica público na página do produto, como desenhado. Dentro do pedido, só com Pago ou Combinado. Se for para esconder sempre, tirar `whatsapp_phone` de `producers` | 2 |
| 2 | Quando se desconta o stock? | Ao enviar o pedido; cancelar repõe | 6 |
| 3 | Pedidos por pagar expiram? | Não. O produtor cancela à mão, e até lá o stock fica reservado | 6 |
| 4 | Pode cancelar-se um pedido já pago? | Não na app: usa-se «Houve um problema» e resolve-se com o produtor, porque a devolução é feita fora | 7 |
| 5 | O cliente pode cancelar depois do comprovativo? | Não, tem de falar com o produtor | 7 |
| 6 | O cliente toca em «Recebi» mas o produtor ainda não registou o dinheiro | Fica Entregue e por pagar; continua em «A receber» até o produtor confirmar | 8 |
| 7 | O cliente pagou antes e nunca toca em «Recebi» | Fica em Pago. Avaliar fecho automático depois do piloto | 8 |
| 8 | Quantidades com casas decimais (1,5 kg)? | Não, só inteiros | 2 |
| 9 | Tema por omissão | Auto: segue o telemóvel | 1 |
| 10 | A escolha do tema acompanha a conta? | Não, fica no aparelho | 1 |
| 11 | Visitante sem conta, no mobile, pode mudar o tema? | Não: segue o telemóvel. O seletor está no Perfil, com sessão | 1 |

## 9. O que falta ou não bate certo no design

**Já corrigido no design atual:** as caixas de `09` cabem no ecrã; os filtros de pedidos são iguais em `05` e `w04` (com «Combinado»); o TD-1031 aparece sempre como Entregue; o painel web diz 1 pedido à espera, como o indicador; `13` mostra o levantamento conforme o perfil.

**A ter em conta**
- Categorias: o catálogo tem «Frutos vermelhos» e o formulário tem «Grãos». O seed junta as duas listas.
- Os dados de exemplo do catálogo mostram produtores de Catete e de Icolo e Bengo numa lista de Luanda. Na app o filtro aplica-se a sério.
- `w07`: assumir que o selo «2» no menu conta os pedidos em curso; a frase do topo conta só os `to_confirm`.
- Início web: a pedido, o hero passou a ter a fotografia a encher o ecrã, com os textos por cima, à esquerda. Passa por cinco fotografias, uma a cada 7 segundos, cada uma com o seu título, parágrafo e a sua animação de entrada (`WebHero`); os cinco textos são novos, a pedido, com palavras de Angola (lavra, praça, funge de sábado) em vez de «hortas e quintas». Fica parado na primeira com «reduzir movimento» ou poupança de dados. Por cima do rodapé (páginas do comprador) há uma faixa com outra fotografia. Fotos e licenças em `docs/fotos.md`. Difere de propósito de `w01`.
- Cabeçalho web: a pedido, passou a uma barra clara a toda a largura, fixa no topo (`WebBar`), igual para comprador e produtor. A pesquisa saiu do cabeçalho e fica por cima dos produtos (`CatalogSearch`). O avatar da própria conta é redondo, e «Entrar» tem a mesma forma e é o único botão cheio da barra; a cesta e «Modo comprador» são ligações leves, separadas da conta por um traço. O rodapé web tem fundo `ticket`, três notas de como funciona e quatro colunas de ligações. Difere de propósito do topo dos PNG `web/` e `web-escuro/`.
- O seletor de aparência mostra «Claro» ou «Escuro» conforme a vista. Na app o valor inicial é «Auto».

**Ecrãs por desenhar.** Construir com os componentes existentes, nos dois temas, e mostrar-te antes de fechar a fase:
- Recuperar palavra-passe e «Confirme o seu e-mail» (Fase 3)
- Formulário de morada (Fase 3)
- Editar produto e apagar (Fase 4)
- Página do produtor, destino de «Ver todos» (Fase 5)
- Folha de filtros no mobile, sem resultados, cesta vazia, sem pedidos (Fases 5 e 6)
- Ampliar imagem, confirmar cancelamento (Fase 7)
- «Sugerir outra», «Outro dia», «Houve um problema» (Fase 8)
- Versão web de `20`, `21` e `22` (Fase 8)
- Lista completa de pedidos do produtor (Fase 9)
- Interruptor de avisos no Perfil (Fase 10)
- Ajuda, Termos, Privacidade, 404 e erro (Fase 11)

Nomes, preços e telefones do design são exemplos. Não usar em produção.

## 10. Variáveis de ambiente

```
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_VAPID_PUBLIC_KEY=
SUPABASE_SECRET_KEY=        # só no servidor
VAPID_PRIVATE_KEY=          # só no servidor
VAPID_SUBJECT=mailto:
CRON_SECRET=                # igual ao cron_secret do Vault
```

## 11. Testes que contam

| Nível | O que cobre |
|---|---|
| SQL (`test:db`) | Estados, permissões, stock, reenvio. Acrescentar um caso por cada regra nova |
| Unidade | `formatKz`, etiqueta do estado, datas, fila sem rede, cesta, escolha do tema |
| Integração | RLS, Storage e Realtime num projeto Supabase de teste |
| Ponta a ponta | Pagar agora, pagar ao receber, cancelar; a 390 e a 1440 px |
| Visual | Ecrãs principais em claro e escuro, a 390 e a 1440 px; contraste com axe |
| Manual | iPhone e Android reais: instalar, avisos, câmara, modo de avião |
