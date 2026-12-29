"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Field, PasswordField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { authErrorKind, authErrorMessage } from "./auth-errors";
import { AuthLink } from "./AuthLinks";
import { confirmRedirectUrl, currentNext } from "./redirects";
import { loginSchema, type LoginValues } from "./schemas";

/** Entrar com e-mail e palavra-passe (06, w05). Depois volta ao `?next=` (só caminhos internos). */
export function LoginForm() {
  const router = useRouter();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  // A navegação corre numa transição: o botão fica ocupado até a página seguinte chegar
  // (e não fica preso se a rota ficar escondida pelo <Activity> e voltar a aparecer).
  const [navigating, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } satisfies LoginValues });

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    setUnconfirmed(null);
    const { error } = await createClient().auth.signInWithPassword(values);
    if (error) {
      if (authErrorKind(error) === "email_not_confirmed") setUnconfirmed(values.email);
      setFormError(authErrorMessage(error));
      return;
    }
    const next = currentNext("/");
    reset(); // não deixar a palavra-passe no formulário escondido
    startTransition(() => {
      router.replace(next);
      router.refresh();
    });
  }

  async function resend() {
    if (!unconfirmed) return;
    setResending(true);
    const { error } = await createClient().auth.resend({
      type: "signup",
      email: unconfirmed,
      options: { emailRedirectTo: confirmRedirectUrl(publicEnv().NEXT_PUBLIC_SITE_URL, currentNext("/")) },
    });
    setResending(false);
    if (error) toast.error(authErrorMessage(error));
    else toast.success("Enviámos outra vez o e-mail de confirmação.");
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
      <PasswordField
        label="Palavra-passe"
        autoComplete="current-password"
        placeholder="A sua palavra-passe"
        error={errors.password?.message}
        {...register("password")}
      />
      <AuthLink
        href="/recuperar"
        className="inline-flex -my-2 min-h-11 items-center self-end text-[13px] font-semibold text-link no-underline"
      >
        Esqueci-me da palavra-passe
      </AuthLink>
      {formError && (
        <Notice tone="danger" role="alert">
          <p className="m-0">{formError}</p>
          {unconfirmed && (
            <Button variant="ghost" size="sm" className="-ml-4 text-bad-ink" loading={resending} onClick={resend}>
              Enviar o e-mail outra vez
            </Button>
          )}
        </Notice>
      )}
      <Button type="submit" size="lg" block loading={isSubmitting || navigating}>
        Entrar
      </Button>
    </form>
  );
}
