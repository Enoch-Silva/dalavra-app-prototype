"use client";

import { MessageCircle } from "lucide-react";
import { useState } from "react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button, buttonClass } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/Field";
import { formatPhone } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { whatsappLink } from "@/lib/whatsapp";
import { useOrderRpc } from "./actions";
import { whatsappTexts } from "./labels";

type Props = { open: boolean; onClose: () => void; order: Tables<"orders">; contact: string | null };

const MIN = 5; // o mesmo limite de order_issues.description
const nothing = () => {};

/** «Houve um problema com a entrega?» (secção 9: por desenhar). Grava em order_issues e mostra o contacto. */
export function ProblemSheet({ open, onClose, ...rest }: Props) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Houve um problema">
      {open && <ProblemForm {...rest} onClose={onClose} />}
    </BottomSheet>
  );
}

function ProblemForm({ order, contact, onClose }: Omit<Props, "open">) {
  const { busy, run } = useOrderRpc(nothing);
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div role="status" className="flex flex-col gap-3.5">
        <p className="m-0 text-[14px] leading-[21px] text-ink2">
          O problema ficou registado no pedido {order.ref}. Fale com {order.producer_name} para o resolver.
        </p>
        {contact && (
          <>
            <span className="text-[20px] font-bold">{formatPhone(contact)}</span>
            <a
              href={whatsappLink(contact, whatsappTexts(order).buyerDelivery)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass("primary", "lg", true)}
            >
              <MessageCircle size={18} aria-hidden />
              Falar no WhatsApp
            </a>
          </>
        )}
        <Button variant="soft" size="lg" block onClick={onClose}>
          Fechar
        </Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-3.5"
      onSubmit={async (e) => {
        e.preventDefault();
        const description = text.trim();
        if (description.length < MIN) return setError("Escreva o que aconteceu.");
        if (await run(() => createClient().from("order_issues").insert({ order_id: order.id, description }))) setSent(true);
      }}
    >
      <TextArea
        label="O que aconteceu?"
        placeholder="Ex.: faltou um produto"
        rows={4}
        maxLength={1000}
        value={text}
        error={error}
        onChange={(e) => {
          setText(e.target.value);
          setError(undefined);
        }}
      />
      <Button type="submit" size="lg" block loading={busy}>
        Enviar
      </Button>
    </form>
  );
}
