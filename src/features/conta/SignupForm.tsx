"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, PasswordField, PhoneField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { authErrorMessage, isExistingUserSignup } from "./auth-errors";
import { setPendingEmail } from "./pending-email";
import { authHref, confirmRedirectUrl, currentNext } from "./redirects";
import { signupMetadata, signupSchema, type SignupData } from "./schemas";

const termsLink = "font-semibold text-link underline";

/**
 * Criar conta (07, w05). Nome, telemóvel e termos vão em `options.data`: o trigger
 * handle_new_user copia-os para `profiles`. Depois segue para «Confirme o seu e-mail».
 */
export function SignupForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [navigating, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: { full_name: "", phone: "", email: "", password: "", terms: false },
  });

  async function onSubmit(data: SignupData) {
    setFormError(null);
    const next = currentNext("/");
    const { data: result, error } = await createClient().auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        emailRedirectTo: confirmRedirectUrl(publicEnv().NEXT_PUBLIC_SITE_URL, next),
        data: signupMetadata(data),
      },
    });
    if (error) {
      setFormError(authErrorMessage(error));
      return;
    }
    if (isExistingUserSignup(result.user)) {
      setFormError(authErrorMessage({ code: "email_exists" }));
      return;
    }
    reset();
    if (result.session) {
      // Projeto sem confirmação por e-mail: já tem sessão.
      startTransition(() => {
        router.replace(next);
        router.refresh();
      });
      return;
    }
    setPendingEmail(data.email);
    startTransition(() => router.push(authHref("/confirmar-email", next)));
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3.5 lg:gap-[18px]">
      <Field label="Nome completo" autoComplete="name" placeholder="Ex.: Ana Domingos" error={errors.full_name?.message} {...register("full_name")} />
      <PhoneField
        label="Telemóvel (WhatsApp)"
        hint="Os produtores usam este número para combinar a recolha."
        error={errors.phone?.message}
        {...register("phone")}
      />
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
      <PasswordField
        label="Palavra-passe"
        autoComplete="new-password"
        placeholder="Mínimo 8 caracteres"
        error={errors.password?.message}
        {...register("password")}
      />
      <div className="flex flex-col gap-1">
        <Checkbox
          aria-invalid={errors.terms ? true : undefined}
          aria-describedby={errors.terms ? "termos-erro" : undefined}
          label={
            <>
              Aceito os{" "}
              <Link href="/termos" target="_blank" className={termsLink}>
                Termos de utilização
              </Link>{" "}
              e a{" "}
              <Link href="/privacidade" target="_blank" className={termsLink}>
                Política de privacidade
              </Link>
              .
            </>
          }
          {...register("terms")}
        />
        {errors.terms && (
          <span id="termos-erro" role="alert" className="text-[12px] leading-[18px] text-bad-ink">
            {errors.terms.message}
          </span>
        )}
      </div>
      {formError && (
        <Notice tone="danger" role="alert">
          {formError}
        </Notice>
      )}
      <Button type="submit" size="lg" block loading={isSubmitting || navigating}>
        Criar conta
      </Button>
      <p className="m-0 text-center text-[12px] leading-[18px] text-ink3">Vai receber um e-mail para confirmar a conta.</p>
    </form>
  );
}
