"use client";

import { useEffect } from "react";
import { flushPendingOutbox } from "./send";

/**
 * Envia a fila do chat ao abrir a app, quando a rede volta e quando a app volta a ficar visível.
 * Montado uma vez em src/app/providers.tsx. Não usa Background Sync (o iPhone não o tem).
 */
export function OutboxSync() {
  useEffect(() => {
    const flush = () => void flushPendingOutbox();
    const onVisible = () => {
      if (document.visibilityState === "visible") flush();
    };
    flush();
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
