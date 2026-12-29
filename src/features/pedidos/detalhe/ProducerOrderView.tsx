"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, MessageCircle } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { IconLink } from "@/components/ui/IconButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { formatKz } from "@/lib/format";
import { ImageViewer } from "@/features/chat/ChatImage";
import { ChatHeader } from "@/features/chat/ChatHeader";
import { ChatPanel } from "@/features/chat/ChatPanel";
import { useOrderChat } from "@/features/chat/use-order-chat";
import { useNow } from "@/features/produtor/use-now";
import { todayISO } from "@/lib/dates";
import { fulfillmentWords } from "@/lib/order-status";
import { whatsappLink } from "@/lib/whatsapp";
import { createClient } from "@/lib/supabase/client";
import { invalidateOrderLists, CancelOrderDialog, MarkPaidDialog, NoShowDialog, useOrderRefresh, useOrderRpc } from "./actions";
import { DeliveryChecklist } from "./DeliveryCards";
import { atText, whatsappTexts } from "./labels";
import { ClientCard, latestProof, OrderItemsCard, PlaceCard } from "./OrderCards";
import { OrderMenu, WhatsAppButton } from "./OrderMenu";
import { CancelButton, ProducerBottomBar, ProducerOrderTop, type ProducerActions } from "./ProducerOrderTop";
import { ProposeSheet } from "./ProposeDelivery";
import { canCancel, canReportNoShow, producerTopCase } from "./top-case";
import type { OrderBundle } from "./types";

const DESKTOP = "(min-width: 64rem)";

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(DESKTOP);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

/**
 * /painel/pedidos/[ref] do produtor. Telemóvel: separadores «Pedido» (11) e «Chat» (16), com
 * ?vista=chat (history.pushState: o botão voltar do telemóvel regressa ao pedido).
 * Web: cabeçalho do pedido e, lado a lado, o chat e os detalhes (w08).
 */
