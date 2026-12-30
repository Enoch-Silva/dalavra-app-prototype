import type { ReactNode } from "react";

/** Botões de ícone dentro da barra: sem fundo até passar o rato. */
export const barButton = "size-11 rounded-full bg-transparent text-ink2 hover:bg-fill hover:text-ink";

/** Ações com ícone e texto (cesta, modo comprador): leves como a navegação, para só «Entrar» ser um botão cheio. */
export const barAction = "inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-transparent px-3.5 text-[14px] font-semibold text-ink no-underline transition-colors hover:bg-fill";

/** Traço fino entre as ações e a conta (perfil ou «Entrar»). */
export function BarDivider() {
  return <span aria-hidden="true" className="mr-2 h-6 w-px shrink-0 bg-line" />;
}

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
