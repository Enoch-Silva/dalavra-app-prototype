"use client";

import { Clock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { BoxIcon } from "@/components/ui/icons";
import { Notice } from "@/components/ui/Notice";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Ticket } from "@/components/ui/Ticket";
import { cn } from "@/lib/cn";
import { formatKz, formatPhone, nationalPhone } from "@/lib/format";
import { fulfillmentWords } from "@/lib/order-status";
import type { Enums, Tables } from "@/lib/supabase/database.types";
import { ChatLine } from "@/features/chat/SystemMessage";
import { CopyRow } from "@/features/pedidos/CopyButton";
import { AgreedCard, AgreedTicket, cardFrame, OVER_CHAT, PayLaterCard, WhatsAppLink } from "./DeliveryCards";
import { placeLine, whatsappTexts } from "./labels";
import { StatusTop } from "./OrderCards";
import { buyerTopCase } from "./top-case";
import type { OrderBundle } from "./types";

type Order = Tables<"orders">;
type Layout = "mobile" | "web";

/**
 * «Pagar por Multicaixa Express»: valor, número do produtor e referência, com copiar.
 * mobile: cartão por cima do chat (design 14) · web: primeiro cartão da coluna direita (w04).
 */
function PayCard({ order, mcxPhone, layout }: { order: Order; mcxPhone: string | null; layout: Layout }) {
  const digits = mcxPhone ? nationalPhone(mcxPhone).replace(/\s/g, "") : "";
  const web = layout === "web";
  return (
    <Ticket
      as="section"
      aria-label="Dados do pagamento"
      className={web ? undefined : OVER_CHAT}
      footer={
        <div className={web ? "flex flex-col gap-3" : "grid grid-cols-2 gap-3.5 max-[380px]:grid-cols-1 max-[380px]:gap-2"}>
          {mcxPhone && (
            <CopyRow
              name={web ? "Número do produtor" : "Número (+244)"}
              text={web ? formatPhone(mcxPhone) : nationalPhone(mcxPhone)}
              value={digits}
              label={web ? "Copiar número" : "Copiar número do produtor"}
              copiedMessage="Número copiado"
            />
          )}
          <CopyRow
            name="Referência"
            text={order.ref}
            value={order.ref}
            label={web ? "Copiar referência" : "Copiar referência do pedido"}
            copiedMessage="Referência copiada"
          />
        </div>
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[12px] text-ticket-ink2">Pagar por Multicaixa Express</div>
          <div className="text-[36px] leading-[44px] font-bold tracking-[-0.02em]">{formatKz(order.total)}</div>
        </div>
        {!web && <StatusBadge order={order} />}
      </div>
    </Ticket>
  );
}

export type BuyerActions = {
  /** Abre a confirmação de «Recebi os produtos». */
  received: () => void;
  /** Abre «Houve um problema». */
  problem: () => void;
  /** «Vou pagar com». */
  payMethod: Enums<"pay_method"> | null;
  setPayMethod: (m: Enums<"pay_method">) => void;
  /** A ação ou a releitura da página estão a decorrer. */
  busy: boolean;
};

/** w11: resumo da entrega já paga, com «Recebi os produtos» à espera de um dia combinado. */
function PaidDeliveryCard({ order, contact }: { order: Order; contact: string | null }) {
  const fw = fulfillmentWords(order.fulfillment);
  const id = `entrega-${order.id}`;
  return (
    <section aria-labelledby={id} className={cardFrame("web", "gap-3")}>
      <h2 id={id} className="m-0 text-[16px] leading-[1.22] font-semibold">
        {fw.place}
      </h2>
      <p className="m-0 text-[13px] leading-5 text-ink3">{placeLine(order)}</p>
      <dl className="m-0 flex flex-col gap-2 border-t border-line pt-3 text-[13px]">
        <div className="flex justify-between gap-2">
          <dt>Produtos</dt>
          <dd className="m-0">{formatKz(order.items_total)}</dd>
        </div>
        {order.fulfillment === "delivery" && (
          <div className="flex justify-between gap-2">
            <dt>Entrega</dt>
            <dd className="m-0">{formatKz(order.delivery_fee)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-2 text-[15px] font-bold">
          <dt>Total pago</dt>
          <dd className="m-0">{formatKz(order.total)}</dd>
        </div>
      </dl>
      {contact && <WhatsAppLink phone={contact} text={whatsappTexts(order).buyerDelivery} label="Falar no WhatsApp" />}
      <button type="button" disabled aria-describedby={`${id}-ajuda`} className="min-h-12 cursor-not-allowed rounded-2xl bg-fill text-[14px] font-semibold text-ink3">
        Recebi os produtos
      </button>
      <p id={`${id}-ajuda`} className="m-0 text-[12px] leading-[1.55] text-ink3">
        Fica disponível depois de aceitar a proposta {fw.noun === "entrega" ? "de entrega" : "de levantamento"}.
      </p>
    </section>
  );
}

/** Topo de /pedidos/[ref] conforme o estado (plano, secção 6). Um caso por linha da tabela. */
export function BuyerOrderTop({ bundle, layout, actions }: { bundle: OrderBundle; layout: Layout; actions: BuyerActions }) {
  const { order, contact } = bundle;
  const fw = fulfillmentWords(order.fulfillment);
  switch (buyerTopCase(order)) {
    case "prepaid-unpaid":
    case "prepaid-proof-sent":
      // Design 14 / w04. O aviso «A aguardar que o produtor confirme» vai no fim do chat (buyerChatFooter).
      return <PayCard order={order} mcxPhone={bundle.mcxPhone} layout={layout} />;

    case "paid-unscheduled":
      if (layout === "web") return <PaidDeliveryCard order={order} contact={contact} />;
      return (
        <Notice tone="ok" title={`Pago, ${formatKz(order.total)}`} className={cn(OVER_CHAT, "shrink-0")}>
          Falta combinar o dia {fw.noun === "entrega" ? "da entrega" : "do levantamento"}
        </Notice>
      );

    case "paid-scheduled":
      return (
        <AgreedCard order={order} layout={layout}>
          {/* A coluna do web é estreita: um botão por linha. */}
          <div className="flex gap-2 lg:flex-col">
            {contact && <WhatsAppLink phone={contact} text={whatsappTexts(order).buyerDelivery} />}
            <Button className="flex-1 px-2.5 lg:flex-none" icon={<BoxIcon size={18} />} loading={actions.busy} onClick={actions.received}>
              Recebi os produtos
            </Button>
          </div>
          <Button variant="danger-text" size="sm" className="-mt-1 -mb-2 px-3" onClick={actions.problem}>
            Houve um problema com {fw.noun === "entrega" ? "a entrega" : "o levantamento"}?
          </Button>
        </AgreedCard>
      );

    case "on-delivery-pending":
      return <PayLaterCard order={order} layout={layout} />;

    case "on-delivery-scheduled":
      return (
        <AgreedTicket
          order={order}
          layout={layout}
          value={actions.payMethod}
          onChange={actions.setPayMethod}
          onReceived={actions.received}
          busy={actions.busy}
        />
      );

    case "delivered":
    case "cancelled":
      return <StatusTop order={order} layout={layout} />;
  }
}

/** Avisos no fim do chat do comprador (design 14: comprovativo enviado, a aguardar o produtor). */
export function buyerChatFooter(bundle: OrderBundle) {
  if (buyerTopCase(bundle.order) !== "prepaid-proof-sent") return null;
  return (
    <ChatLine icon={<Clock size={14} aria-hidden />}>
      Comprovativo enviado. A aguardar que o produtor confirme o pagamento no Multicaixa Express dele.
    </ChatLine>
  );
}
