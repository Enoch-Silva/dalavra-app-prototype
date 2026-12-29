#!/usr/bin/env node
// `npm run dev:demo`: a app com dados estáticos, sem projeto Supabase.
// Arranca o servidor de demonstração (demo-server.mjs) e o `next dev` apontado para ele. Os valores
// abaixo passam à frente do .env.local, por isso funciona mesmo depois de o preencher.

import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = process.env.DEMO_PORT ?? "54321";
const url = `http://127.0.0.1:${port}`;
const env = {
  ...process.env,
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_demonstracao",
  SUPABASE_SECRET_KEY: "sb_secret_demonstracao",
  // Só para a validação do arranque: na demonstração não se enviam avisos.
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "demonstracao",
  VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY ?? "demonstracao",
  VAPID_SUBJECT: process.env.VAPID_SUBJECT ?? "mailto:dev@example.com",
  CRON_SECRET: process.env.CRON_SECRET ?? "demonstracao-local",
};

const children = [];
function stop(code = 0) {
  for (const c of children) c.kill("SIGTERM");
  process.exitCode = code;
}
function start(args) {
  const child = spawn(process.execPath, args, { cwd: ROOT, env, stdio: "inherit" });
  children.push(child);
  child.on("exit", (code) => stop(code ?? 0));
}

start(["scripts/demo-server.mjs"]);
for (let i = 0; i < 100 && !process.exitCode; i++) {
  if (await fetch(`${url}/auth/v1/.well-known/jwks.json`).then((r) => r.ok, () => false)) break;
  await new Promise((r) => setTimeout(r, 200));
}
if (!process.exitCode) start(["node_modules/next/dist/bin/next", "dev", ...process.argv.slice(2)]);

process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
