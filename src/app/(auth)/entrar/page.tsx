import { X } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { IconLink } from "@/components/ui/IconButton";
import { LogoMark } from "@/components/ui/icons";
import { AuthLink, AuthTabs, LinkErrorNotice } from "@/features/conta/AuthLinks";
import { LoginForm } from "@/features/conta/LoginForm";

export const metadata: Metadata = { title: "Entrar" };

/** 06 (telemóvel) e w05 com o separador «Entrar» (web). */
export default function EntrarPage() {
  return (
    <div className="flex flex-1 flex-col lg:gap-[18px]">
      <div className="relative shrink-0 lg:hidden">
        <Image src="/campo-hero.jpg" alt="" width={600} height={232} sizes="(min-width: 1024px) 1px, 440px" className="block h-[232px] w-full object-cover" />
        <IconLink href="/" label="Fechar e voltar ao catálogo" variant="surface" className="absolute top-4 left-4">
          <X size={20} aria-hidden />
        </IconLink>
        <span className="absolute -bottom-7 left-5 block rounded-[22px] bg-bg p-1">
          <LogoMark size={64} />
        </span>
      </div>
      <AuthTabs current="entrar" />

      <div className="px-5 pt-[46px] pb-5 lg:hidden">
        <h1 className="m-0 text-[29px] leading-9 font-semibold tracking-[-0.025em]">Entrar no daLavra</h1>
        <p className="m-0 mt-1.5 text-[13px] leading-[21px] text-ink2">Precisa de uma conta para enviar pedidos e acompanhar pagamentos.</p>
      </div>
      <div className="hidden lg:block">
        <h1 className="m-0 text-[24px] leading-[1.22] font-semibold tracking-[-0.01em]">Bem-vindo de volta</h1>
        <p className="m-0 text-[13px] leading-[1.55] text-ink3">Entre para enviar pedidos e falar com os produtores.</p>
      </div>

      <LinkErrorNotice className="mx-5 mb-4 lg:m-0" />
      <div className="px-5 lg:px-0">
        <LoginForm />
      </div>
      <p className="m-0 hidden text-center text-[12px] leading-[1.55] text-ink3 lg:block">
        Pode ver os produtos sem conta. Precisa de conta para enviar pedidos.
      </p>

      <div className="mt-auto flex items-center justify-center gap-1.5 px-5 pt-[30px] pb-[18px] text-[14px] text-ink2 lg:hidden">
        Ainda não tem conta?
        <AuthLink href="/criar-conta" className="inline-flex min-h-11 items-center font-semibold text-link no-underline">
          Criar conta
        </AuthLink>
      </div>
    </div>
  );
}
