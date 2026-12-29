import type { Enums } from "@/lib/supabase/database.types";

export type ProductUnit = Enums<"product_unit">;

/** Agrupa milhares com ponto: 1500 → "1.500". Dinheiro é sempre int em kwanzas. */
export function formatNumber(n: number): string {
  const int = Math.trunc(n);
  const sign = int < 0 ? "-" : "";
  return sign + String(Math.abs(int)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** 1500 → "1.500 Kz" */
export function formatKz(n: number): string {
  return `${formatNumber(n)} Kz`;
}

export const UNIT_LABEL: Record<ProductUnit, string> = {
  kg: "kg",
  un: "un",
  molho: "molho",
  dz: "dz",
  caixa: "caixa",
  saco: "saco",
};

/** Nomes por extenso para o seletor do formulário de produto. */
export const UNIT_OPTIONS: { value: ProductUnit; label: string }[] = [
  { value: "kg", label: "kg (quilo)" },
  { value: "un", label: "un (unidade)" },
  { value: "molho", label: "molho" },
  { value: "dz", label: "dz (dúzia)" },
  { value: "caixa", label: "caixa" },
  { value: "saco", label: "saco" },
];

/** "kg" → "/kg" (ao lado do preço) */
export function formatUnit(unit: ProductUnit): string {
  return `/${UNIT_LABEL[unit]}`;
}

/** 2, "kg" → "2 kg" */
export function formatQty(quantity: number, unit: ProductUnit): string {
  return `${quantity} ${UNIT_LABEL[unit]}`;
}

/** "Tomate maduro", 2, "kg" → "Tomate maduro 2 kg" */
export function formatItem(name: string, quantity: number, unit: ProductUnit): string {
  return `${name} ${formatQty(quantity, unit)}`;
}

/** Iniciais para o Avatar: "Ana Domingos" → "AD"; "Quinta Nova Esperança" → "QN"; "Horta do Sr. Manuel" → "HM". */
export function initials(name: string | null | undefined): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0] ?? "";
  const next = words.slice(1).find((w) => !/^(d[aoe]s?|e|sra?\.?|dra?\.?)$/i.test(w)) ?? words[1];
  const second = next ? next[0] : (words[0][1] ?? "");
  return (first + second).toUpperCase();
}

/** "+244900000101" → "+244 900 000 101" */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const m = /^\+244(\d{3})(\d{3})(\d{3})$/.exec(phone);
  return m ? `+244 ${m[1]} ${m[2]} ${m[3]}` : phone;
}

/**
 * Aceita "923 456 789", "+244 923456789", "00244923456789" e devolve "+244923456789".
 * Devolve null se não for um telemóvel angolano válido (9 dígitos a começar por 9).
 */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("00244")) digits = digits.slice(5);
  else if (digits.startsWith("244") && digits.length === 12) digits = digits.slice(3);
  return /^9\d{8}$/.test(digits) ? `+244${digits}` : null;
}

/** "+244923456789" → "923 456 789" (para preencher o PhoneField) */
export function nationalPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const m = /^\+244(\d{3})(\d{3})(\d{3})$/.exec(phone);
  return m ? `${m[1]} ${m[2]} ${m[3]}` : phone;
}

/** Plural simples: plural(3, "produto", "produtos") → "3 produtos" */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
