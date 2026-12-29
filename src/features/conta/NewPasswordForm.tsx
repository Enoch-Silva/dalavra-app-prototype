"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { useToast } from "@/components/ui/Toast";
import { authErrorMessage } from "./auth-errors";
import { newPasswordSchema } from "./schemas";

/** Nova palavra-passe (por desenhar). Chega-se aqui pelo link do e-mail, já com sessão. */
export function NewPasswordForm() {
  const router = useRouter();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const [navigating, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: "" } });

  async function onSubmit({ password }: { password: string }) {
    setFormError(null);
    const { error } = await createClient().auth.updateUser({ password });
    if (error) {
      setFormError(authErrorMessage(error));
      return;
    }
    reset();
    toast.success("Palavra-passe alterada.");
    startTransition(() => {
      router.replace("/");
      router.refresh();
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3.5 lg:gap-[18px]">
      <PasswordField
        label="Nova palavra-passe"
        autoComplete="new-password"
        placeholder="Mínimo 8 caracteres"
        error={errors.password?.message}
        {...register("password")}
      />
      {formError && (
        <Notice tone="danger" role="alert">
          {formError}
        </Notice>
      )}
      <Button type="submit" size="lg" block loading={isSubmitting || navigating}>
        Guardar palavra-passe
      </Button>
    </form>
  );
}
