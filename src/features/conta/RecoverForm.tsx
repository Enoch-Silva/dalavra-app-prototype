"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { authErrorMessage } from "./auth-errors";
import { AuthLink } from "./AuthLinks";
import { confirmRedirectUrl } from "./redirects";
import { recoverSchema } from "./schemas";

/** Recuperar palavra-passe (por desenhar): pede o e-mail e envia o link. */
export function RecoverForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(recoverSchema), defaultValues: { email: "" } });

  async function onSubmit({ email }: { email: string }) {
    setFormError(null);
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: confirmRedirectUrl(publicEnv().NEXT_PUBLIC_SITE_URL, "/nova-palavra-passe"),
    });
    if (error) {
      setFormError(authErrorMessage(error));
      return;
    }
    setSentTo(email);
  }

  const backLink = (
    <AuthLink
      href="/entrar"
      className="inline-flex min-h-11 items-center justify-center text-[14px] font-semibold text-link no-underline"
    >
      Voltar a entrar
    </AuthLink>
  );

  if (sentTo) {
    return (
      <div className="flex flex-col gap-3.5 lg:gap-[18px]">
        {/* Não diz se a conta existe: a mesma resposta para qualquer e-mail. */}
        <Notice tone="ok" role="status" title="Veja o seu e-mail">
          Se houver uma conta com {sentTo}, vai receber um link para escolher uma palavra-passe nova. Veja também a pasta de spam.
        </Notice>
        <Button variant="soft" size="lg" block onClick={() => setSentTo(null)}>
          Enviar outra vez
        </Button>
        {backLink}
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3.5 lg:gap-[18px]">
      <Field
        label="E-mail"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="nome@exemplo.ao"
        error={errors.email?.message}
        {...register("email")}
      />
      {formError && (
        <Notice tone="danger" role="alert">
          {formError}
        </Notice>
      )}
      <Button type="submit" size="lg" block loading={isSubmitting}>
        Enviar link
      </Button>
      {backLink}
    </form>
  );
}
