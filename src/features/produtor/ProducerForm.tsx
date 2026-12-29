"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Button, Chip, Field, IconLink, MoneyField, Notice, PhoneField, Select, Switch, TextArea, useToast } from "@/components/ui";
import { StoreIcon, TruckIcon } from "@/components/ui/icons";
import { errorMessage } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/database.types";
import { sessionKey } from "@/features/conta/use-session";
import { invalidateProducerData } from "./queries";
import { producerSchema, toProducerRow, zonesToSave, type ProducerFormInput, type ProducerFormValues } from "./schemas";

type Props = {
  userId: string;
  /** Já tem perfil: o formulário serve para editar. */
  isProducer: boolean;
  defaults: ProducerFormInput;
  provinces: Pick<Tables<"provinces">, "id" | "name">[];
  municipalities: Pick<Tables<"municipalities">, "id" | "province_id" | "name">[];
};

type PgError = Parameters<typeof errorMessage>[0];

/** 09 no telemóvel; cartão «Vender no daLavra» do w06 no web. */
export function ProducerForm({ userId, isProducer, defaults, provinces, municipalities }: Props) {
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const zonesLabel = useId();

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProducerFormInput, unknown, ProducerFormValues>({
    resolver: zodResolver(producerSchema),
    defaultValues: defaults,
    mode: "onTouched",
  });

  const provinceId = useWatch({ control, name: "province_id" });
  const pickupEnabled = useWatch({ control, name: "pickup_enabled" });
  const deliveryEnabled = useWatch({ control, name: "delivery_enabled" });
  const zones = useWatch({ control, name: "zones" });

  const provinceMunicipalities = municipalities.filter((m) => m.province_id === provinceId);
  // Os municípios da província, e os já escolhidos noutra província (para os poder tirar).
  const zoneOptions = municipalities.filter((m) => m.province_id === provinceId || zones.includes(m.id));

  const onSubmit = handleSubmit(async (v) => {
    const supabase = createClient();
    try {
      // upsert: repetir depois de uma falha a meio não cria nada duas vezes.
      const { error: producerError } = await supabase.from("producers").upsert(toProducerRow(v, userId), { onConflict: "id" });
      if (producerError) throw producerError;
      const { error: paymentError } = await supabase
        .from("producer_payment")
        .upsert({ producer_id: userId, mcx_phone: v.mcx_phone }, { onConflict: "producer_id" });
      if (paymentError) throw paymentError;

      const keep = zonesToSave(v);
      let removeOld = supabase.from("producer_delivery_zones").delete().eq("producer_id", userId);
      if (keep.length > 0) removeOld = removeOld.not("municipality_id", "in", `(${keep.join(",")})`);
      const { error: deleteError } = await removeOld;
      if (deleteError) throw deleteError;
      if (keep.length > 0) {
        const { error: zonesError } = await supabase.from("producer_delivery_zones").upsert(
          keep.map((municipality_id) => ({ producer_id: userId, municipality_id })),
          { onConflict: "producer_id,municipality_id", ignoreDuplicates: true },
        );
        if (zonesError) throw zonesError;
      }
    } catch (error) {
      toast.error(errorMessage(error as PgError).message);
      return;
    }

    await Promise.all([qc.invalidateQueries({ queryKey: sessionKey }), invalidateProducerData(qc)]);
    if (isProducer) {
      toast.success("Alterações guardadas.");
      router.refresh();
    } else {
      toast.success("Perfil de produtor ativado.");
      router.push("/painel");
      router.refresh();
    }
  });

  return (
    <div className="flex flex-col lg:gap-4 lg:rounded-[26px] lg:bg-surface lg:p-6">
      {/* Cabeçalho do telemóvel (09) */}
      <div className="lg:hidden">
        <div className="px-4 pt-3.5 pb-1.5">
          <IconLink href={isProducer ? "/painel" : "/perfil"} label={isProducer ? "Voltar ao painel" : "Voltar ao perfil"} variant="soft">
            <ChevronLeft size={20} aria-hidden />
          </IconLink>
        </div>
        <div className="px-5 pt-1">
          <h1 className="m-0 text-[29px] leading-9 font-semibold tracking-[-0.025em]">{isProducer ? "Perfil de produtor" : "Tornar-me produtor"}</h1>
          <p className="m-0 mt-1.5 text-[13px] leading-[21px] text-ink2">
            Estes dados aparecem nos seus produtos.{isProducer ? "" : " Pode alterá-los depois."}
          </p>
        </div>
      </div>

      {/* Cabeçalho do web (w06, secção Vender) */}
      <div className="hidden lg:block">
        <h1 className="m-0 text-[20px] leading-[1.22] font-semibold tracking-[-0.01em]">Vender no daLavra</h1>
        <p className="m-0 text-[13px] leading-[1.55] text-ink3">
          {isProducer ? "Estes dados aparecem nos seus produtos." : "Ative o perfil de produtor. Estes dados aparecem nos seus produtos."}
        </p>
      </div>

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3 lg:gap-4">
        {/* Telemóvel: nome, descrição, província e município, bairro. Web: grelha e a descrição no fim. */}
        <div className="flex flex-col gap-3.5 px-5 pt-[18px] pb-2.5 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(220px,1fr))] lg:gap-3 lg:p-0">
          <Field
            label="Nome da quinta ou negócio"
            placeholder="Ex.: Quinta Nova Esperança"
            autoComplete="organization"
            maxLength={80}
            error={errors.name?.message}
            {...register("name")}
          />
          <TextArea
            label="Descrição"
            optional
            rows={3}
            maxLength={600}
            placeholder="O que produz, como cultiva, há quanto tempo…"
            error={errors.description?.message}
            wrapperClassName="lg:order-last lg:col-span-full"
            className="lg:resize-y"
            {...register("description")}
          />
          <div className="grid grid-cols-2 gap-2.5 lg:contents">
            <Controller
              control={control}
              name="province_id"
              render={({ field }) => (
                <Select
                  label="Província"
                  ref={field.ref}
                  name={field.name}
                  value={Number.isNaN(field.value) ? "" : String(field.value)}
                  onBlur={field.onBlur}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    field.onChange(id);
                    const first = municipalities.find((m) => m.province_id === id);
                    setValue("municipality_id", first?.id ?? Number.NaN, { shouldValidate: true });
                  }}
                  options={provinces.map((p) => ({ value: String(p.id), label: p.name }))}
                  error={errors.province_id?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="municipality_id"
              render={({ field }) => (
                <Select
                  label="Município"
                  ref={field.ref}
                  name={field.name}
                  value={Number.isNaN(field.value) ? "" : String(field.value)}
                  onBlur={field.onBlur}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                  placeholder={provinceMunicipalities.length === 0 ? "—" : undefined}
                  options={provinceMunicipalities.map((m) => ({ value: String(m.id), label: m.name }))}
                  error={errors.municipality_id?.message}
                />
              )}
            />
          </div>
          <Field
            label={
              <>
                <span className="lg:hidden">Bairro ou localidade</span>
                <span className="hidden lg:inline">Bairro</span>
              </>
            }
            optional
            placeholder="Ex.: Kikuxi"
            maxLength={80}
            error={errors.neighborhood?.message}
            {...register("neighborhood")}
          />
        </div>

        {/* min-w-0: sem isto o fieldset alarga até ao conteúdo e corta os interruptores (secção 9). */}
        <fieldset className="m-0 mx-4 flex min-w-0 flex-col gap-3.5 rounded-3xl border-0 bg-surface px-4 py-[18px] lg:mx-0 lg:gap-4 lg:rounded-none lg:p-0 lg:grid lg:grid-cols-2 lg:gap-3">
          <legend className="float-left m-0 p-0 text-[16px] leading-[1.22] font-semibold lg:col-span-full">Contacto e pagamento</legend>
          <PhoneField label="WhatsApp para clientes" error={errors.whatsapp_phone?.message} {...register("whatsapp_phone")} />
          <PhoneField
            label="Número Multicaixa Express"
            autoComplete="off"
            error={errors.mcx_phone?.message}
            hint={
              <>
                <span className="lg:hidden">Só é mostrado ao comprador depois de ele enviar um pedido.</span>
                <span className="hidden lg:inline">Só aparece no chat de quem já enviou um pedido.</span>
              </>
            }
            {...register("mcx_phone")}
          />
        </fieldset>

        <fieldset className="m-0 mx-4 flex min-w-0 flex-col gap-3.5 rounded-3xl border-0 bg-surface px-4 py-[18px] lg:mx-0 lg:gap-4 lg:rounded-none lg:p-0">
          <legend className="float-left m-0 p-0 text-[16px] leading-[1.22] font-semibold lg:col-span-full">Como entrega os produtos?</legend>
          <div className="flex min-w-0 flex-col gap-3.5 lg:grid lg:grid-cols-2 lg:gap-3">
            <div className="flex min-w-0 flex-col gap-3.5 lg:self-start lg:rounded-[20px] lg:bg-bg lg:p-4">
              <Controller
                control={control}
                name="pickup_enabled"
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onChange={(on) => field.onChange(on)}
                    icon={<StoreIcon size={20} />}
                    title="Levantamento no local"
                    description="O cliente vem buscar. Grátis."
                  />
                )}
              />
              {pickupEnabled && (
                <>
                  <Field
                    label="Morada de levantamento"
                    placeholder="Ex.: Kikuxi, junto à escola primária"
                    maxLength={200}
                    error={errors.pickup_address?.message}
                    {...register("pickup_address")}
                  />
                  <Field
                    label="Horário"
                    placeholder="Ex.: Seg–Sáb, 7h–15h"
                    maxLength={80}
                    error={errors.pickup_hours?.message}
                    {...register("pickup_hours")}
                  />
                </>
              )}
            </div>

            <div aria-hidden="true" className="h-px bg-line lg:hidden" />

            <div className="flex min-w-0 flex-col gap-3.5 lg:self-start lg:rounded-[20px] lg:bg-bg lg:p-4">
              <Controller
                control={control}
                name="delivery_enabled"
                render={({ field }) => (
                  <Switch
                    checked={field.value}
                    onChange={(on) => field.onChange(on)}
                    icon={<TruckIcon size={20} />}
                    title="Entrega ao domicílio"
                    description="Leva os produtos a casa do cliente."
                  />
                )}
              />
              {deliveryEnabled && (
                <>
                  <Controller
                    control={control}
                    name="zones"
                    render={({ field }) => (
                      <div role="group" aria-labelledby={zonesLabel} className="flex flex-col gap-2">
                        <span id={zonesLabel} className="text-[13px] font-medium">
                          Municípios onde entrega
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {zoneOptions.map((m) => {
                            const on = field.value.includes(m.id);
                            return (
                              <Chip
                                key={m.id}
                                pressed={on}
                                onClick={() => field.onChange(on ? field.value.filter((id) => id !== m.id) : [...field.value, m.id])}
                              >
                                {m.name}
                              </Chip>
                            );
                          })}
                        </div>
                        {errors.zones?.message && (
                          <span role="alert" className="text-[12px] leading-[18px] text-bad-ink">
                            {errors.zones.message}
                          </span>
                        )}
                      </div>
                    )}
                  />
                  <MoneyField
                    label="Taxa de entrega"
                    error={errors.delivery_fee?.message}
                    hint={<span className="lg:hidden">Soma-se ao total que o cliente paga por Multicaixa Express.</span>}
                    {...register("delivery_fee", { valueAsNumber: true })}
                  />
                </>
              )}
            </div>
          </div>
          {errors.delivery_enabled?.message && (
            <Notice tone="danger" role="alert">
              {errors.delivery_enabled.message}
            </Notice>
          )}
          {deliveryEnabled && (
            <span className="hidden text-[12px] leading-[1.55] text-ink3 lg:block">
              A taxa de entrega soma-se ao total que o cliente paga por Multicaixa Express.
            </span>
          )}
        </fieldset>

        <Button type="submit" size="lg" loading={isSubmitting} className="mx-5 mt-2 mb-[22px] lg:m-0 lg:min-h-[50px] lg:self-start lg:px-[26px]">
          {isProducer ? "Guardar alterações" : "Ativar perfil de produtor"}
        </Button>
      </form>
    </div>
  );
}
