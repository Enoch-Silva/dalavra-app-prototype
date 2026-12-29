import type { ReactNode } from "react";
import { Notice } from "@/components/ui/Notice";
import { TopBar } from "@/components/ui/TopBar";

/**
 * Ajuda, Termos e Privacidade (Fase 11, por desenhar). Os textos finais são do dono
 * do projeto: até lá a página só diz que o texto está em revisão.
 */
export function InfoPage({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col">
      <TopBar title={title} backHref="/" backLabel="Voltar ao início" />
      <article className="flex flex-col gap-4 px-4 pt-2 pb-8 lg:mx-auto lg:w-full lg:max-w-[760px] lg:rounded-[26px] lg:bg-surface lg:p-6">
        <h1 className="m-0 hidden text-[34px] leading-[1.22] font-semibold tracking-[-0.025em] lg:block">{title}</h1>
        <Notice tone="info" role="status" title="Texto em revisão">
          Esta página ainda não tem o texto final. Volte mais tarde.
        </Notice>
        {children}
      </article>
    </div>
  );
}
