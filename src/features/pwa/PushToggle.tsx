"use client";

import { Bell } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Notice, Switch, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import { detectPlatform, isIOS } from "./install";
import { InstallIosSheet } from "./InstallSheets";
import { currentSubscription, disablePush, enablePush, isStandalone, notificationPermission, pushSupport, saveSubscription } from "./push";

type State = "loading" | "on" | "off" | "denied" | "needs-install" | "unsupported";

async function readState({ sync = false } = {}): Promise<State> {
  const support = pushSupport();
  if (support !== "supported") return support;
  if (notificationPermission() === "denied") return "denied";
  const subscription = await currentSubscription();
  if (subscription && notificationPermission() === "granted") {
    // Ao abrir o Perfil, garante que a subscrição deste telemóvel pertence à conta com sessão.
    if (sync) void saveSubscription(subscription);
    return "on";
  }
  return "off";
}

const DESCRIPTION: Record<State, string> = {
  loading: "A verificar…",
  on: "Recebe avisos dos seus pedidos neste telemóvel.",
  off: "Mensagens do chat, pagamentos e propostas de entrega.",
  denied: "Bloqueados neste telemóvel.",
  "needs-install": "Só com o daLavra no ecrã principal.",
  unsupported: "Este browser não permite avisos.",
};

/** Como voltar a permitir avisos depois de os bloquear, conforme o telemóvel. */
function reenableHint(): string {
  const platform = detectPlatform(navigator.userAgent);
  if (isIOS(platform)) return "Para os voltar a ligar, abra as Definições do iPhone › Notificações › daLavra e ative «Permitir notificações».";
  if (platform === "android" && isStandalone())
    return "Para os voltar a ligar, abra as Definições do telemóvel › Apps › daLavra › Notificações e ative-as.";
  if (platform === "android")
    return "Para os voltar a ligar, toque no ícone ao lado do endereço (no Chrome, o cadeado) › Permissões › Notificações › Permitir.";
  return "Para os voltar a ligar, abra as definições do site no browser (o ícone ao lado do endereço) e permita as notificações.";
}

type Props = {
  /** Sem a moldura do cartão, para pôr dentro de uma lista que já a tem. */
  bare?: boolean;
  className?: string;
};

/** Interruptor «Avisos» do Perfil (secção 9: ecrã por desenhar, feito com os componentes base). */
export function PushToggle({ bare = false, className }: Props) {
  const toast = useToast();
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [showInstall, setShowInstall] = useState(false);

  const refresh = useCallback(async () => setState(await readState()), []);

  useEffect(() => {
    let active = true;
    readState({ sync: true }).then((s) => {
      if (active) setState(s);
    });
    // Ao voltar das definições do telemóvel, a permissão pode ter mudado.
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  async function toggle(next: boolean) {
    setBusy(true);
    try {
      if (next) {
        const result = await enablePush();
        if (result === "subscribed") toast.success("Avisos ativados.");
        else if (result === "signed-out") toast.error("Entre na sua conta para ativar os avisos.");
        else if (result === "error") toast.error("Não foi possível ativar os avisos. Tente de novo.");
      } else {
        await disablePush();
        toast.show("Avisos desligados neste telemóvel.");
      }
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  const interactive = state === "on" || state === "off";

  return (
    <div className={cn(!bare && "mx-4 mt-3 overflow-hidden rounded-3xl bg-surface lg:mx-0 lg:mt-0 lg:rounded-[26px]", className)}>
      <div className="px-4 py-3">
        <Switch
          icon={<Bell size={20} aria-hidden />}
          title="Avisos"
          description={<span aria-live="polite">{DESCRIPTION[state]}</span>}
          checked={state === "on"}
          disabled={!interactive || busy}
          onChange={toggle}
        />
      </div>

      {state === "denied" && (
        <Notice tone="warn" className="mx-4 mb-4">
          {reenableHint()}
        </Notice>
      )}

      {state === "needs-install" && (
        <div className="mx-4 mb-4 flex flex-col gap-2">
          <Notice tone="warn" icon={<Bell size={18} aria-hidden className="shrink-0" />}>
            No iPhone, os avisos dos pedidos só funcionam depois de adicionar o daLavra ao ecrã principal.
          </Notice>
          <button type="button" onClick={() => setShowInstall(true)} className="min-h-11 self-start px-1 text-[13px] font-semibold text-link">
            Como adicionar ao ecrã principal
          </button>
          <InstallIosSheet open={showInstall} onClose={() => setShowInstall(false)} />
        </div>
      )}
    </div>
  );
}
