import type { ReactNode } from "react";
import { PwaPrompts } from "@/features/pwa/PwaPrompts";
import { BottomNav } from "./BottomNav";
import { Footer } from "./Footer";
import { WebHeader } from "./WebHeader";

/**
 * Comprador. Telemóvel: cada ecrã tem o seu cabeçalho (TopBar) e há navegação inferior nos ecrãs de topo.
 * Web (≥ 1024 px): cabeçalho e rodapé; conteúdo até 1200 px.
 */
export function BuyerShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-bg">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-2xl focus:bg-surface focus:px-4 focus:py-2">
        Saltar para o conteúdo
      </a>
      <WebHeader />
      <main id="conteudo" className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col lg:px-6 lg:pt-6 lg:pb-12">
        {children}
      </main>
      <Footer photo />
      <BottomNav mode="buyer" />
      <PwaPrompts />
    </div>
  );
}
