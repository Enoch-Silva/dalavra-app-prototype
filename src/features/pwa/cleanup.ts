"use client";

import { isPublicCache } from "./cache-rules";
import { disablePush } from "./push";

// Chamado por signOut() em src/features/conta/sign-out.ts, antes de terminar a sessão.
// Nenhuma das duas lança erros nem demora mais de uns segundos: sair nunca falha por causa disto.

/** Apaga a subscrição de avisos deste telemóvel (no browser e no servidor). */
export async function unsubscribePush(): Promise<void> {
  try {
    await disablePush(4000);
  } catch {
    // sem rede ou sem service worker: o servidor apaga a subscrição quando o serviço responder 410
  }
}

/**
 * Apaga as caches do service worker que possam ter dados da conta. Ficam só as públicas:
 * fotos, JS/CSS, fontes e o precache (página sem rede). As páginas guardadas também saem.
 */
export async function clearPrivateCaches(): Promise<void> {
  try {
    if (typeof caches === "undefined") return;
    const names = await caches.keys();
    await Promise.all(names.filter((name) => !isPublicCache(name)).map((name) => caches.delete(name)));
  } catch {
    // modo privado ou Cache Storage indisponível
  }
}
