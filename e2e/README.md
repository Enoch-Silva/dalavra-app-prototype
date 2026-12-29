# Testes ponta a ponta

```sh
npx playwright install chromium webkit   # uma vez
npm run test:e2e
```

Não precisam de projeto Supabase: arrancam `npm run dev:demo`, com os dados de `scripts/demo-data.mjs`. Se já
houver uma app em `localhost:3000`, usam-na; tem de ser a de demonstração. Cada execução cria pedidos novos,
que gastam stock: ao fim de várias, reinicie `npm run dev:demo` para os dados voltarem ao início.

Contra um projeto Supabase de **teste** (nunca o de produção), `E2E_BASE_URL=https://… npm run test:e2e`, com as
contas de `npm run seed:demo`. O teste «houve um problema» usa o TD-1040, que só existe na demonstração.
