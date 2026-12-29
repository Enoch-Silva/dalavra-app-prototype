# daLavra

Marketplace agrícola local em Angola: o comprador encontra produtos, envia um pedido a cada produtor,
paga diretamente ao produtor (Multicaixa Express ou dinheiro) e combina a entrega no chat do pedido.

PWA em Next.js 16 (App Router, Cache Components) + Supabase (Postgres, Auth, Realtime, Storage).

- `PLANO.md`: plano de implementação por fases, decisões e regras do pedido.
- `CLAUDE.md`: regras permanentes (o design manda; estados do pedido só pelas funções SQL; dinheiro em kwanzas inteiros…).
- `design/`: ecrãs (PNG e HTML), fotos e marca.
- `supabase/`: migrações, seed e testes SQL.
- `docs/`: configuração do Supabase, e-mail, PWA e avisos.

## Começar

```sh
cp .env.example .env.local   # preencher (ver docs/supabase.md)
npm install
npm run dev                  # http://localhost:3000
```

### Sem Supabase

```sh
npm run dev:demo             # http://localhost:3000, com dados estáticos
```

Arranca a app com um Supabase de imitação no próprio computador (`scripts/demo-server.mjs`): as migrações reais
num Postgres em memória e os dados de `scripts/demo-data.mjs`. Não precisa de `.env.local`. Tudo funciona (entrar,
encomendar, chat, propostas), mas volta ao início quando se reinicia. A palavra-passe de todas as contas é
`daLavra-demo-2026`:

- Comprador: `ana.domingos@dalavra.test`
- Produtor: `quinta.nova@dalavra.test` (e `horta.manuel@`, `granja.sol@`, `fazenda.bengo@`, `roca.boaterra@`, `lavra.rosa@`)

### Com Supabase

Sem `.env.local` preenchido, `npm run dev` não arranca: as variáveis são validadas com Zod (`src/lib/env.ts`, `src/lib/env.server.ts`).

## Scripts

| Script | O que faz |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run dev:demo` | A app com dados estáticos, sem projeto Supabase |
| `npm run typecheck` | Tipos das rotas (`next typegen`) + `tsc` |
| `npm run lint` | ESLint |
| `npm test` | Testes de unidade (Vitest) |
| `npm run test:db` | Migrações e fluxos do pedido num Postgres em memória (PGlite), sem Docker |
| `npm run test:integration` | RLS, Storage e Realtime num projeto Supabase de teste (`.env.test.local`) |
| `npm run test:e2e` | Playwright, a 390 e 1440 px, com os dados de `dev:demo` (ver `e2e/README.md`) |
| `npm run db:types` | Tipos TypeScript a partir do projeto Supabase |
| `npm run seed:demo` | Dados de demonstração (só desenvolvimento) |

`/dev/ui` mostra todos os componentes base (só em desenvolvimento).

## Estrutura

```
src/app/(comprador)/…   catálogo, produto, cesta, pedidos, perfil, vender
src/app/(auth)/…        entrar, criar conta, recuperar palavra-passe
src/app/(produtor)/painel/…   painel, pedidos e produtos do produtor
src/app/api/…           push e tarefas agendadas (únicas rotas com a chave de serviço)
src/components/ui/      componentes base
src/components/shell/   cabeçalhos, navegação e rodapé
src/features/           catalogo · cesta · pedidos · chat · produtor · conta · pwa
src/lib/                supabase · errors · format · order-status · dates · images
```
