import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/StatusBadge";
import { WhenWhere } from "@/features/pedidos/detalhe/DeliveryCards";
import { placeLine } from "@/features/pedidos/detalhe/labels";
import { cn } from "@/lib/cn";
import { formatLongDate, formatTime } from "@/lib/dates";
import { fulfillmentWords } from "@/lib/order-status";
import type { Tables } from "@/lib/supabase/database.types";
import type { MessageRow } from "./messages";

export type ProposalActions = {
  /** «Aceitar» (accept_proposal). */
  accept: (proposalId: string) => void;
  /** «Sugerir outra»: abre a folha da proposta. */
  suggest: () => void;
  busy: boolean;
};

type Props = {
  message: MessageRow;
  proposal: Tables<"delivery_proposals"> | undefined;
  own: boolean;
  viewer: "buyer" | "producer";
  order: Tables<"orders">;
  actions: ProposalActions;
};

/** Cartão da proposta de dia e hora no chat: aberta (19, w11), aceite (20) ou substituída. */
export function ProposalMessage({ message, proposal, own, viewer, order, actions }: Props) {
  const fw = fulfillmentWords(order.fulfillment);
  const open = proposal?.status === "open";
  // Quem aceita é sempre a outra parte.
  const acceptedBy = own ? (viewer === "producer" ? "pelo cliente" : "pelo produtor") : "por si";

  return (
    <article
      aria-label={proposal?.status === "accepted" ? `${fw.proposal} aceite` : fw.proposal}
      className={cn(
        "flex flex-col gap-2 rounded-[22px] bg-surface px-4 py-3.5 lg:w-full lg:max-w-[380px] lg:gap-2.5 lg:py-4",
        own ? "ml-6 self-stretch lg:ml-0 lg:self-end" : "mr-6 self-stretch lg:mr-0 lg:self-start",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-[14px] font-semibold">{fw.proposal}</h3>
        {proposal?.status === "accepted" ? (
          <Badge tone="ok" className="text-[11px]">
            Aceite
          </Badge>
        ) : proposal?.status === "superseded" ? (
          <Badge tone="warn" className="text-[11px]">
            Substituída
          </Badge>
        ) : (
          <span className="text-[11px] text-ink3">{formatTime(message.created_at)}</span>
        )}
      </div>

      {!proposal && <span aria-hidden="true" className="block h-5 w-40 animate-pulse rounded-lg bg-fill" />}

      {proposal && !open && (
        <>
          <div className="text-[13px] leading-5">
            {formatLongDate(proposal.date)}, {proposal.time_window}
            <br />
            {placeLine(order)}
          </div>
          {proposal.accepted_at && (
            <span className="text-[11px] text-ink3">
              Aceite {acceptedBy} às {formatTime(proposal.accepted_at)}
            </span>
          )}
        </>
      )}

      {proposal && open && (
        <>
          <WhenWhere order={order} date={proposal.date} window={proposal.time_window} />
          {proposal.note && <div className="rounded-[14px] bg-fill px-3 py-2.5 text-[13px] break-words">«{proposal.note}»</div>}
          {!own && (
            <div className="grid grid-cols-2 gap-2">
              <Button className="px-2" icon={<Check size={18} aria-hidden />} loading={actions.busy} onClick={() => actions.accept(proposal.id)}>
                Aceitar
              </Button>
              <Button variant="soft" className="px-2" disabled={actions.busy} onClick={actions.suggest}>
                Sugerir outra
              </Button>
            </div>
          )}
        </>
      )}
    </article>
  );
}
