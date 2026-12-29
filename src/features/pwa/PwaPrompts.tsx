"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/ui";
import { useSession } from "@/features/conta/use-session";
import { ORDER_SENT_EVENT } from "./events";
import { InstallAndroidSheet, InstallIosSheet } from "./InstallSheets";
import { choosePrompt, type Prompt } from "./install";
import { promptInstall, useCanPromptInstall } from "./install-prompt";
import { dismissInstall, dismissPush, markShownThisSession, readPromptState, recordVisit, shownThisSession } from "./prompts-state";
import { enablePush } from "./push";
import { PushSheet } from "./PushSheet";

/** Espera antes de mostrar um convite: deixa ver primeiro a página (ou o «Pedido enviado»). */
const DELAY_AFTER_ORDER = 1200;
const DELAY_ON_VISIT = 4000;
/** Quantas vezes espera por outra folha aberta antes de desistir nesta visita. */
const MAX_WAITS = 6;

/**
 * Convites da PWA, montados nos dois shells:
 * - 25 «Quer ser avisado?» depois de enviar um pedido (com sessão; no iPhone só com a app instalada);
 * - 23 (Android) / 24 (iPhone, Safari) para instalar, a partir da 2.ª visita (dias diferentes)
 *   ou depois do primeiro pedido, se ainda não estiver instalada e não tiver sido dispensado.
 * No máximo um convite por sessão; o de avisos logo depois de enviar passa à frente.
 */
export function PwaPrompts() {
  const { userId, loading } = useSession();
  const canPromptInstall = useCanPromptInstall();
  const toast = useToast();
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [afterOrder, setAfterOrder] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    recordVisit();
    const onOrderSent = () => setAfterOrder(true);
    window.addEventListener(ORDER_SENT_EVENT, onOrderSent);
    return () => window.removeEventListener(ORDER_SENT_EVENT, onOrderSent);
  }, []);

  useEffect(() => {
    if (loading || prompt) return;
    if (!afterOrder && shownThisSession()) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let tries = 0;
    const check = async () => {
      // Não se sobrepõe a outra folha aberta (filtros, propor entrega…): espera que feche.
      if (document.querySelector("dialog[open]")) {
        if (++tries <= MAX_WAITS) timer = setTimeout(check, DELAY_ON_VISIT);
        return;
      }
      const state = await readPromptState({ userId, canPromptInstall });
      if (cancelled) return;
      setAfterOrder(false);
      const next = choosePrompt(state);
      if (!next) return;
      markShownThisSession();
      setPrompt(next);
    };
    timer = setTimeout(check, afterOrder ? DELAY_AFTER_ORDER : DELAY_ON_VISIT);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [loading, userId, canPromptInstall, afterOrder, prompt]);

  function closeInstall() {
    dismissInstall();
    setPrompt(null);
  }

  async function install() {
    setBusy(true);
    const outcome = await promptInstall();
    setBusy(false);
    if (outcome === "dismissed") dismissInstall();
    setPrompt(null);
  }

  function closePush() {
    dismissPush();
    setPrompt(null);
  }

  async function enable() {
    setBusy(true);
    const result = await enablePush();
    setBusy(false);
    switch (result) {
      case "subscribed":
        toast.success("Avisos ativados.");
        break;
      case "denied":
        dismissPush();
        toast.show("Os avisos ficaram bloqueados. Pode ativá-los nas definições do telemóvel.");
        break;
      case "dismissed":
        dismissPush();
        break;
      case "needs-install":
        setPrompt("install-ios");
        return;
      case "signed-out":
        toast.error("Entre na sua conta para ativar os avisos.");
        break;
      default:
        toast.error("Não foi possível ativar os avisos. Tente de novo no Perfil.");
    }
    setPrompt(null);
  }

  // Só a folha ativa vai para o DOM (nada no HTML das páginas).
  if (prompt === "push") return <PushSheet open onClose={closePush} onEnable={enable} enabling={busy} />;
  if (prompt === "install-android") return <InstallAndroidSheet open onClose={closeInstall} onInstall={install} installing={busy} />;
  if (prompt === "install-ios") return <InstallIosSheet open onClose={closeInstall} />;
  return null;
}
