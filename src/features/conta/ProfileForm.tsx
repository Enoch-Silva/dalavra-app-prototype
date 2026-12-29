"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { useForm } from "react-hook-form";
import { errorMessage } from "@/lib/errors";
import { formatPhone } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { profileSchema, type ProfileData } from "./schemas";
import { sessionKey } from "./use-session";

type Props = { userId: string; fullName: string; phone: string | null; email: string | null };

/** «Os meus dados»: secção sem caixa no telemóvel (08), cartão no web (w06): nome e telemóvel editáveis; e-mail só de leitura. */
export function ProfileForm({ userId, fullName, phone, email }: Props) {
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const titleId = useId();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: fullName, phone: formatPhone(phone) },
  });

  async function onSubmit(values: ProfileData) {
    // A RLS só deixa mudar a linha do próprio.
    const { error } = await createClient().from("profiles").update(values).eq("id", userId);
    if (error) {
      toast.error(errorMessage(error).message);
      return;
    }
    reset({ full_name: values.full_name, phone: formatPhone(values.phone) });
    toast.success("Dados guardados.");
    qc.invalidateQueries({ queryKey: sessionKey });
    router.refresh();
  }

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3.5 px-5 pt-[26px] lg:gap-4 lg:rounded-[26px] lg:bg-surface lg:p-6"
    >
      <h2 id={titleId} className="m-0 text-[15px] font-semibold lg:text-[20px] lg:leading-[1.22] lg:tracking-[-0.01em]">
        Os meus dados
      </h2>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3.5 lg:gap-4">
        <div className="flex flex-col gap-3.5 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(220px,1fr))] lg:gap-3">
          <Field
            label="Nome completo"
            autoComplete="name"
            error={errors.full_name?.message}
            {...register("full_name")}
          />
          <Field
            label="Telemóvel (WhatsApp)"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+244 9XX XXX XXX"
            error={errors.phone?.message}
            {...register("phone")}
          />
          <Field
            label="E-mail"
            type="email"
            value={email ?? ""}
            readOnly
            wrapperClassName="hidden lg:flex"
            className="text-ink2"
          />
        </div>
        <Button type="submit" loading={isSubmitting} size="lg" className="w-full lg:min-h-12 lg:w-auto lg:self-start lg:px-6">
          Guardar alterações
        </Button>
      </form>
    </section>
  );
}
