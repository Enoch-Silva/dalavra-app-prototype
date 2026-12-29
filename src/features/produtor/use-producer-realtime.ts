"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { invalidateProducerData } from "./queries";

let channelSeq = 0;

/**
 * Pedidos novos ou que mudam de estado (comprovativo, pagamento, entrega) voltam a ler
 * os indicadores e as listas. A RLS de leitura de orders aplica-se aos eventos.
 * Com <Activity>, a limpeza do efeito corre quando a rota fica escondida: sai do canal.
 */
export function useProducerRealtime(producerId: string) {
  const qc = useQueryClient();
  const shownBefore = useRef(false);
  useEffect(() => {
    const supabase = createClient();
    channelSeq += 1;
    const channel = supabase
      .channel(`produtor-pedidos-${producerId}-${channelSeq}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `producer_id=eq.${producerId}` }, () => {
        void invalidateProducerData(qc);
      })
      .subscribe();
    // Ao voltar a mostrar a rota escondida, lê o que mudou entretanto (na primeira vez os dados vêm do servidor).
    if (shownBefore.current) void invalidateProducerData(qc);
    shownBefore.current = true;
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [producerId, qc]);
}
