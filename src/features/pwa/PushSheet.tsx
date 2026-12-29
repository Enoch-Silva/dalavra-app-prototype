"use client";

import { Banknote, MessageCircle } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui";
import { LogoMark, TruckIcon } from "@/components/ui/icons";
import { PwaSheet } from "./PwaSheet";

const REASONS: { icon: ReactNode; text: string }[] = [
  { icon: <MessageCircle size={20} />, text: "Quando o produtor responder no chat" },
  { icon: <Banknote size={20} />, text: "Quando o pagamento for confirmado" },
  { icon: <TruckIcon size={20} />, text: "Quando chegar uma proposta de entrega" },
];

type Props = { open: boolean; onClose: () => void; onEnable: () => void; enabling?: boolean };

/** 25 — Ativar avisos, depois de enviar um pedido. A permissão só se pede ao tocar em «Ativar avisos». */
export function PushSheet({ open, onClose, onEnable, enabling }: Props) {
  return (
    <PwaSheet open={open} onClose={onClose} title="Quer ser avisado?">
      <p className="m-0 -mt-2.5 text-[13px] leading-5 text-ink2">Assim não precisa de abrir a app para saber como está o seu pedido.</p>

      {/* Ilustração de um aviso (texto de exemplo do design). */}
      <div role="group" aria-label="Exemplo de aviso" className="flex gap-3 rounded-[22px] bg-surface p-3.5">
        <LogoMark size={38} />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex justify-between gap-2 text-[11px] text-ink3">
            <span>daLavra</span>
            <span>agora</span>
          </div>
          <span className="text-[13px] font-semibold">Pagamento confirmado</span>
          <span className="text-[12px] leading-[18px] text-ink2">O produtor confirmou os 5.200 Kz do pedido TD-1042.</span>
        </div>
      </div>

      <ul className="m-0 flex list-none flex-col gap-3.5 px-1 py-0">
        {REASONS.map((r) => (
          <li key={r.text} className="flex items-center gap-3 text-[13px]">
            <span aria-hidden="true" className="flex shrink-0">
              {r.icon}
            </span>
            {r.text}
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-1">
        <Button size="lg" block loading={enabling} onClick={onEnable}>
          Ativar avisos
        </Button>
        <Button variant="ghost" size="sm" block onClick={onClose}>
          Agora não
        </Button>
        <p className="m-0 text-center text-[12px] text-ink3">Pode mudar isto a qualquer momento no Perfil.</p>
      </div>
    </PwaSheet>
  );
}
