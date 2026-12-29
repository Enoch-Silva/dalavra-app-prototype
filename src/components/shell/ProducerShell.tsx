import type { ReactNode } from "react";
import { PwaPrompts } from "@/features/pwa/PwaPrompts";
import { BottomNav } from "./BottomNav";
import { Footer } from "./Footer";
import { ProducerHeader, ProducerSidebar } from "./ProducerNav";

/** Produtor. Telemóvel: navegação inferior. Web: cabeçalho com «Modo comprador» e menu lateral. */
export function ProducerShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-2xl focus:bg-surface focus:px-4 focus:py-2">
        Saltar para o conteúdo
      </a>
      <ProducerHeader />
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 items-start gap-7 lg:px-6 lg:pt-6 lg:pb-12">
        <ProducerSidebar />
        <main id="conteudo" className="flex min-w-0 flex-1 flex-col">
          {children}
        </main>
      </div>
      <Footer />
      <BottomNav mode="producer" />
      <PwaPrompts />
    </div>
  );
}
