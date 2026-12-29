import { z } from "zod";
import { normalizePhone } from "@/lib/format";

// Os mesmos esquemas validam no cliente (React Hook Form) e servem de contrato para
// os dados que vão para o Supabase. Os limites seguem as restrições das tabelas.

export const PASSWORD_MIN = 8;

const email = z.string().trim().min(1, "Indique o e-mail.").pipe(z.email("Indique um e-mail válido."));

const fullName = z.string().trim().min(2, "Indique o nome completo.").max(80, "Use no máximo 80 caracteres.");

/** Telemóvel angolano. Sai normalizado: +2449XXXXXXXX (o formato que a base de dados exige). */
export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Indique o número de telemóvel.")
  .refine((v) => normalizePhone(v) !== null, "Indique um telemóvel angolano: 9 dígitos, a começar por 9.")
  .transform((v) => normalizePhone(v) as string);

const newPassword = z
  .string()
  .min(PASSWORD_MIN, `Use pelo menos ${PASSWORD_MIN} caracteres.`)
  .max(72, "Use no máximo 72 caracteres.");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Indique a palavra-passe."),
});

export const signupSchema = z.object({
  full_name: fullName,
  phone: phoneSchema,
  email,
  password: newPassword,
  terms: z.boolean().refine((v) => v, "Aceite os termos para continuar."),
});

export const recoverSchema = z.object({ email });

export const newPasswordSchema = z.object({ password: newPassword });

export const profileSchema = z.object({
  full_name: fullName,
  phone: phoneSchema,
});

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v));

export const addressSchema = z.object({
  label: z.string().trim().min(1, "Dê um nome à morada, por exemplo Casa.").max(40, "Use no máximo 40 caracteres."),
  street: z.string().trim().min(3, "Indique a rua e a casa.").max(200, "Use no máximo 200 caracteres."),
  /** O <select> dá texto; sai como número (municipalities.id). */
  municipality_id: z
    .string()
    .min(1, "Escolha o município.")
    .regex(/^\d+$/, "Escolha o município.")
    .transform((v) => Number(v)),
  reference: optionalText(200),
});

export type LoginValues = z.input<typeof loginSchema>;
export type SignupValues = z.input<typeof signupSchema>;
export type SignupData = z.output<typeof signupSchema>;
export type ProfileValues = z.input<typeof profileSchema>;
export type ProfileData = z.output<typeof profileSchema>;
export type AddressValues = z.input<typeof addressSchema>;
export type AddressData = z.output<typeof addressSchema>;

/** `options.data` do signUp: o trigger handle_new_user lê full_name, phone e terms. */
export function signupMetadata(data: SignupData) {
  return { full_name: data.full_name, phone: data.phone, terms: true as const };
}
