"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Address } from "./addresses";
import type { AddressData } from "./schemas";

/** Moradas do utilizador com sessão (a RLS só devolve as do próprio). */
export const addressesKey = ["addresses"] as const;

async function fetchAddresses(): Promise<Address[]> {
  const { data, error } = await createClient().from("addresses").select("*").order("created_at");
  if (error) throw error;
  return data;
}

/**
 * Lista de moradas. `initial` vem do servidor (primeira pintura sem esqueleto);
 * a partir daí a cache do React Query é partilhada entre /perfil, /perfil/moradas e a cesta.
 */
export function useAddresses(initial?: Address[]) {
  return useQuery({
    queryKey: addressesKey,
    queryFn: fetchAddresses,
    initialData: initial,
  });
}

type SaveInput = { id?: string | null; values: AddressData; makeDefault?: boolean };

/** Criar ou editar. Devolve a linha guardada. */
export function useSaveAddress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, values, makeDefault }: SaveInput): Promise<Address> => {
      const supabase = createClient();
      if (id) {
        const { data, error } = await supabase.from("addresses").update(values).eq("id", id).select("*").single();
        if (error) throw error;
        return data;
      }
      const { data, error } = await supabase
        .from("addresses")
        .insert({ ...values, is_default: !!makeDefault })
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: addressesKey }),
  });
}

export function useDeleteAddress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await createClient().from("addresses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: addressesKey }),
  });
}

/**
 * Tornar padrão. Há um índice único parcial (uma só padrão por utilizador):
 * primeiro tira a marca à outra, depois põe nesta.
 */
export function useSetDefaultAddress() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const supabase = createClient();
      const off = await supabase.from("addresses").update({ is_default: false }).eq("is_default", true).neq("id", id);
      if (off.error) throw off.error;
      const on = await supabase.from("addresses").update({ is_default: true }).eq("id", id);
      if (on.error) throw on.error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: addressesKey }),
  });
}
