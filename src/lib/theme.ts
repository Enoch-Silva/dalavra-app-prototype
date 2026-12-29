"use client";

import { useSyncExternalStore } from "react";
import { THEME_BG, THEME_KEY, isTheme, type Theme } from "./theme-script";

// Tema claro, escuro ou automático (plano, secção 3). A escolha fica no aparelho, em localStorage.
// O `auto` é resolvido no CSS; aqui só se lê o sistema para o botão sol/lua e para o theme-color.

const EVENT = "dalavra:tema";
const DARK = "(prefers-color-scheme: dark)";

function readTheme(): Theme {
  const value = document.documentElement.dataset.tema;
  return isTheme(value) ? value : "auto";
}

export function isDark(theme: Theme, systemDark: boolean): boolean {
  return theme === "escuro" || (theme === "auto" && systemDark);
}

/** As duas entradas de theme-color seguem o sistema; com o tema forçado, ficam as duas com a mesma cor. */
export function syncThemeColor() {
  const theme = readTheme();
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    meta.content = THEME_BG[isDark(theme, !!meta.getAttribute("media")?.includes("dark")) ? "escuro" : "claro"];
  });
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.tema = theme;
  try {
    if (theme === "auto") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Sem armazenamento (navegação privada): vale até fechar a página.
  }
  syncThemeColor();
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia(DARK);
  // Outra aba mudou o tema.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_KEY && e.key !== null) return;
    document.documentElement.dataset.tema = isTheme(e.newValue) ? e.newValue : "auto";
    syncThemeColor();
    onChange();
  };
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onStorage);
  media.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onStorage);
    media.removeEventListener("change", onChange);
  };
}

/** Escolha guardada: claro, escuro ou auto. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, readTheme, () => "auto");
}

/** O que está visível agora. */
export function useDarkVisible(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => isDark(readTheme(), window.matchMedia(DARK).matches),
    () => false,
  );
}
