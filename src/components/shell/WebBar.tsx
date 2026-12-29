import type { ReactNode } from "react";

/** Botões de ícone dentro da barra: sem fundo até passar o rato. */
export const barButton = "size-11 rounded-[15px] bg-transparent text-ink2 hover:bg-fill hover:text-ink";

/** Botões com texto: suaves. O verde forte fica só no último elemento (perfil ou «Entrar»). */
export const barAction = "inline-flex h-11 shrink-0 items-center gap-2 rounded-[15px] bg-fill px-4 text-[14px] font-semibold text-ink no-underline transition-colors hover:bg-line";

/**
 * Cabeçalho web (≥ 1024 px): barra clara a toda a largura, fixa no topo, igual para comprador e produtor.
 * O espaço que tapa está em scroll-padding-top, no globals.css.
 */
export function WebBar({ children }: { children: ReactNode }) {
  return (
    <header className="sticky top-0 z-40 hidden border-b border-line bg-surface lg:block">
      <div className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-2 px-6">{children}</div>
    </header>
  );
}
