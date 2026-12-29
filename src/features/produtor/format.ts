import { formatNumber, UNIT_LABEL, type ProductUnit } from "@/lib/format";

const UNIT_PLURAL: Record<ProductUnit, string> = {
  kg: "kg",
  un: "un",
  molho: "molhos",
  dz: "dz",
  caixa: "caixas",
  saco: "sacos",
};

/** Stock com a unidade: 40 kg · 1 caixa · 6 caixas · 0 caixas. */
export function formatStock(quantity: number, unit: ProductUnit): string {
  return `${formatNumber(quantity)} ${quantity === 1 ? UNIT_LABEL[unit] : UNIT_PLURAL[unit]}`;
}

/** ["Viana", "Belas", "Cacuaco"] → "Viana, Belas e Cacuaco" */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

/** 1 → "1 esgotado", 2 → "2 esgotados" */
export function countWord(n: number, one: string, many: string): string {
  return `${formatNumber(n)} ${n === 1 ? one : many}`;
}

/** Pesquisa sem acentos e sem maiúsculas: «brocolos» encontra «Brócolos». */
export function foldText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}
