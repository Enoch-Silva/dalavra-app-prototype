"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Field } from "@/components/ui/Field";
import type { Address, Geo } from "./addresses";
import { MunicipalitySelect } from "./MunicipalitySelect";
import { addressSchema, type AddressData } from "./schemas";

type Props = {
  id: string;
  geo: Geo;
  address?: Address | null;
  onSubmit: (values: AddressData) => void | Promise<void>;
};

/** Formulário de morada (por desenhar no design: usa os campos e textos dos ecrãs 17 e w06). */
export function AddressForm({ id, geo, address, onSubmit }: Props) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: address?.label ?? "",
      street: address?.street ?? "",
      municipality_id: address ? String(address.municipality_id) : "",
      reference: address?.reference ?? "",
    },
  });

  return (
    <form id={id} noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3.5">
      <Field
        label="Nome da morada"
        placeholder="Ex.: Casa"
        autoComplete="off"
        maxLength={40}
        error={errors.label?.message}
        {...register("label")}
      />
      <Field
        label="Rua e casa"
        placeholder="Ex.: Rua 12, Casa 34, Kikuxi"
        autoComplete="street-address"
        maxLength={200}
        error={errors.street?.message}
        {...register("street")}
      />
      <Controller
        control={control}
        name="municipality_id"
        render={({ field }) => (
          <MunicipalitySelect
            ref={field.ref}
            name={field.name}
            onBlur={field.onBlur}
            geo={geo}
            value={field.value}
            onChange={field.onChange}
            error={errors.municipality_id?.message}
          />
        )}
      />
      <Field
        label="Ponto de referência"
        optional
        placeholder="Ex.: portão verde ao lado da cantina"
        hint="Ajuda o produtor a encontrar a casa sem precisar de ligar."
        maxLength={200}
        error={errors.reference?.message}
        {...register("reference")}
      />
    </form>
  );
}
