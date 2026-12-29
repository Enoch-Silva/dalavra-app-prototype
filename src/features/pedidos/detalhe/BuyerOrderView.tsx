"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ChatHeader } from "@/features/chat/ChatHeader";
import { ChatPanel } from "@/features/chat/ChatPanel";
import { useOrderChat } from "@/features/chat/use-order-chat";
import { fulfillmentWords } from "@/lib/order-status";
import { createClient } from "@/lib/supabase/client";
import type { Enums } from "@/lib/supabase/database.types";
import { invalidateOrderLists, CancelOrderDialog, ReceivedDialog, useOrderRefresh, useOrderRpc } from "./actions";
import { buyerChatFooter, BuyerOrderTop, type BuyerActions } from "./BuyerOrderTop";
import { itemsSummary, openProposal, whatsappTexts } from "./labels";
import { BuyerStatusSteps, OrderItemsCard } from "./OrderCards";
import { OrderMenu, WhatsAppButton } from "./OrderMenu";
import { ProblemSheet } from "./ProblemSheet";
import { ProposeSheet } from "./ProposeDelivery";
import { canCancel, canSendProof } from "./top-case";
import type { OrderBundle } from "./types";

/**
 * /pedidos/[ref] do comprador. Telemóvel: ecrã inteiro com o chat (14, 15, 27).
 * Web: coluna do chat e coluna de detalhes (w04); a lista à esquerda é do layout de /pedidos.
 */
export function BuyerOrderView({ bundle }: { bundle: OrderBundle }) {
  const { order, items, userId, proposals, contact } = bundle;
  const queryClient = useQueryClient();
  const { refresh, refreshNow, pending } = useOrderRefresh();
  const { busy, run } = useOrderRpc(refreshNow);
  const chat = useOrderChat({ orderId: order.id, userId, initialMessages: bundle.messages, active: true, onOrderChange: refresh, onRead: () => invalidateOrderLists(queryClient) });
  const [dialog, setDialog] = useState<"cancel" | "received" | "problem" | "suggest" | null>(null);
  const close = () => setDialog(null);
  // Marca logo a escolha; volta atrás se o servidor a recusar.
  const [method, setMethod] = useState<Enums<"pay_method"> | null>(null);
  const cancellable = canCancel(order, "buyer");
  // Web: os produtos até pagar (w04); depois, como chega (w11).
  const webSubtitle = `Pedido ${order.ref}: ${contact ? fulfillmentWords(order.fulfillment).place.toLowerCase() : itemsSummary(items)}`;
  const open = openProposal(proposals);
  const topActions: BuyerActions = {
    received: () => setDialog("received"),
    problem: () => setDialog("problem"),
    payMethod: method ?? order.pay_on_delivery_method,
    setPayMethod: async (m) => {
      setMethod(m);
      await run(() => createClient().rpc("set_pay_method", { p_order: order.id, p_method: m })).then((ok) => ok || setMethod(null));
    },
    busy: pending,
  };
  // Antes de pagar, o pagamento vem primeiro (w04); depois, o estado (w11).
  const payFirst = order.payment_timing === "prepaid" && order.payment_status === "unpaid";
  const webTop = <BuyerOrderTop bundle={bundle} layout="web" actions={topActions} />;
  const actions = (
    <>
      {contact && <WhatsAppButton phone={contact} name={order.producer_name} text={whatsappTexts(order).buyer} />}
      {cancellable && <OrderMenu onCancel={() => setDialog("cancel")} />}
    </>
  );

  return (
    <div className="flex h-dvh flex-col lg:h-auto lg:flex-row lg:items-start lg:gap-4">
      <ChatPanel
        chat={chat}
        order={order}
        proposals={proposals}
        userId={userId}
        viewer="buyer"
        canSendProof={canSendProof(order, "buyer")}
        proposalActions={{
          accept: (id) => void run(() => createClient().rpc("accept_proposal", { p_proposal: id })),
          suggest: () => setDialog("suggest"),
          busy: busy || pending,
        }}
        className="flex-1 lg:h-[660px] lg:flex-[999_1_420px]"
        header={
          <>
            <ChatHeader
              variant="mobile"
              name={order.producer_name}
              subtitle={contact ? `Pedido ${order.ref}` : `${order.ref}: ${itemsSummary(items)}`}
              back={{ href: "/pedidos", label: "Voltar aos pedidos" }}
              actions={actions}
            />
            <ChatHeader variant="web" name={order.producer_name} subtitle={webSubtitle} actions={actions} />
          </>
        }
        top={
          <div className="lg:hidden">
            <BuyerOrderTop bundle={bundle} layout="mobile" actions={topActions} />
          </div>
        }
        footer={buyerChatFooter(bundle)}
      />

      <aside aria-label={`Detalhes do pedido ${order.ref}`} className="hidden min-w-0 flex-col gap-3.5 lg:flex lg:flex-[1_1_280px]">
        {payFirst && webTop}
        <BuyerStatusSteps order={order} proposal={open ? (open.proposed_by === userId ? "mine" : "theirs") : null} />
        {!payFirst && webTop}
        <OrderItemsCard order={order} items={items} variant="plain" />
        {cancellable && (
          <Button variant="danger-text" size="sm" onClick={() => setDialog("cancel")}>
            Cancelar pedido
          </Button>
        )}
      </aside>

      <CancelOrderDialog open={dialog === "cancel"} onClose={close} order={order} role="buyer" onChanged={refreshNow} />
      <ReceivedDialog open={dialog === "received"} onClose={close} order={order} onChanged={refreshNow} />
      <ProblemSheet open={dialog === "problem"} onClose={close} order={order} contact={contact} />
      <ProposeSheet open={dialog === "suggest"} onClose={close} title="Sugerir outra" order={order} role="buyer" onChanged={refreshNow} />
    </div>
  );
}
