"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import type { Database } from "./database.types";

export type BrowserClient = SupabaseClient<Database>;

let client: BrowserClient | null = null;

/** Cliente do browser: usa a sessão do utilizador (cookies) e a RLS. */
export function createClient(): BrowserClient {
  if (client) return client;
  const env = publicEnv();
  client = createBrowserClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  return client;
}
