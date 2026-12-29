import { ChevronLeft, MailCheck } from "lucide-react";
import type { Metadata } from "next";
import { Notice } from "@/components/ui/Notice";
import { AuthLink } from "@/features/conta/AuthLinks";
import { PendingEmailText, ResendConfirmation } from "@/features/conta/ConfirmEmail";

export const metadata: Metadata = { title: "Confirme o seu e-mail" };

/** «Confirme o seu e-mail» (por desenhar; secção 9): depois de criar conta. */
export default function ConfirmarEmailPage() {
  return (
    <div className="flex flex-1 flex-col px-5 pt-3.5 pb-[18px] lg:gap-[18px] lg:p-0">
      <AuthLink
        href="/criar-conta"
        aria-label="Voltar"
        className="-ml-1 flex size-11 items-center justify-center self-start rounded-[14px] bg-fill text-ink lg:hidden"
      >
        <ChevronLeft size={20} aria-hidden />
      </AuthLink>

      <div className="flex flex-col items-center gap-3.5 pt-6 pb-8 text-center lg:pt-2 lg:pb-0">
        <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-[22px] bg-fill text-link">
          <MailCheck size={30} />
        </span>
        <div className="flex flex-col gap-1.5">
          <h1 className="m-0 text-[29px] leading-9 font-semibold tracking-[-0.025em] lg:text-[24px] lg:leading-[1.22] lg:tracking-[-0.01em]">Confirme o seu e-mail</h1>
          <PendingEmailText />
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <Notice tone="help">Não encontra o e-mail? Veja na pasta de spam. O link só funciona uma vez.</Notice>
        <ResendConfirmation />
        <AuthLink
          href="/entrar"
          className="inline-flex min-h-11 items-center justify-center text-[15px] font-semibold text-link no-underline"
        >
          Entrar
        </AuthLink>
      </div>
    </div>
  );
}
