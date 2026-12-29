import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { LoadingText, Skeleton } from "@/components/ui/Skeleton";
import { getUserId } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { authErrorMessage } from "@/features/conta/auth-errors";
import { NewPasswordForm } from "@/features/conta/NewPasswordForm";

export const metadata: Metadata = { title: "Nova palavra-passe" };

/** Nova palavra-passe (por desenhar; secção 9). Chega-se pelo link de /recuperar. */
export default function NovaPalavraPassePage() {
  return (
    <div className="flex flex-1 flex-col px-6 pt-[72px] pb-7 lg:gap-[18px] lg:p-0">
      <div className="flex flex-col gap-1.5 pb-6 lg:gap-1 lg:p-0">
        <h1 className="m-0 text-[29px] leading-9 font-semibold tracking-[-0.025em] lg:text-[24px] lg:leading-[1.22] lg:tracking-[-0.01em]">Nova palavra-passe</h1>
        <p className="m-0 text-[13px] leading-[21px] text-ink2 lg:text-ink3">Escolha uma palavra-passe nova para a sua conta.</p>
      </div>
      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            <LoadingText />
            <Skeleton className="h-[74px]" />
            <Skeleton className="h-[54px] rounded-2xl" />
          </div>
        }
      >
        <NewPasswordGate />
      </Suspense>
    </div>
  );
}

/** Sem sessão (link expirado ou aberto noutro browser) não dá para mudar: pede-se outro link. */
async function NewPasswordGate() {
  const userId = await getUserId(await createClient());
  if (!userId) {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="danger" role="alert">
          {authErrorMessage({ code: "otp_expired" })}
        </Notice>
        <ButtonLink href="/recuperar" size="lg" block>
          Pedir outro link
        </ButtonLink>
      </div>
    );
  }
  return <NewPasswordForm />;
}
