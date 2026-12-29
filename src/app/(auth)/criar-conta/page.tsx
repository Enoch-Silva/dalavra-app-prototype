import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import { AuthLink, AuthTabs } from "@/features/conta/AuthLinks";
import { SignupForm } from "@/features/conta/SignupForm";

export const metadata: Metadata = { title: "Criar conta" };

/** 07 (telemóvel) e w05 com o separador «Criar conta» (web). */
export default function CriarContaPage() {
  return (
    <div className="flex flex-1 flex-col px-5 pt-3.5 pb-[18px] lg:gap-[18px] lg:p-0">
      <AuthLink
        href="/entrar"
        aria-label="Voltar"
        className="-ml-1 flex size-11 items-center justify-center self-start rounded-[14px] bg-fill text-ink lg:hidden"
      >
        <ChevronLeft size={20} aria-hidden />
      </AuthLink>
      <AuthTabs current="criar-conta" />

      <div className="flex flex-col gap-1.5 pt-2.5 pb-[18px] lg:gap-0 lg:p-0">
        <h1 className="m-0 text-[29px] leading-9 font-semibold tracking-[-0.025em] lg:text-[24px] lg:leading-[1.22] lg:tracking-[-0.01em]">Criar conta</h1>
        <p className="m-0 text-[13px] leading-[21px] text-ink2 lg:text-ink3">Comece como comprador. Se tiver produção, pode ativar o perfil de produtor depois.</p>
      </div>

      <SignupForm />

      <div className="mt-auto flex items-center justify-center gap-1.5 pt-[26px] text-ink2 lg:hidden">
        <span className="text-[14px]">Já tem conta?</span>
        <AuthLink
          href="/entrar"
          className="inline-flex h-11 items-center text-[14px] font-semibold text-link no-underline"
        >
          Entrar
        </AuthLink>
      </div>
    </div>
  );
}
