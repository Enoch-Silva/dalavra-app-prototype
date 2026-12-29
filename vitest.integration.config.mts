import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Testes contra um projeto Supabase real (RLS, Storage, Realtime).
// Precisa de .env.test.local com as variáveis de um projeto de TESTE, nunca de produção.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["supabase/tests/integration/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
