"use client";

import { Camera, ChevronLeft, ChevronRight, ImageIcon, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Spinner } from "@/components/ui";
import type { Compressed } from "@/lib/images";
import { MAX_PHOTOS, moveAnnouncement } from "./photos";

export type PhotoItem =
  | { key: string; kind: "existing"; path: string; preview: string }
  | {
      key: string;
      kind: "new";
      /** Nome do ficheiro no Storage: {uuid}.webp e {uuid}-400.webp */
      uuid: string;
      preview: string;
      status: "compressing" | "ready" | "error";
      small?: Compressed;
      large?: Compressed;
    };

type Props = {
  items: PhotoItem[];
  productName: string;
  onFiles: (files: File[]) => void;
  onRemove: (index: number) => void;
  onMove: (index: number, delta: -1 | 1) => void;
  disabled?: boolean;
  error?: string;
};

const addTile =
  "flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-[20px] bg-surface p-1 text-[12px] font-semibold text-link transition hover:brightness-95 disabled:opacity-50 lg:rounded-[22px] lg:bg-fill lg:text-ink";

/**
 * Fotos do produto (13, w10): até 4, a primeira é a principal.
 * Ordenar com os botões ‹ › por baixo de cada foto (também por teclado).
 */
export function PhotoPicker({ items, productName, onFiles, onRemove, onMove, disabled, error }: Props) {
  const legendId = useId();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const moveButtons = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<{ key: string; delta: -1 | 1 } | null>(null);
  const [announcement, setAnnouncement] = useState("");

  // Depois de mover, o foco fica no mesmo botão da foto movida (ou no outro, se este ficou inativo).
  useEffect(() => {
    const pending = pendingFocus.current;
    if (!pending) return;
    pendingFocus.current = null;
    const index = items.findIndex((i) => i.key === pending.key);
    if (index < 0) return;
    const atEdge = pending.delta === -1 ? index === 0 : index === items.length - 1;
    const delta = atEdge ? -pending.delta : pending.delta;
    moveButtons.current.get(`${pending.key}:${delta}`)?.focus();
  }, [items]);

  function move(index: number, delta: -1 | 1) {
    pendingFocus.current = { key: items[index].key, delta };
    onMove(index, delta);
    setAnnouncement(moveAnnouncement(index + delta, items.length));
  }

  function remove(index: number) {
    onRemove(index);
    setAnnouncement(index === 0 && items.length > 1 ? "Foto removida. A seguinte passou a ser a principal." : "Foto removida.");
  }

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/") || f.type === "");
    e.target.value = "";
    if (files.length > 0) onFiles(files);
  }

  const full = items.length >= MAX_PHOTOS;
  const label = productName.trim() || "produto";

  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0" aria-describedby={`${legendId}-ajuda`}>
      <legend className="mb-2 p-0 text-[13px] font-medium lg:text-[16px] lg:font-semibold">Fotos</legend>
      <ul className="m-0 grid list-none grid-cols-3 gap-2 p-0 lg:grid-cols-[repeat(auto-fill,minmax(130px,1fr))] lg:gap-2.5">
        {items.map((item, index) => (
          <li key={item.key} className="flex min-w-0 flex-col gap-1">
            <div className="relative aspect-square overflow-hidden rounded-[20px] bg-fill lg:rounded-[22px]">
              {/* eslint-disable-next-line @next/next/no-img-element -- pré-visualização local (blob:) ou já comprimida */}
              <img
                src={item.preview}
                alt={index === 0 ? `Foto principal: ${label}` : `Foto ${index + 1}: ${label}`}
                className="block size-full object-cover"
              />
              {index === 0 && (
                <span className="absolute bottom-2 left-2 inline-flex h-[22px] items-center rounded-[7px] bg-tag px-2 text-[11px] font-semibold text-tag-ink">
                  Principal
                </span>
              )}
              {item.kind === "new" && item.status === "compressing" && (
                <span className="absolute inset-0 flex items-center justify-center bg-bar/70 text-bar-text">
                  <Spinner className="size-6" />
                  <span className="sr-only">A preparar a foto…</span>
                </span>
              )}
              {item.kind === "new" && item.status === "error" && (
                <span className="absolute inset-x-1 bottom-1 rounded-lg bg-bad-bg px-1.5 py-1 text-center text-[10px] font-semibold text-bad-ink">
                  Não foi possível ler a foto
                </span>
              )}
              <button
                type="button"
                onClick={() => remove(index)}
                disabled={disabled}
                aria-label={`Remover foto ${index + 1}`}
                className="absolute top-0 right-0 flex size-11 items-center justify-center text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)] disabled:opacity-50"
              >
                <X size={18} aria-hidden />
              </button>
            </div>
            {items.length > 1 && (
              <div className="flex justify-center">
                {([-1, 1] as const).map((delta) => (
                  <button
                    key={delta}
                    ref={(el) => {
                      const k = `${item.key}:${delta}`;
                      if (el) moveButtons.current.set(k, el);
                      else moveButtons.current.delete(k);
                    }}
                    type="button"
                    onClick={() => move(index, delta)}
                    disabled={disabled || (delta === -1 ? index === 0 : index === items.length - 1)}
                    aria-label={`Mover foto ${index + 1} para a ${delta === -1 ? "esquerda" : "direita"}`}
                    title={delta === -1 ? "Mover para a esquerda" : "Mover para a direita"}
                    className="flex size-11 items-center justify-center rounded-[14px] text-ink2 hover:bg-fill disabled:opacity-30"
                  >
                    {delta === -1 ? <ChevronLeft size={20} aria-hidden /> : <ChevronRight size={20} aria-hidden />}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
        {!full && (
          <>
            <li className="order-1 lg:order-2">
              <button type="button" className={addTile} disabled={disabled} onClick={() => cameraRef.current?.click()}>
                <Camera size={24} aria-hidden />
                Tirar foto
              </button>
            </li>
            <li className="order-2 lg:order-1">
              <button type="button" className={addTile} disabled={disabled} onClick={() => galleryRef.current?.click()}>
                <ImageIcon size={24} aria-hidden />
                <span className="lg:hidden">Da galeria</span>
                <span className="hidden lg:inline">Carregar foto</span>
              </button>
            </li>
          </>
        )}
      </ul>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden tabIndex={-1} onChange={pick} />
      <input ref={galleryRef} type="file" accept="image/*" multiple hidden tabIndex={-1} onChange={pick} />
      {error ? (
        <span id={`${legendId}-ajuda`} role="alert" className="text-[12px] text-bad-ink">
          {error}
        </span>
      ) : (
        <span id={`${legendId}-ajuda`} className="text-[12px] text-ink3">
          <span className="lg:hidden">Até 4 fotos. A primeira aparece no catálogo.</span>
          <span className="hidden lg:inline">Até 4 fotos (JPG ou PNG). A primeira aparece no catálogo.</span>
        </span>
      )}
      <span aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </fieldset>
  );
}
