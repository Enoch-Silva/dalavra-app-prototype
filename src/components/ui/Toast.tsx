"use client";

import { CheckCircle2, AlertTriangle, X } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type ToastTone = "ok" | "error" | "info";
type ToastItem = { id: number; message: ReactNode; tone: ToastTone; action?: { label: string; onClick: () => void } };
type ToastApi = {
  show: (message: ReactNode, opts?: { tone?: ToastTone; action?: ToastItem["action"]; duration?: number }) => void;
  success: (message: ReactNode) => void;
  error: (message: ReactNode) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const next = useRef(1);

  const dismiss = useCallback((id: number) => setItems((all) => all.filter((t) => t.id !== id)), []);

  const show = useCallback<ToastApi["show"]>(
    (message, opts) => {
      const id = next.current++;
      setItems((all) => [...all.slice(-2), { id, message, tone: opts?.tone ?? "info", action: opts?.action }]);
      window.setTimeout(() => dismiss(id), opts?.duration ?? 5000);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({ show, success: (m) => show(m, { tone: "ok" }), error: (m) => show(m, { tone: "error", duration: 7000 }) }),
    [show],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role={t.tone === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex w-full max-w-[420px] items-center gap-2.5 rounded-[20px] py-2 pr-2 pl-4 text-[13px] font-medium shadow-sheet",
              t.tone === "error" ? "bg-bad-bg text-bad-ink" : "on-dark bg-bar text-bar-text",
            )}
          >
            {t.tone === "ok" && <CheckCircle2 size={18} aria-hidden className="shrink-0 text-sprout" />}
            {t.tone === "error" && <AlertTriangle size={18} aria-hidden className="shrink-0" />}
            <span className="min-w-0 flex-1">{t.message}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action?.onClick();
                  dismiss(t.id);
                }}
                className="min-h-11 shrink-0 rounded-[14px] px-3 font-semibold text-sprout hover:underline"
              >
                {t.action.label}
              </button>
            )}
            <button type="button" aria-label="Fechar aviso" onClick={() => dismiss(t.id)} className="flex size-11 shrink-0 items-center justify-center rounded-[14px] hover:underline">
              <X size={16} aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast fora do ToastProvider");
  return ctx;
}
