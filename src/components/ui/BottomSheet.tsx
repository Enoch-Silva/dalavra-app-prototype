"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type Props = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  /** Rodapé fixo (botões). */
  footer?: ReactNode;
  className?: string;
  /** Largura do diálogo no web. */
  size?: "sm" | "md" | "lg";
};

const widths = { sm: "lg:max-w-[420px]", md: "lg:max-w-[520px]", lg: "lg:max-w-[640px]" };

/**
 * Folha inferior no telemóvel (raio 30 px em cima) e diálogo centrado no web.
 * Usa <dialog> nativo: prende o foco, fecha com Esc e devolve o foco ao botão que a abriu.
 */
export function BottomSheet({ open, onClose, title, children, footer, className, size = "md" }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    // Com Cache Components a rota fica escondida (Activity) em vez de desmontada:
    // fechar aqui evita deixar a página inerte por baixo.
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => onCloseRef.current()}
      onCancel={(e) => {
        e.preventDefault();
        onCloseRef.current();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
      className={cn(
        "m-0 mt-auto max-h-[92dvh] w-full max-w-none bg-bg p-0 text-ink backdrop:bg-[rgba(6,12,4,0.56)]",
        "rounded-t-[30px] lg:m-auto lg:rounded-[30px]",
        widths[size],
        "open:flex open:flex-col",
        className,
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pt-3 pb-[22px] lg:px-6 lg:pt-6">
        <span aria-hidden="true" className="h-1 w-10 shrink-0 self-center rounded-full bg-line lg:hidden" />
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="m-0 text-[21px] font-semibold tracking-[-0.01em]">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={() => onCloseRef.current()}
            className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-fill text-ink"
          >
            <X size={20} aria-hidden />
          </button>
        </div>
        {children}
      </div>
      {footer && <div className="px-5 pb-[max(22px,env(safe-area-inset-bottom))] lg:px-6">{footer}</div>}
    </dialog>
  );
}
