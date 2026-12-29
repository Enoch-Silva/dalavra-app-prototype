import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { publicEnv } from "@/lib/env";
import type { Database } from "./database.types";

export type ServerClient = SupabaseClient<Database>;

/**
 * Cliente de servidor com a sessão do pedido (RLS aplica-se).
 * Lê cookies(): com Cache Components, chamar só dentro de <Suspense> ou de uma
 * Server Action / Route Handler.
 */
export async function createClient(): Promise<ServerClient> {
  const cookieStore = await cookies();
  // O auth-js lê o relógio (validade da sessão): tem de correr no pedido e não na pré-renderização.
  await io();
  const env = publicEnv();
  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Chamado a partir de um Server Component: o proxy.ts já renova a sessão.
        }
      },
    },
  });
}

/** Cliente anónimo, sem cookies: para dados públicos (catálogo) e metadados. */
export function createPublicClient(): ServerClient {
  const env = publicEnv();
  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: { getAll: () => [], setAll: () => {} },
  });
}
