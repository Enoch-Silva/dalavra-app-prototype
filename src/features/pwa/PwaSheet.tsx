"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { IconButton } from "@/components/ui";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Título com o botão «Fechar» (24 e 25). Sem ele, a folha traz o seu cabeçalho e usa `labelledBy` (23). */
  title?: string;
  /** id do título (h2) dentro da folha, quando não há `title`. */
  labelledBy?: string;
  children: ReactNode;
};

/**
 * Folha dos convites 23, 24 e 25: como o BottomSheet (dialog nativo, prende o foco, Esc fecha,
 * devolve o foco), mas monta-se já aberta e só chama `onClose` quando é a pessoa a fechar: fechar
 * por código (depois de instalar ou ativar) não conta como dispensar o convite.
 * No web (≥ 1024 px) fica um diálogo centrado.
 */
export function PwaSheet({ open, onClose, title, labelledBy, children }: Props) {
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    // A rota pode ficar escondida (Activity) em vez de desmontada: fechar aqui não deixa a página inerte.
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={title ? titleId : labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        onCloseRef.current();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-[30px] bg-bg p-0 text-ink backdrop:bg-[rgba(6,12,4,0.56)] open:flex open:flex-col lg:m-auto lg:max-w-[440px] lg:rounded-[30px]"
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pt-3 pb-[max(22px,env(safe-area-inset-bottom))] lg:px-6 lg:pt-6">
        <span aria-hidden="true" className="h-1 w-10 shrink-0 self-center rounded-full bg-line lg:hidden" />
        {title && (
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className="m-0 text-[21px] font-semibold tracking-[-0.01em]">
              {title}
            </h2>
            <IconButton label="Fechar" variant="soft" onClick={() => onCloseRef.current()}>
              <X size={20} aria-hidden />
            </IconButton>
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}
