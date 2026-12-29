"use client";

import { Check, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { Ticket } from "@/components/ui/Ticket";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/dates";
import { formatKz } from "@/lib/format";
import { fulfillmentWords } from "@/lib/order-status";
import type { Tables } from "@/lib/supabase/database.types";
import type { ChatMessage } from "@/features/chat/messages";
import { useNow } from "@/features/produtor/use-now";
import {
  AgreedCard,
  cardFrame,
  CollectCard,
  CompleteButton,
  DeliveryChecklist,
  OpenProposalCard,
  OVER_CHAT,
  ScheduleBanner,
  WhatsAppLink,
  type DeliveryChecks,
} from "./DeliveryCards";
import { openProposal, whatsappTexts } from "./labels";
import { ProofCard, StatusTop } from "./OrderCards";
import { ProposeForm } from "./ProposeDelivery";
import { producerTopCase } from "./top-case";
import type { OrderBundle } from "./types";

type Order = Tables<"orders">;

export type ProducerActions = {
  /** Abre a confirmação de «Marcar como pago». */
  markPaid: () => void;
  /** Abre a confirmação de «Cancelar pedido» (só quando é permitido). */
  cancel?: () => void;
  /** Telemóvel: vai do chat para o separador «Pedido» (botão «Detalhes»). */
  showDetails?: () => void;
  /** Abre o comprovativo em grande. */
  openProof?: () => void;
  /** Abre a folha «Propor entrega» (18). */
  propose: () => void;
  /** Abre a mesma folha para trocar a proposta que está aberta. */
  suggest: () => void;
  /** Aceita a proposta do cliente. */
  accept: (proposalId: string) => void;
  /** «Na hora da entrega» (22). */
  checks: DeliveryChecks;
  setChecks: (c: DeliveryChecks) => void;
  /** «Recebi o pagamento e entreguei». */
  complete: () => void;
  /** «O cliente não apareceu» (só a partir do dia combinado). */
  noShow?: () => void;
  /** Volta a ler a página depois de uma ação. */
  changed: () => void;
  /** A ação ou a releitura da página estão a decorrer. */
  busy: boolean;
};

type Props = {
  bundle: OrderBundle;
  /** chat: por cima da conversa (16) · detail: separador «Pedido» (11) · web: coluna direita (w08). */
  layout: "chat" | "detail" | "web";
  proof: ChatMessage | null;
  actions: ProducerActions;
};

function Fact({ label, value, big }: { label: string; value: string; big: boolean }) {
  return (
    <div>
      <dt className="text-[12px] text-ticket-ink2">{label}</dt>
      <dd className={cn("m-0 leading-[1.4] font-bold whitespace-nowrap", big ? "text-[24px]" : "text-[22px]")}>{value}</dd>
    </div>
  );
}

/** «Pagar agora, por pagar»: confirmar no Multicaixa Express e «Marcar como pago» (11, 16, w08). */
function ConfirmPayment({ order, layout, proof, actions }: { order: Order; layout: Props["layout"]; proof: ChatMessage | null; actions: ProducerActions }) {
  const proofAt = order.proof_sent_at;
  const kz = formatKz(order.total);
  const headingId = `pagamento-${layout}-${order.id}`;
  const web = layout === "web";
  const facts = (
    <dl className="m-0 grid grid-cols-2 gap-3">
      <Fact label="Valor" value={kz} big={web} />
      <Fact label="Referência" value={order.ref} big={web} />
    </dl>
  );
  const markPaid = (className: string) => (
    <Button variant="sprout" className={className} icon={<Check size={18} aria-hidden />} loading={actions.busy} onClick={actions.markPaid}>
      Marcar como pago
    </Button>
  );

  if (layout === "chat") {
    return (
      <Ticket
        as="section"
        aria-labelledby={proofAt ? headingId : undefined}
        aria-label={proofAt ? undefined : "Confirmar pagamento"}
        className={OVER_CHAT}
        footer={
          <div className="flex gap-2">
            {markPaid("flex-1 px-3")}
            {actions.showDetails && (
              <Button variant="ticket" className="px-4" onClick={actions.showDetails}>
                Detalhes
              </Button>
            )}
          </div>
        }
      >
        {proofAt && (
          <h2 id={headingId} className="m-0 mb-1.5 flex items-center gap-2 text-[14px] font-semibold">
            <Paperclip size={16} aria-hidden className="shrink-0" />
            Comprovativo recebido às {formatTime(proofAt)}
          </h2>
        )}
        <p className="m-0 text-[12px] leading-[19px] text-ticket-ink2">
          Veja no seu Multicaixa Express se entraram <strong className="font-bold text-ticket-ink">{kz}</strong> com a referência{" "}
          <strong className="font-bold text-ticket-ink">{order.ref}</strong>.{proofAt && " A imagem sozinha não prova o pagamento."}
        </p>
      </Ticket>
    );
  }

  if (layout === "detail") {
    return (
      <>
        {proof && actions.openProof && <ProofCard order={order} proof={proof} onOpen={actions.openProof} />}
        <Ticket as="section" aria-label="Confirmar pagamento" footer={facts}>
          <p className="m-0 text-[14px] leading-[21px] font-semibold">
            {proofAt ? "A captura não chega: confirme no seu Multicaixa Express que recebeu:" : "Confirme no seu Multicaixa Express que recebeu:"}
          </p>
        </Ticket>
      </>
    );
  }

  return (
    <Ticket
      as="section"
      aria-labelledby={headingId}
      footer={
        <div className="flex flex-col gap-3.5">
          {facts}
          {markPaid("min-h-[54px]")}
        </div>
      }
    >
      <h2 id={headingId} className="m-0 flex gap-2 text-[15px] font-semibold">
        {proofAt ? (
          <>
            <Paperclip size={18} aria-hidden className="mt-0.5 shrink-0" />
            Comprovativo recebido às {formatTime(proofAt)}
          </>
        ) : (
          "Confirmar pagamento"
        )}
      </h2>
      <p className="m-0 mt-2 text-[13px] leading-5 text-ticket-ink2">
        {proofAt && "A captura não prova o pagamento. "}Confirme no seu Multicaixa Express que recebeu:
      </p>
    </Ticket>
  );
}

/** «Pago, ou ao receber e pendente»: propor o dia, ou a proposta que está à espera (18, w12). */
function Propose({ bundle, layout, actions }: Omit<Props, "proof">) {
  const { order, proposals, userId } = bundle;
  const fw = fulfillmentWords(order.fulfillment);
  const open = openProposal(proposals);

  if (open) {
    const own = open.proposed_by === userId;
    return (
      <OpenProposalCard order={order} proposal={open} own={own} layout={layout === "chat" ? "mobile" : layout}>
        {/* No chat, a proposta do cliente já traz os botões no próprio cartão. */}
        {own ? (
          <Button variant="soft" onClick={actions.suggest}>
            Sugerir outra
          </Button>
        ) : (
          layout !== "chat" && (
            <div className="flex gap-2">
              <Button className="flex-1 px-2" icon={<Check size={18} aria-hidden />} loading={actions.busy} onClick={() => actions.accept(open.id)}>
                Aceitar
              </Button>
              <Button variant="soft" className="flex-1 px-2" disabled={actions.busy} onClick={actions.suggest}>
                Sugerir outra
              </Button>
            </div>
          )
        )}
      </OpenProposalCard>
    );
  }

  if (layout === "web") {
    const id = `propor-${order.id}`;
    return (
      <section aria-labelledby={id} className={cardFrame("web", "gap-4 p-[22px]")}>
        <h2 id={id} className="m-0 text-[22px] leading-[1.22] font-semibold tracking-[-0.01em]">
          {fw.propose}
        </h2>
        <ProposeForm order={order} role="producer" onChanged={actions.changed} layout="card" />
      </section>
    );
  }
  // No separador «Pedido» o botão está no fim da página.
  if (layout === "detail") return null;

  return (
    <div className="flex shrink-0 flex-col gap-2">
      {order.payment_status === "paid" ? (
        <Notice tone="ok" className={OVER_CHAT}>
          Pago, pagamento confirmado às {formatTime(order.paid_at!)}
        </Notice>
      ) : (
        <StatusTop order={order} layout="mobile" />
      )}
      <Button className="mx-3.5" onClick={actions.propose}>
        {fw.propose}
      </Button>
    </div>
  );
}

/** Ao receber, combinado: quanto receber e as confirmações da hora da entrega (22). */
function Collect({ bundle, layout, actions }: Omit<Props, "proof">) {
  const { order } = bundle;
  const now = useNow();
  if (layout === "chat") {
    return (
      <div className={cn(OVER_CHAT, "flex shrink-0 flex-col gap-2")}>
        <ScheduleBanner order={order} now={now} />
        {actions.showDetails && (
          <Button variant="soft" onClick={actions.showDetails}>
            Detalhes
          </Button>
        )}
      </div>
    );
  }
  return (
    <>
      <ScheduleBanner order={order} now={now} />
      <CollectCard order={order} layout={layout} />
      {layout === "web" && (
        <>
          <DeliveryChecklist order={order} checks={actions.checks} onChange={actions.setChecks} />
          <div className="flex flex-col gap-2">
            <CompleteButton order={order} checks={actions.checks} busy={actions.busy} onClick={actions.complete} />
          </div>
        </>
      )}
    </>
  );
}

/** Topo de /painel/pedidos/[ref] conforme o estado (plano, secção 6). Um caso por linha da tabela. */
export function ProducerOrderTop({ bundle, layout, proof, actions }: Props) {
  const { order, contact } = bundle;
  switch (producerTopCase(order)) {
    case "prepaid-unpaid":
      return <ConfirmPayment order={order} layout={layout} proof={proof} actions={actions} />;

    case "propose":
      return <Propose bundle={bundle} layout={layout} actions={actions} />;

    case "paid-scheduled":
      return (
        <AgreedCard order={order} layout={layout === "chat" ? "mobile" : "web"}>
          {contact && <WhatsAppLink phone={contact} text={whatsappTexts(order).producer} />}
        </AgreedCard>
      );

    case "on-delivery-scheduled":
    case "delivered-unpaid":
      return <Collect bundle={bundle} layout={layout} actions={actions} />;

    case "delivered":
    case "cancelled":
      return layout === "detail" ? null : <StatusTop order={order} layout={layout === "chat" ? "mobile" : "web"} />;
  }
}

/** Fim do separador «Pedido»: a ação do estado (11, 18, 22) e cancelar. */
export function ProducerBottomBar({ bundle, actions }: { bundle: OrderBundle; actions: ProducerActions }) {
  const { order, proposals } = bundle;
  const top = producerTopCase(order);
  const collect = top === "on-delivery-scheduled" || top === "delivered-unpaid";
  const propose = top === "propose" && !openProposal(proposals);
  if (top !== "prepaid-unpaid" && !collect && !propose && !actions.cancel) return null;
  return (
    <div className="mt-auto flex flex-col gap-1 px-5 pt-[18px] pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden">
      {top === "prepaid-unpaid" && (
        <Button size="lg" block icon={<Check size={18} aria-hidden />} loading={actions.busy} onClick={actions.markPaid}>
          Marcar como pago
        </Button>
      )}
      {propose && (
        <Button size="lg" block onClick={actions.propose}>
          {fulfillmentWords(order.fulfillment).propose}
        </Button>
      )}
      {collect && <CompleteButton order={order} checks={actions.checks} busy={actions.busy} onClick={actions.complete} />}
      <CancelButton actions={actions} />
    </div>
  );
}

/** «O cliente não apareceu» a partir do dia combinado; antes disso, «Cancelar pedido». */
export function CancelButton({ actions }: { actions: ProducerActions }) {
  if (actions.noShow) {
    return (
      <Button variant="danger-text" size="sm" className="text-[14px]" onClick={actions.noShow}>
        O cliente não apareceu
      </Button>
    );
  }
  if (!actions.cancel) return null;
  return (
    <Button variant="danger-text" size="sm" className="text-[14px]" onClick={actions.cancel}>
      Cancelar pedido
    </Button>
  );
}
