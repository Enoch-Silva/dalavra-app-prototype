"use client";

import { publicEnv } from "@/lib/env";
import { detectPlatform, isIOS, type PushSupport } from "./install";

// Avisos no browser: suporte, permissão, subscrever e cancelar. Usado pelo 25 (PwaPrompts),
// pelo interruptor do Perfil (PushToggle) e ao terminar sessão (cleanup.ts).

const ENDPOINT = "/api/push/subscribe";

/** A app está instalada (aberta a partir do ecrã principal)? */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.("(display-mode: standalone)").matches === true || nav.standalone === true;
}

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const ios = isIOS(detectPlatform(navigator.userAgent));
  if (ios && !isStandalone()) return "needs-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  return "supported";
}

export function notificationPermission(): NotificationPermission {
  return typeof Notification === "undefined" ? "default" : Notification.permission;
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

/** Registo do service worker. `ready` nunca resolve sem service worker (ex.: em desenvolvimento). */
export async function swRegistration(timeoutMs = 4000): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  return withTimeout(navigator.serviceWorker.ready, timeoutMs, null);
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== "supported") return null;
  const registration = await swRegistration();
  if (!registration) return null;
  return withTimeout(registration.pushManager.getSubscription(), 4000, null);
}

/** Chave pública VAPID (base64url) em bytes, como o pushManager pede. */
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function send(method: "POST" | "DELETE", body: unknown, timeoutMs = 8000): Promise<Response | null> {
  try {
    return await fetch(ENDPOINT, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return null;
  }
}

/** Grava a subscrição no servidor para o utilizador com sessão. */
export async function saveSubscription(subscription: PushSubscription): Promise<"ok" | "signed-out" | "error"> {
  const response = await send("POST", subscription.toJSON());
  if (response?.ok) return "ok";
  return response?.status === 401 ? "signed-out" : "error";
}

/** A subscrição usa esta chave VAPID? Sem `options` (browsers antigos) assume-se que sim. */
function sameKey(subscription: PushSubscription, key: Uint8Array): boolean {
  const options = subscription.options as PushSubscriptionOptions | undefined;
  if (!options) return true;
  if (!options.applicationServerKey) return false;
  const current = new Uint8Array(options.applicationServerKey);
  return current.length === key.length && current.every((byte, i) => byte === key[i]);
}

export type EnableResult = "subscribed" | "denied" | "dismissed" | "needs-install" | "unsupported" | "signed-out" | "error";

/**
 * Liga os avisos. Chamar só a partir de um toque («Ativar avisos» ou o interruptor do Perfil):
 * o pedido de permissão do browser tem de vir de um gesto do utilizador.
 */
export async function enablePush(): Promise<EnableResult> {
  const support = pushSupport();
  if (support !== "supported") return support;

  let permission = Notification.permission;
  if (permission === "default") permission = await Notification.requestPermission();
  if (permission === "denied") return "denied";
  if (permission !== "granted") return "dismissed";

  const registration = await swRegistration();
  if (!registration) return "error";
  const key = urlBase64ToUint8Array(publicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY);
  let subscription: PushSubscription | null = null;
  try {
    subscription = await registration.pushManager.getSubscription();
    // Subscrição feita com outras chaves VAPID (as chaves mudaram): não serve, refaz-se.
    if (subscription && !sameKey(subscription, key)) {
      await subscription.unsubscribe().catch(() => false);
      subscription = null;
    }
    subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  } catch {
    return "error";
  }

  const saved = await saveSubscription(subscription);
  if (saved !== "ok") {
    // Sem registo no servidor a subscrição não serve: desfaz, para o estado mostrado ser o real.
    await subscription.unsubscribe().catch(() => false);
    return saved;
  }
  return "subscribed";
}

/** Desliga os avisos neste telemóvel: cancela no browser e apaga no servidor. Não lança erros. */
export async function disablePush(timeoutMs = 5000): Promise<void> {
  const subscription = await withTimeout(currentSubscription(), timeoutMs, null);
  if (!subscription) return;
  const { endpoint } = subscription;
  // Servidor e browser em paralelo. O DELETE precisa da sessão: signOut() chama isto antes de sair.
  await Promise.allSettled([send("DELETE", { endpoint }, timeoutMs), subscription.unsubscribe()]);
}
