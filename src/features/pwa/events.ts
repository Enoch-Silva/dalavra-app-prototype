"use client";

// Marcos usados para decidir quando sugerir instalar a app e ativar avisos (Fase 10).
const ORDER_SENT = "dalavra:pedido-enviado";
const VISITS = "dalavra:visitas";

/** Chamar quando um pedido é enviado com sucesso. */
export function markOrderSent() {
  try {
    localStorage.setItem(ORDER_SENT, new Date().toISOString());
    window.dispatchEvent(new Event(ORDER_SENT));
  } catch {
    // modo privado: ignora
  }
}

export function hasSentOrder(): boolean {
  try {
    return !!localStorage.getItem(ORDER_SENT);
  } catch {
    return false;
  }
}

/** Lembra que já há pedidos (vindo do servidor), sem disparar o evento de «acabou de enviar». */
export function rememberOrderSent() {
  try {
    if (!localStorage.getItem(ORDER_SENT)) localStorage.setItem(ORDER_SENT, new Date().toISOString());
  } catch {
    // modo privado: ignora
  }
}

export const ORDER_SENT_EVENT = ORDER_SENT;
export const VISITS_KEY = VISITS;
