// Valida as variáveis de ambiente quando o servidor arranca (não durante a build).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { validateEnv } = await import("@/lib/env.server");
    validateEnv();
  }
}
