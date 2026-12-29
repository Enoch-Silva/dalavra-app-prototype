"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useHydrated } from "@/features/cesta/use-hydrated";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";

export type SessionInfo = {
  userId: string | null;
  email: string | null;
  profile: Tables<"profiles"> | null;
  producer: Pick<Tables<"producers">, "id" | "name" | "is_active"> | null;
};

const EMPTY: SessionInfo = { userId: null, email: null, profile: null, producer: null };

export const sessionKey = ["session"] as const;

/** Utilizador atual no cliente (para o cabeçalho, avatar e modo produtor). */
export function useSession() {
  const qc = useQueryClient();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED" || event === "INITIAL_SESSION") {
        qc.invalidateQueries({ queryKey: sessionKey });
        setReady(true);
      }
    });
    return () => data.subscription.unsubscribe();
  }, [qc]);

  const query = useQuery({
    queryKey: sessionKey,
    enabled: ready,
    staleTime: 60_000,
    queryFn: async (): Promise<SessionInfo> => {
      const supabase = createClient();
      const { data } = await supabase.auth.getClaims();
      const userId = data?.claims?.sub ?? null;
      if (!userId) return EMPTY;
      const [profile, producer] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase.from("producers").select("id, name, is_active").eq("id", userId).maybeSingle(),
      ]);
      return {
        userId,
        email: (data?.claims?.email as string | undefined) ?? null,
        profile: profile.data ?? null,
        producer: producer.data ?? null,
      };
    },
  });

  // Uma parte da página pode hidratar depois de a sessão já estar lida por outra: nessa primeira
  // passagem tem de desenhar o mesmo que o servidor, que não conhece a sessão.
  const hydrated = useHydrated();
  return { ...((hydrated && query.data) || EMPTY), loading: !hydrated || !ready || query.isPending };
}
