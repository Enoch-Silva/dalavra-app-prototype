"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { buyerOrdersKey } from "@/features/pedidos/queries";
import { invalidateProducerData } from "@/features/produtor/queries";
import { errorMessage } from "@/lib/errors";
import { formatKz } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import type { OrderRole } from "./types";

/** As listas de pedidos (comprador e produtor, com as não lidas) e o painel voltam a ler. */
export function invalidateOrderLists(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: buyerOrdersKey });
  void invalidateProducerData(queryClient);
}

/**
 * Volta a ler a página no servidor (topo, estado, propostas). `refresh` junta vários eventos
 * seguidos (Realtime + a própria ação) num só pedido; `pending` fica true até chegar.
 */
export function useOrderRefresh() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const refreshNow = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    // Estado nas listas e contagem «por confirmar» do menu do produtor.
    invalidateOrderLists(queryClient);
    startTransition(() => router.refresh());
  }, [router, queryClient]);

  const refresh = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(refreshNow, 300);
  }, [refreshNow]);

  return { refresh, refreshNow, pending };
}

type RpcResult = PromiseLike<{ error: { message?: string; details?: string | null; code?: string } | null }>;

/** Corre uma função SQL do pedido; erros com errorMessage() e INVALID_STATE recarrega. */
export function useOrderRpc(onChanged: () => void) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (call: () => RpcResult): Promise<boolean> => {
    setBusy(true);
    try {
      const { error } = await call();
      if (error) {
        const m = errorMessage(error);
        toast.error(m.message);
        if (m.reload) onChanged();
        return false;
      }
      onChanged();
      return true;
    } catch {
      toast.error(errorMessage(null).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

type DialogProps = {
  open: boolean;
  onClose: () => void;
  order: Tables<"orders">;
  onChanged: () => void;
};

/**
 * Confirmação de «Marcar como pago» (mark_order_paid) com o valor e a referência.
 * Construída com ConfirmDialog e os textos dos designs 11 e w08: não se pode desfazer.
 */
export function MarkPaidDialog({ open, onClose, order, onChanged }: DialogProps) {
  const { busy, run } = useOrderRpc(onChanged);
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title="Marcar como pago"
      confirmLabel="Marcar como pago"
      loading={busy}
      onConfirm={async () => {
        if (await run(() => createClient().rpc("mark_order_paid", { p_order: order.id }))) onClose();
      }}
    >
      <p className="m-0">Confirme no seu Multicaixa Express que recebeu:</p>
      <dl className="m-0 mt-3 flex flex-col gap-2 rounded-[14px] bg-fill px-3.5 py-3 text-[13px] text-ink">
        <div className="flex justify-between gap-2">
          <dt className="text-ink3">Valor</dt>
          <dd className="m-0 font-bold">{formatKz(order.total)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-ink3">Referência</dt>
          <dd className="m-0 font-bold">{order.ref}</dd>
        </div>
      </dl>
      <p className="m-0 mt-3 text-[12px] leading-[18px]">A captura não prova o pagamento.</p>
    </ConfirmDialog>
  );
}

/** Confirmação de «Cancelar pedido» (secção 9: por desenhar). cancel_order repõe o stock. */
export function CancelOrderDialog({ open, onClose, order, onChanged, role }: DialogProps & { role: OrderRole }) {
  const { busy, run } = useOrderRpc(onChanged);
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title={`Cancelar o pedido ${order.ref}?`}
      confirmLabel="Cancelar pedido"
      cancelLabel="Voltar"
      danger
      loading={busy}
      onConfirm={async () => {
        await run(() => createClient().rpc("cancel_order", { p_order: order.id }));
        onClose();
      }}
    >
      Os produtos voltam ao stock e {role === "buyer" ? "o produtor" : "o cliente"} recebe um aviso. Não se pode desfazer.
    </ConfirmDialog>
  );
}

/** «Recebi os produtos» (confirm_received). Fecha o pedido: pede confirmação. */
export function ReceivedDialog({ open, onClose, order, onChanged }: DialogProps) {
  const { busy, run } = useOrderRpc(onChanged);
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title="Recebi os produtos"
      confirmLabel="Recebi os produtos"
      loading={busy}
      onConfirm={async () => {
        await run(() => createClient().rpc("confirm_received", { p_order: order.id }));
        onClose();
      }}
    >
      Confirme só depois de receber e ver os produtos. O pedido {order.ref} passa a Entregue e não se pode desfazer.
    </ConfirmDialog>
  );
}

/** «O cliente não apareceu» (cancel_order com p_no_show). Repõe o stock. */
export function NoShowDialog({ open, onClose, order, onChanged }: DialogProps) {
  const { busy, run } = useOrderRpc(onChanged);
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title="O cliente não apareceu"
      confirmLabel="Cancelar pedido"
      danger
      loading={busy}
      onConfirm={async () => {
        await run(() => createClient().rpc("cancel_order", { p_order: order.id, p_no_show: true }));
        onClose();
      }}
    >
      O pedido {order.ref} é cancelado, os produtos voltam ao stock e o cliente recebe um aviso. Não se pode desfazer.
    </ConfirmDialog>
  );
}
