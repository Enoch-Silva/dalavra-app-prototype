"use client";

import { Check, X } from "lucide-react";
import { useSelectedLayoutSegments } from "next/navigation";
import { useState } from "react";
import { IconButton } from "@/components/ui";
import { useSession } from "@/features/conta/use-session";
import { useCheckoutOrders } from "./queries";
import { sentBannerText } from "./sent";

/** Faixa verde do w04 por cima de «Os meus pedidos», no web, depois de enviar a cesta (/pedidos/enviados/[id]). */
export function SentBanner() {
  const segments = useSelectedLayoutSegments();
  const checkoutId = segments[0] === "enviados" ? (segments[1] ?? null) : null;
  const { userId } = useSession();
  const { data } = useCheckoutOrders(checkoutId, userId);
  const [closed, setClosed] = useState<string | null>(null);

  if (!checkoutId || closed === checkoutId || !data?.length) return null;
  const { title, body } = sentBannerText(data);

  return (
    <div role="status" className="hidden items-center gap-3 rounded-[20px] bg-ok-bg py-2.5 pr-2.5 pl-[18px] text-[13px] text-ok-ink lg:flex">
      <Check size={20} strokeWidth={2.4} aria-hidden className="shrink-0" />
      <p className="m-0 flex-1">
        <strong className="font-bold">{title}</strong> {body}
      </p>
      <IconButton label="Fechar aviso" onClick={() => setClosed(checkoutId)} className="text-ok-ink">
        <X size={20} aria-hidden />
      </IconButton>
    </div>
  );
}
