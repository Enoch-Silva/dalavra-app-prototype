"use client";

import { createClient } from "@/lib/supabase/client";
import { todayISO } from "@/lib/dates";
import { hasSentOrder, rememberOrderSent, VISITS_KEY } from "./events";
import { detectPlatform, needsServerOrderCheck, nextVisits, parseVisits, type PromptState } from "./install";
import { currentSubscription, isStandalone, notificationPermission, pushSupport } from "./push";

// Lê do browser o estado de que install.ts precisa para decidir os convites.

const INSTALL_DISMISSED = "dalavra:instalar-dispensado";
const PUSH_DISMISSED = "dalavra:avisos-dispensado";
/** Um convite por sessão do browser, no máximo (salvo o de avisos logo depois de enviar). */
const SHOWN_THIS_SESSION = "dalavra:convite-mostrado";

function get(storage: () => Storage, key: string): string | null {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
}

function set(storage: () => Storage, key: string, value: string) {
  try {
    storage().setItem(key, value);
  } catch {
    // modo privado: não fica lembrado
  }
}

const local = () => window.localStorage;
const session = () => window.sessionStorage;

/** Conta a visita de hoje (uma por dia) e devolve o total. */
export function recordVisit(): number {
  const visits = nextVisits(parseVisits(get(local, VISITS_KEY)), todayISO());
  set(local, VISITS_KEY, JSON.stringify(visits));
  return visits.count;
}

export function dismissInstall() {
  set(local, INSTALL_DISMISSED, new Date().toISOString());
}

export function dismissPush() {
  set(local, PUSH_DISMISSED, new Date().toISOString());
}

export function shownThisSession(): boolean {
  return get(session, SHOWN_THIS_SESSION) !== null;
}

export function markShownThisSession() {
  set(session, SHOWN_THIS_SESSION, "1");
}

/** Já fez pedidos como comprador? (O iPhone instalado não partilha o localStorage com o Safari.) */
async function hasOrdersOnServer(userId: string): Promise<boolean> {
  try {
    const { data } = await createClient().from("orders").select("id").eq("buyer_id", userId).limit(1);
    return !!data?.length;
  } catch {
    return false;
  }
}

export async function readPromptState({ userId, canPromptInstall }: { userId: string | null; canPromptInstall: boolean }): Promise<PromptState> {
  const support = pushSupport();
  const state: PromptState = {
    platform: detectPlatform(navigator.userAgent),
    standalone: isStandalone(),
    canPromptInstall,
    visits: parseVisits(get(local, VISITS_KEY))?.count ?? 1,
    orderSent: hasSentOrder(),
    installDismissed: get(local, INSTALL_DISMISSED) !== null,
    signedIn: !!userId,
    push: {
      support,
      permission: notificationPermission(),
      subscribed: support === "supported" ? !!(await currentSubscription()) : false,
      dismissed: get(local, PUSH_DISMISSED) !== null,
    },
  };
  if (userId && needsServerOrderCheck(state) && (await hasOrdersOnServer(userId))) {
    rememberOrderSent();
    state.orderSent = true;
  }
  return state;
}
