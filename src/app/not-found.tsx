import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";
import { FullPageMessage } from "@/features/conta/FullPageMessage";

export const metadata: Metadata = { title: "Página não encontrada" };

/** 404 (Fase 11, por desenhar). */
export default function NotFound() {
  return (
    <FullPageMessage
      icon={<SearchX size={28} />}
      title="Página não encontrada"
      actions={
        <ButtonLink href="/" size="lg" block>
          Ir para o início
        </ButtonLink>
      }
    >
      O endereço pode estar errado ou a página já não existe.
    </FullPageMessage>
  );
}
