"use client";

import { useSyncExternalStore } from "react";

// «Hoje, 10:32», «Levantamento hoje»: precisam da hora atual, que muda de minuto a minuto.
// useSyncExternalStore evita ler o relógio durante a renderização e corrige a diferença
// entre a hora do servidor e a do telemóvel depois da hidratação.

const MINUTE = 60_000;

function subscribe(onChange: () => void) {
  const id = window.setInterval(onChange, MINUTE);
  return () => window.clearInterval(id);
}

function currentMinute() {
  return Math.floor(Date.now() / MINUTE);
}

export function useNow(): Date {
  const minute = useSyncExternalStore(subscribe, currentMinute, currentMinute);
  return new Date(minute * MINUTE);
}
