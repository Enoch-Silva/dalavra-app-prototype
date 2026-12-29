"use client";

import { forwardRef, useState, type ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { Select } from "@/components/ui/Select";
import { provincesWithMunicipalities, type Geo } from "./addresses";

type Props = Omit<ComponentProps<"select">, "value" | "onChange" | "id"> & {
  geo: Geo;
  /** Id do município, como texto (valor do <select>). "" = nenhum. */
  value: string;
  onChange: (municipalityId: string) => void;
  error?: string;
  provinceLabel?: string;
  municipalityLabel?: string;
  className?: string;
};

/**
 * Província → município (formulário de morada; reutilizável no perfil de produtor).
 * Só o município é guardado; a província deduz-se dele.
 */
export const MunicipalitySelect = forwardRef<HTMLSelectElement, Props>(function MunicipalitySelect(
  { geo, value, onChange, error, provinceLabel = "Província", municipalityLabel = "Município", className, ...props },
  ref,
) {
  const provinces = provincesWithMunicipalities(geo);
  const current = geo.municipalities.find((m) => String(m.id) === value);
  const [chosenProvince, setChosenProvince] = useState(() => String(current?.province_id ?? provinces[0]?.id ?? ""));
  const province = current ? String(current.province_id) : chosenProvince;
  const options = geo.municipalities.filter((m) => String(m.province_id) === province);

  return (
    <div className={cn("grid gap-3.5 sm:grid-cols-2 sm:gap-4", className)}>
      <Select
        label={provinceLabel}
        value={province}
        onChange={(e) => {
          setChosenProvince(e.target.value);
          if (current && String(current.province_id) !== e.target.value) onChange("");
        }}
        options={provinces.map((p) => ({ value: p.id, label: p.name }))}
      />
      <Select
        ref={ref}
        label={municipalityLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
        placeholder="Escolha o município"
        options={options.map((m) => ({ value: m.id, label: m.name }))}
        {...props}
      />
    </div>
  );
});
