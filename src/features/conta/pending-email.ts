"use client";

import { useSyncExternalStore } from "react";

// E-mail de quem acabou de criar conta, para o ecrã «Confirme o seu e-mail».
// Fica só nesta sessão do browser (não vai na barra de endereço nem no histórico).
const KEY = "dalavra:email-por-confirmar";

export function setPendingEmail(email: string) {
  try {
    sessionStorage.setItem(KEY, email);
  } catch {
    // Navegação privada sem armazenamento: o ecrã mostra o texto sem o e-mail.
  }
}

function read(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

const noop = () => () => {};

export function usePendingEmail(): string | null {
  return useSyncExternalStore(noop, read, () => null);
}
