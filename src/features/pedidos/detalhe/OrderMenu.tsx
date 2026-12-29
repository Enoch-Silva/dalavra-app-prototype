"use client";

import { EllipsisVertical, MessageCircle } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { whatsappLink } from "@/lib/whatsapp";

/** Menu ⋮ do pedido (designs 14, 16, w04). Por agora só tem «Cancelar pedido». */
export function OrderMenu({ onCancel }: { onCancel: () => void }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative shrink-0">
      <button
        ref={trigger}
        type="button"
        aria-label="Mais opções do pedido"
        title="Mais opções do pedido"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        className="flex size-11 items-center justify-center rounded-[14px] text-ink hover:bg-fill"
      >
        <EllipsisVertical size={20} aria-hidden />
      </button>
      {open && (
        <div id={id} role="menu" aria-label="Opções do pedido" className="absolute top-full right-0 z-30 mt-1 min-w-[200px] rounded-[18px] border border-line bg-surface p-1.5">
          <button
            ref={first}
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onCancel();
            }}
            className="flex h-11 w-full items-center rounded-xl px-3 text-left text-[14px] font-semibold text-bad-ink hover:bg-bad-bg"
          >
            Cancelar pedido
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * WhatsApp da outra parte no cabeçalho (designs 19, 20, w12): só quando get_order_contact o devolve
 * (Pago ou Combinado). `text` é a mensagem pronta (whatsappTexts).
 */
export function WhatsAppButton({ phone, name, text }: { phone: string; name: string; text: string }) {
  return (
    <a
      href={whatsappLink(phone, text)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Falar no WhatsApp com ${name}`}
      title={`Falar no WhatsApp com ${name}`}
      className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-fill text-ink hover:text-ink hover:brightness-95"
    >
      <MessageCircle size={20} aria-hidden />
    </a>
  );
}
