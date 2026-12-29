import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import { AuthLink } from "@/features/conta/AuthLinks";
import { RecoverForm } from "@/features/conta/RecoverForm";

export const metadata: Metadata = { title: "Recuperar palavra-passe" };

/** Recuperar palavra-passe (por desenhar; secção 9). Mesmo esqueleto do 07. */
export default function RecuperarPage() {
  return (
    <div className="flex flex-1 flex-col px-5 pt-3.5 pb-[18px] lg:gap-[18px] lg:p-0">
      <AuthLink
        href="/entrar"
        aria-label="Voltar"
        className="-ml-1 flex size-11 items-center justify-center self-start rounded-[14px] bg-fill text-ink lg:hidden"
      >
        <ChevronLeft size={20} aria-hidden />
      </AuthLink>

      <div className="flex flex-col gap-1.5 pt-2.5 pb-[18px] lg:gap-0 lg:p-0">
        <h1 className="m-0 text-[29px] leading-9 font-semibold tracking-[-0.025em] lg:text-[24px] lg:leading-[1.22] lg:tracking-[-0.01em]">Recuperar palavra-passe</h1>
        <p className="m-0 text-[13px] leading-[21px] text-ink2 lg:text-ink3">
          Indique o e-mail da conta. Enviamos um link para escolher uma palavra-passe nova.
        </p>
      </div>

      <RecoverForm />
    </div>
  );
}
