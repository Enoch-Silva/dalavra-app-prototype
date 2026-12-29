"use client";

import { useSyncExternalStore } from "react";
import type { CatalogProduct } from "./types";

// Ecrã 26 (catálogo sem rede): «Vistos recentemente» e a hora dos dados guardados,
// no localStorage do telemóvel. Só dados públicos do catálogo.

export const RECENT_KEY = "dalavra-vistos";
export const SAVED_AT_KEY = "dalavra-catalogo-hora";
export const RECENT_MAX = 12;

export type RecentProduct = CatalogProduct & { viewedAt: number };

const EMPTY: RecentProduct[] = [];

/** Põe o produto à frente, sem repetidos, e guarda no máximo `max`. */
export function pushRecent(list: RecentProduct[], item: CatalogProduct, now: number, max = RECENT_MAX): RecentProduct[] {
  return [{ ...item, viewedAt: now }, ...list.filter((p) => p.id !== item.id)].slice(0, max);
}

function isRecent(x: unknown): x is RecentProduct {
  if (!x || typeof x !== "object") return false;
  const p = x as Record<string, unknown>;
  return (
    typeof p.id === "string" &&
    typeof p.name === "string" &&
    typeof p.price === "number" &&
    typeof p.unit === "string" &&
    typeof p.producerId === "string" &&
    typeof p.producerName === "string" &&
    typeof p.stock === "number"
  );
}

/** Lê o que está guardado, ignorando entradas estragadas. */
export function parseRecent(raw: string | null): RecentProduct[] {
  if (!raw) return EMPTY;
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isRecent).slice(0, RECENT_MAX) : EMPTY;
  } catch {
    return EMPTY;
  }
}

function getItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function setItem(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Sem espaço ou modo privado: segue sem guardar.
  }
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === RECENT_KEY || e.key === SAVED_AT_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

let cachedRaw: string | null | undefined;
let cachedList: RecentProduct[] = EMPTY;

function readRecent(): RecentProduct[] {
  const raw = getItem(RECENT_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedList = parseRecent(raw);
  }
  return cachedList;
}

/** Chamado ao abrir o detalhe de um produto. */
export function rememberProduct(item: CatalogProduct) {
  setItem(RECENT_KEY, JSON.stringify(pushRecent(readRecent(), item, Date.now())));
  notify();
}

export function useRecentlyViewed(): RecentProduct[] {
  return useSyncExternalStore(subscribe, readRecent, () => EMPTY);
}

/** Hora (ISO) a que a lista do catálogo foi carregada. */
export function rememberCatalogTime(iso: string) {
  if (getItem(SAVED_AT_KEY) === iso) return;
  setItem(SAVED_AT_KEY, iso);
  notify();
}

export function useCatalogSavedAt(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => getItem(SAVED_AT_KEY),
    () => null,
  );
}
