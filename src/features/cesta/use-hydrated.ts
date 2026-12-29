"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * false no servidor e na hidratação; true depois. A cesta vive em localStorage:
 * desenhá-la antes disto daria HTML diferente entre o servidor e o browser.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