export function ProducerOrderView({ bundle }: { bundle: OrderBundle }) {
  const { order, items, userId, proposals, contact } = bundle;
  const pathname = usePathname();
  const showChat = useSearchParams().get("vista") === "chat";
  const desktop = useIsDesktop();
  const pushed = useRef(false);
  const queryClient = useQueryClient();
  const { refresh, refreshNow, pending } = useOrderRefresh();
  const chat = useOrderChat({
    orderId: order.id,
    userId,
    initialMessages: bundle.messages,
    active: showChat || desktop,
    onOrderChange: refresh,
    onRead: () => invalidateOrderLists(queryClient),
  });
  const [dialog, setDialog] = useState<"paid" | "cancel" | "propose" | "suggest" | "no-show" | null>(null);
  const close = () => setDialog(null);
  const { busy, run } = useOrderRpc(refreshNow);
  const [checks, setChecks] = useState({ products: false, money: false });
  const today = todayISO(useNow());
  const [viewProof, setViewProof] = useState(false);
  const proof = useMemo(() => latestProof(chat.messages), [chat.messages]);
  const cancellable = canCancel(order, "producer");

  const openChat = () => {
    pushed.current = true;
    window.history.pushState(null, "", `${pathname}?vista=chat`);
  };
  const closeChat = () => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else {
      window.history.replaceState(null, "", pathname);
    }
  };

  const actions: ProducerActions = {
    markPaid: () => setDialog("paid"),
    cancel: cancellable ? () => setDialog("cancel") : undefined,
    openProof: proof?.image_path ? () => setViewProof(true) : undefined,
    propose: () => setDialog("propose"),
    suggest: () => setDialog("suggest"),
    accept: (id) => void run(() => createClient().rpc("accept_proposal", { p_proposal: id })),
    checks,
    setChecks,
    complete: () => void run(() => createClient().rpc("complete_on_delivery", { p_order: order.id })),
    noShow: canReportNoShow(order, today) ? () => setDialog("no-show") : undefined,
    changed: refreshNow,
    busy: busy || pending,
  };
  const topCase = producerTopCase(order);
  // Na hora da entrega, o valor a receber e os produtos vêm antes do resto (22).
  const collecting = topCase === "on-delivery-scheduled" || topCase === "delivered-unpaid";
  const detailTop = <ProducerOrderTop bundle={bundle} layout="detail" proof={proof} actions={actions} />;
  const whatsappText = whatsappTexts(order).producer;
  const when = order.paid_at ? atText("pago", order.paid_at) : atText("recebido", order.created_at);

  return (
    <div className="flex flex-col lg:gap-5">
      {/* Web: título do pedido (w08) e WhatsApp do cliente depois de pago (w12). */}
      <div className="hidden flex-wrap items-center gap-3.5 lg:flex">
        <IconLink href="/painel" label="Voltar ao painel" variant="surface">
          <ChevronLeft size={20} aria-hidden />
        </IconLink>
        <div className="min-w-0 flex-[1_1_220px]">
          <h1 className="m-0 text-[30px] leading-[1.22] font-semibold tracking-[-0.025em]">Pedido {order.ref}</h1>
          <p className="m-0 text-[14px] leading-[1.55] text-ink3">
            {order.buyer_name}, {when}
          </p>
        </div>
        <StatusBadge order={order} />
        {contact && (
          <a
            href={whatsappLink(contact, whatsappText)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Falar no WhatsApp com ${order.buyer_name}`}
            className="flex min-h-12 items-center gap-2 rounded-2xl bg-surface px-4 text-[13px] font-semibold text-ink no-underline hover:bg-fill hover:text-ink"
          >
            <MessageCircle size={18} aria-hidden />
            WhatsApp
          </a>
        )}
      </div>

      {/* Telemóvel, separador «Pedido» (design 11). */}
      {!showChat && (
        <div className="flex min-h-dvh flex-col lg:hidden">
          <header className="flex shrink-0 items-center gap-3 px-4 pt-3.5 pb-2.5">
            <IconLink href="/painel" label="Voltar ao painel" variant="soft">
              <ChevronLeft size={20} aria-hidden />
            </IconLink>
            <div className="flex min-w-0 flex-1 flex-col">
              <h1 className="m-0 text-[17px] leading-[23px] font-semibold">Pedido {order.ref}</h1>
              <span className="text-[12px] text-ink3">{atText("Recebido", order.created_at)}</span>
            </div>
            <StatusBadge order={order} />
          </header>
          <div className="flex flex-col gap-2.5 px-4">
            {collecting ? (
              <>
                {detailTop}
                <OrderItemsCard order={order} items={items} variant="deliver" />
                <DeliveryChecklist order={order} checks={checks} onChange={setChecks} />
                <ClientCard order={order} onOpenChat={openChat} />
              </>
            ) : (
              <>
                <ClientCard order={order} onOpenChat={openChat} />
                <OrderItemsCard order={order} items={items} variant="full" />
                <PlaceCard order={order} />
                {detailTop}
              </>
            )}
          </div>
          <ProducerBottomBar bundle={bundle} actions={actions} />
        </div>
      )}

      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-start lg:gap-4">
        <ChatPanel
          chat={chat}
          order={order}
          proposals={proposals}
          userId={userId}
          viewer="producer"
          canSendProof={false}
          proposalActions={actions}
          className={cn(showChat ? "flex h-dvh" : "hidden", "lg:flex lg:h-[640px] lg:flex-[999_1_380px]")}
          header={
            <>
              <ChatHeader
                variant="mobile"
                name={order.buyer_name}
                subtitle={contact ? `Pedido ${order.ref}` : `Pedido ${order.ref}, ${formatKz(order.total)}`}
                back={{ onClick: closeChat, label: "Voltar ao pedido" }}
                actions={
                  <>
                    {contact && <WhatsAppButton phone={contact} name={order.buyer_name} text={whatsappText} />}
                    {cancellable && <OrderMenu onCancel={() => setDialog("cancel")} />}
                  </>
                }
              />
              <ChatHeader
                variant="web"
                name={order.buyer_name}
                subtitle={`Cliente, pedido ${order.ref}`}
              />
            </>
          }
          top={
            <div className="lg:hidden">
              <ProducerOrderTop bundle={bundle} layout="chat" proof={proof} actions={{ ...actions, showDetails: closeChat }} />
            </div>
          }
        />

        <aside aria-label={`Detalhes do pedido ${order.ref}`} className="hidden min-w-0 flex-col gap-3.5 lg:flex lg:flex-[1_1_320px]">
          <ProducerOrderTop bundle={bundle} layout="web" proof={proof} actions={actions} />
          <OrderItemsCard order={order} items={items} variant="images" />
          <CancelButton actions={actions} />
        </aside>
      </div>

      <MarkPaidDialog open={dialog === "paid"} onClose={close} order={order} onChanged={refreshNow} />
      <CancelOrderDialog open={dialog === "cancel"} onClose={close} order={order} role="producer" onChanged={refreshNow} />
      <NoShowDialog open={dialog === "no-show"} onClose={close} order={order} onChanged={refreshNow} />
      <ProposeSheet
        open={dialog === "propose" || dialog === "suggest"}
        onClose={close}
        title={dialog === "suggest" ? "Sugerir outra" : fulfillmentWords(order.fulfillment).propose}
        order={order}
        role="producer"
        onChanged={refreshNow}
      />
      <ImageViewer message={viewProof ? proof : null} onClose={() => setViewProof(false)} />
    </div>
  );
}
