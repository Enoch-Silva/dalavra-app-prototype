"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IconButton, useToast } from "@/components/ui";

/** Copia texto para a área de transferência; sem a API moderna (HTTP, browsers antigos) usa um textarea. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // cai para o método antigo
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

type Props = {
  /** O que vai para a área de transferência. */
  value: string;
  /** Nome acessível: «Copiar número», «Copiar referência». */
  label: string;
  /** Aviso depois de copiar: «Número copiado». */
  copiedMessage?: string;
};

/** Botão de copiar dentro do talão (número Multicaixa Express, referência). 44 × 44 px. */
export function CopyButton({ value, label, copiedMessage = "Copiado" }: Props) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function onClick() {
    if (await copyText(value)) {
      setCopied(true);
      toast.success(copiedMessage);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Não foi possível copiar. Selecione o texto e copie à mão.");
    }
  }

  return (
    <IconButton label={label} variant="ticket" onClick={() => void onClick()}>
      {copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
    </IconButton>
  );
}

/** Linha do talão: rótulo, valor e copiar (04, 14, w04). */
export function CopyRow({ name, text, ...copy }: Props & { name: string; text: string }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      <span className="flex min-w-0 flex-col">
        <span className="text-[12px] text-ticket-ink2">{name}</span>
        <span className="text-[17px] font-semibold whitespace-nowrap">{text}</span>
      </span>
      <CopyButton {...copy} />
    </div>
  );
}
