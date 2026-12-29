import { formatKz, formatQty, type ProductUnit } from "@/lib/format";

/** ["Viana", "Belas", "Cacuaco"] → "Viana, Belas e Cacuaco" */
export function joinList(items: string[]): string {
  const list = items.filter(Boolean);
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} e ${list[list.length - 1]}`;
}

/**
 * Nome do produtor depois de «de»: "da Quinta Nova Esperança", "do Sítio do João", "de Ana Domingos".
 * Só contrai com as palavras de lugar mais comuns; num nome de pessoa fica «de».
 */
export function ofProducer(name: string): string {
  const first = name.trim().split(/\s+/)[0]?.toLocaleLowerCase("pt") ?? "";
  if (["quinta", "horta", "granja", "fazenda", "cooperativa", "roça", "lavra", "chácara", "herdade", "casa", "família", "associação"].includes(first)) return `da ${name}`;
  if (["sítio", "pomar", "aviário", "campo", "grupo", "rancho"].includes(first)) return `do ${name}`;
  return `de ${name}`;
}

/** 40, "kg" → "40 kg disponíveis" */
export function stockText(stock: number, unit: ProductUnit): string {
  return `${formatQty(stock, unit)} disponíveis`;
}

/** Taxa de entrega ou levantamento: 0 → "Grátis", 1000 → "1.000 Kz" */
export function feeText(fee: number): string {
  return fee > 0 ? formatKz(fee) : "Grátis";
}

/** "Viana", "Luanda" → "Viana, Luanda" */
export function placeText(...parts: (string | null | undefined)[]): string {
  return parts.filter((p): p is string => !!p && p.trim() !== "").join(", ");
}

/** Corta um texto para a descrição dos metadados (≈ 160 caracteres), sem partir palavras. */
export function excerpt(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 40 ? cut.lastIndexOf(" ") : cut.length).replace(/[\s,.;:]+$/, "")}…`;
}
