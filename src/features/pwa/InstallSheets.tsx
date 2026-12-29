"use client";

import { ArrowDownToLine, Bell, Share, Smartphone, SquarePlus, Wifi, Zap } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui";
import { LogoMark } from "@/components/ui/icons";
import { PwaSheet } from "./PwaSheet";

type SheetProps = { open: boolean; onClose: () => void };

const BENEFITS: { icon: ReactNode; text: string }[] = [
  { icon: <Zap size={20} />, text: "Abre mais rápido e gasta menos dados" },
  { icon: <Bell size={20} />, text: "Recebe avisos quando o produtor responder" },
  { icon: <Wifi size={20} />, text: "Funciona mesmo com rede fraca" },
  { icon: <Smartphone size={20} />, text: "Ocupa pouco espaço no telemóvel" },
];

/** 23 — Instalar no Android (Chrome dá o `beforeinstallprompt`). */
export function InstallAndroidSheet({ open, onClose, onInstall, installing }: SheetProps & { onInstall: () => void; installing?: boolean }) {
  const titleId = useId();
  return (
    <PwaSheet open={open} onClose={onClose} labelledBy={titleId}>
      <div className="flex items-center gap-3.5">
        <LogoMark size={68} />
        <div className="min-w-0">
          <h2 id={titleId} className="m-0 text-[21px] font-semibold">
            Instalar o daLavra
          </h2>
          <p className="m-0 mt-0.5 text-[13px] leading-[19px] text-ink2">Fica no ecrã principal, como uma app. Sem passar pela loja.</p>
        </div>
      </div>

      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {BENEFITS.map((b) => (
          <li key={b.text} className="flex items-center gap-3.5 text-[14px] leading-5">
            <span aria-hidden="true" className="flex size-[42px] shrink-0 items-center justify-center rounded-[14px] bg-fill text-ink">
              {b.icon}
            </span>
            {b.text}
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-1">
        <Button size="lg" block loading={installing} icon={<ArrowDownToLine size={18} aria-hidden />} onClick={onInstall}>
          Instalar
        </Button>
        <Button variant="ghost" size="sm" block onClick={onClose}>
          Agora não
        </Button>
      </div>
    </PwaSheet>
  );
}

const STEPS: { title: string; hint: string; icon: ReactNode }[] = [
  {
    title: "Toque no botão Partilhar",
    hint: "Na barra do Safari, em baixo",
    icon: (
      <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-[15px] bg-surface text-ink">
        <Share size={22} />
      </span>
    ),
  },
  {
    title: "Escolha «Adicionar ao ecrã principal»",
    hint: "Pode ter de deslizar a lista para baixo",
    icon: (
      <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-[15px] bg-surface text-ink">
        <SquarePlus size={22} />
      </span>
    ),
  },
  { title: "Toque em «Adicionar»", hint: "O ícone do daLavra aparece no ecrã", icon: <LogoMark size={48} /> },
];

/** 24 — Instalar no iPhone (Safari): os três passos. */
export function InstallIosSheet({ open, onClose }: SheetProps) {
  return (
    <PwaSheet open={open} onClose={onClose} title="Adicionar ao ecrã principal">
      <p className="m-0 -mt-2.5 text-[13px] leading-5 text-ink2">No iPhone, o daLavra instala-se pelo Safari em três toques.</p>

      <ol className="m-0 flex list-none flex-col gap-3.5 p-0">
        {STEPS.map((step, i) => (
          <li key={step.title} className="flex items-center gap-3">
            <span className="flex size-[26px] shrink-0 items-center justify-center rounded-[9px] bg-primary text-[12px] font-bold text-on-primary">{i + 1}</span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[14px] leading-5 font-semibold">{step.title}</span>
              <span className="text-[12px] text-ink3">{step.hint}</span>
            </span>
            {step.icon}
          </li>
        ))}
      </ol>

      <div className="flex gap-2.5 rounded-[18px] bg-warn-bg px-3.5 py-[13px] text-warn-ink">
        <Bell size={18} aria-hidden className="mt-px shrink-0" />
        <p className="m-0 text-[12px] leading-[18px]">No iPhone, os avisos dos pedidos só funcionam depois de adicionar o daLavra ao ecrã principal.</p>
      </div>

      <Button size="lg" block onClick={onClose}>
        Percebi
      </Button>
    </PwaSheet>
  );
}
