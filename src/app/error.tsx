"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { FullPageMessage } from "@/features/conta/FullPageMessage";

/** Erro numa página (Fase 11, por desenhar). O registo não leva dados pessoais: só o digest. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const digest = error instanceof Error && "digest" in error ? (error as Error & { digest?: string }).digest : undefined;
    console.error("Erro na página", digest ?? "");
  }, [error]);

  return (
    <FullPageMessage
      tone="warn"
      icon={<AlertTriangle size={28} />}
      title="Algo correu mal"
      actions={
        <>
          <Button size="lg" block onClick={() => retry()}>
            Tentar outra vez
          </Button>
          <ButtonLink href="/" variant="soft" size="lg" block>
            Ir para o início
          </ButtonLink>
        </>
      }
    >
      Não foi possível mostrar esta página. Verifique a ligação e tente outra vez.
    </FullPageMessage>
  );
}
