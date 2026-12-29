import type { Tables } from "@/lib/supabase/database.types";

export type Address = Tables<"addresses">;
export type Province = Pick<Tables<"provinces">, "id" | "name">;
export type Municipality = Pick<Tables<"municipalities">, "id" | "province_id" | "name">;

/** Províncias e municípios (tabelas de referência, iguais para todos). */
export type Geo = { provinces: Province[]; municipalities: Municipality[] };

/** Zona de entrega do produtor para quem escolhe a morada a partir da cesta. */
export type DeliveryZone = {
  producerId: string;
  producerName: string;
  /** Falso se o produtor não faz entregas (todas as moradas ficam fora). */
  deliveryEnabled: boolean;
  municipalityIds: number[];
};

export function municipalityName(geo: Geo, id: number): string {
  return geo.municipalities.find((m) => m.id === id)?.name ?? "";
}

/** "Rua 12, Casa 34, Kikuxi — Viana" (design 17 e w06). */
export function addressLine(street: string, municipality: string): string {
  return municipality ? `${street} — ${municipality}` : street;
}

export function formatAddress(address: Pick<Address, "street" | "municipality_id">, geo: Geo): string {
  return addressLine(address.street, municipalityName(geo, address.municipality_id));
}

/** "Viana, Belas e Cacuaco" */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

export function isInZone(address: Pick<Address, "municipality_id">, zone: DeliveryZone | null | undefined): boolean {
  if (!zone) return true;
  return zone.deliveryEnabled && zone.municipalityIds.includes(address.municipality_id);
}

/**
 * Morada escolhida à partida: a que veio da cesta, senão a padrão, senão a primeira,
 * desde que esteja dentro da zona de entrega.
 */
export function pickInitialAddress(addresses: Address[], zone: DeliveryZone | null | undefined, preferredId?: string | null): string | null {
  const ok = (a: Address) => isInZone(a, zone);
  return (
    addresses.find((a) => a.id === preferredId && ok(a))?.id ??
    addresses.find((a) => a.is_default && ok(a))?.id ??
    addresses.find(ok)?.id ??
    null
  );
}

/** Províncias com pelo menos um município (as outras não servem para escolher). */
export function provincesWithMunicipalities(geo: Geo): Province[] {
  const used = new Set(geo.municipalities.map((m) => m.province_id));
  return geo.provinces.filter((p) => used.has(p.id));
}
