import { Check, Paperclip } from "lucide-react";
import type { ReactNode } from "react";
import { ReceiptIcon } from "@/components/ui/icons";
import { agreedText } from "./messages";
import { formatTime } from "@/lib/dates";
import { fulfillmentWords } from "@/lib/order-status";
import type { Enums } from "@/lib/supabase/database.types";
import type { MessageRow } from "./messages";

type Viewer = "buyer" | "producer";

/** Linha centrada do chat (mensagens de sistema, design 14, 16, 19, 20, w12). */
export function ChatLine({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex max-w-[320px] items-center gap-1.5 self-center text-center text-[12px] leading-[18px] text-ink3 [&>svg]:shrink-0">
      {icon}
      <span>{children}</span>
    </div>
  );
}

/**
 * Mensagens de sistema escritas pelas funções SQL. O texto guardado é o mesmo para as duas partes;
 * aqui adapta-se a quem lê, como no design («Pedido enviado» / «Pedido recebido»).
 */
export function SystemMessage({ message, viewer, fulfillment }: { message: MessageRow; viewer: Viewer; fulfillment: Enums<"fulfillment"> }) {
  const body = message.body ?? "";
  const time = formatTime(message.created_at);

  if (body === "Pedido enviado") {
    return (
      <ChatLine icon={<ReceiptIcon size={14} />}>
        {viewer === "producer" ? "Pedido recebido" : "Pedido enviado"} às {time}
      </ChatLine>
    );
  }
  if (body === "Pagamento confirmado pelo produtor") {
    const fw = fulfillmentWords(fulfillment);
    return (
      <ChatLine icon={<Check size={14} aria-hidden />}>
        {viewer === "buyer"
          ? `Pagamento confirmado pelo produtor às ${time}. O WhatsApp dele já está disponível no topo.`
          : `Marcou o pedido como pago às ${time}. Proponha agora o dia e a hora ${fw.noun === "entrega" ? "da entrega" : "do levantamento"}.`}
      </ChatLine>
    );
  }
  if (/^(Entrega combinada|Levantamento combinado)/.test(body)) {
    return <ChatLine icon={<Check size={14} aria-hidden />}>{agreedText(body, message.created_at)}</ChatLine>;
  }
  return (
    <ChatLine>
      {body}, {time}
    </ChatLine>
  );
}

/** Comprovativo depois do pagamento confirmado: fica numa linha (design 19 e w12). */
export function ProofLine({ own, time, onOpen }: { own: boolean; time: string; onOpen?: () => void }) {
  const text = `${own ? "Comprovativo enviado" : "Comprovativo recebido"} às ${time}`;
  const icon = <Paperclip size={14} aria-hidden className="shrink-0" />;
  if (!onOpen) return <ChatLine icon={icon}>{text}</ChatLine>;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${text}. Ampliar imagem`}
      className="flex min-h-11 items-center gap-1.5 self-center rounded-[14px] px-3 text-[12px] text-ink3 hover:bg-fill"
    >
      {icon}
      {text}
    </button>
  );
}
