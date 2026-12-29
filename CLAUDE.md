# daLavra

Marketplace agrícola local em Angola. PWA em Next.js (App Router) + Supabase. Interface em português europeu/angolano.

**Lê `PLANO.md` antes de começar uma fase.** Trabalha uma fase de cada vez e marca as caixas no plano à medida que terminas.

## Regras que não se quebram
- **O design manda.** Antes de fazer um ecrã, abre o PNG em `design/views/` e o HTML em `design/html/` com o mesmo nome, em claro (`mobile/`, `web/`) e em escuro (`mobile-escuro/`, `web-escuro/`). Medidas, cores e textos vêm do HTML. Não inventes texto nem ecrãs; o que falta está na secção 9 do plano.
- **Claro e escuro sempre.** Só os tokens de `design/tokens.css`; sem classes `dark:` nem cores fixas novas.
- **Estados do pedido só mudam pelas funções SQL** (`create_orders`, `mark_order_paid`, …). Nunca `update` a `orders` a partir da app.
- **A chave de serviço do Supabase só existe no servidor**, nas rotas `/api/push/*` e `/api/cron/*`. Todo o resto usa a sessão do utilizador e a RLS.
- **Dinheiro é `int` em kwanzas.** Mostrar com `formatKz()` → `1.500 Kz`. Nunca `float`.
- **Datas** em `Africa/Luanda`.
- **Não guardar dados de cartão nem de transações.** O pagamento acontece fora da app.
- **Poupar custos e dados móveis:** comprimir imagens no telemóvel, sem serviços pagos novos sem perguntar.
- Migrações já aplicadas não se editam: cria-se outra.

## Antes de dizer que uma fase está pronta
`npm run typecheck && npm run lint && npm test && npm run build`, e comparar cada ecrã com o PNG a 390 px e a 1440 px, nos dois temas.
