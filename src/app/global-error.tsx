"use client";

import { AlertTriangle } from "lucide-react";
import { FullPageMessage } from "@/features/conta/FullPageMessage";
import "./globals.css";

/**
 * Erro no layout raiz (Fase 11, por desenhar). Substitui o documento inteiro: tem o seu
 * <html>, os estilos globais e ligações normais (<a>), porque o router pode não estar disponível.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pt">
      <body className="min-h-full bg-bg font-sans text-ink antialiased">
        <title>Algo correu mal · daLavra</title>
        <FullPageMessage
          tone="warn"
          icon={<AlertTriangle size={28} />}
          title="Algo correu mal"
          actions={
            <>
              <button
                type="button"
                onClick={() => retry()}
                className="inline-flex h-[54px] w-full items-center justify-center rounded-full bg-primary px-6 text-[15px] font-semibold text-on-primary"
              >
                Tentar outra vez
              </button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- o router pode ter falhado: recarregar a página inteira */}
              <a
                href="/"
                className="inline-flex h-[54px] w-full items-center justify-center rounded-full border border-line bg-surface px-6 text-[15px] font-semibold text-ink no-underline hover:bg-fill"
              >
                Ir para o início
              </a>
            </>
          }
        >
          Não foi possível abrir o daLavra. Verifique a ligação e tente outra vez.
        </FullPageMessage>
      </body>
    </html>
  );
}
