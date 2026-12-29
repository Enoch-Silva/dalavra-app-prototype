// Todas as datas em Africa/Luanda (UTC+1, sem hora de verão).
export const TZ = "Africa/Luanda";

const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

type Parts = { year: number; month: number; day: number; hour: number; minute: number; weekday: number };

const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
  weekday: "short",
});
const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function toDate(d: Date | string | number): Date {
  return d instanceof Date ? d : new Date(d);
}

/** Partes de um instante na hora de Luanda. */
export function luandaParts(d: Date | string | number): Parts {
  const p: Record<string, string> = {};
  for (const { type, value } of partsFmt.formatToParts(toDate(d))) p[type] = value;
  return {
    year: Number(p.year),
    month: Number(p.month),
    day: Number(p.day),
    hour: Number(p.hour),
    minute: Number(p.minute),
    weekday: WD[p.weekday] ?? 0,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Dia de calendário em Luanda, "YYYY-MM-DD". */
export function luandaDate(d: Date | string | number = new Date()): string {
  const p = luandaParts(d);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Hoje em Luanda, "YYYY-MM-DD". */
export function todayISO(now: Date = new Date()): string {
  return luandaDate(now);
}

/** Soma dias a uma data "YYYY-MM-DD" (sem horas: não há problemas de fuso). */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function isoParts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, weekday };
}

/** "2026-11-21" → "Sábado, 21 nov" */
export function formatLongDate(iso: string): string {
  const { m, d, weekday } = isoParts(iso);
  return `${WEEKDAYS[weekday]}, ${d} ${MONTHS[m - 1]}`;
}

/** "2026-11-21" → "21 nov" */
export function formatShortDate(iso: string): string {
  const { m, d } = isoParts(iso);
  return `${d} ${MONTHS[m - 1]}`;
}

/** "2026-11-21" → "21 nov 2026" */
export function formatFullDate(iso: string): string {
  return `${formatShortDate(iso)} ${isoParts(iso).y}`;
}

/** Dia de um instante nas listas do web: "hoje", "ontem" ou "8 nov". */
export function formatListDay(d: Date | string | number, now: Date = new Date()): string {
  const day = luandaDate(d);
  const today = todayISO(now);
  return day === today || day === addDays(today, -1) ? formatRelativeDay(day, now) : formatShortDate(day);
}

/** "2026-11-21" → "Sáb" */
export function weekdayShort(iso: string): string {
  return WEEKDAYS_SHORT[isoParts(iso).weekday];
}

/** "2026-11-21" → "21" */
export function dayOfMonth(iso: string): string {
  return String(isoParts(iso).d);
}

/** "2026-11-21" → "sábado" (para «na quinta», «no sábado») */
export function weekdayName(iso: string): string {
  return WEEKDAYS[isoParts(iso).weekday].toLowerCase();
}

/**
 * Dia relativo de uma data "YYYY-MM-DD": "hoje", "amanhã", ou "Sábado, 21 nov".
 * capital=true → "Hoje", "Amanhã".
 */
export function formatRelativeDay(iso: string, now: Date = new Date(), capital = false): string {
  const today = todayISO(now);
  let s: string;
  if (iso === today) s = "hoje";
  else if (iso === addDays(today, 1)) s = "amanhã";
  else if (iso === addDays(today, -1)) s = "ontem";
  else return formatLongDate(iso);
  return capital ? s[0].toUpperCase() + s.slice(1) : s;
}

/** "10:32" */
export function formatTime(d: Date | string | number): string {
  const p = luandaParts(d);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/**
 * Data e hora curtas de um instante, como nas listas de pedidos:
 * "Hoje, 10:32" · "Ontem, 17:05" · "8 nov"
 */
export function formatWhen(d: Date | string | number, now: Date = new Date()): string {
  const day = luandaDate(d);
  const today = todayISO(now);
  if (day === today) return `Hoje, ${formatTime(d)}`;
  if (day === addDays(today, -1)) return `Ontem, ${formatTime(d)}`;
  return formatShortDate(day);
}

/** Separador do chat: "Hoje" · "Ontem" · "Sábado, 21 nov" */
export function formatChatDay(d: Date | string | number, now: Date = new Date()): string {
  const day = luandaDate(d);
  const today = todayISO(now);
  if (day === today) return "Hoje";
  if (day === addDays(today, -1)) return "Ontem";
  return formatLongDate(day);
}

/** Os horários aceites pela base de dados (delivery_proposals.time_window). */
export const TIME_WINDOWS = ["8h–10h", "10h–12h", "14h–16h", "16h–18h"] as const;
export type TimeWindow = (typeof TIME_WINDOWS)[number];

/** Três dias rápidos da folha «Propor entrega» (18, w12): hoje e os dois seguintes, sem o domingo. */
export function quickDays(now: Date = new Date()): string[] {
  const days = [todayISO(now)];
  for (let day = addDays(days[0], 1); days.length < 3; day = addDays(day, 1)) {
    if (isoParts(day).weekday !== 0) days.push(day);
  }
  return days;
}

/** "Hoje, sex 20" · "Sáb 21" (botões dos dias rápidos). */
export function quickDayLabel(iso: string, now: Date = new Date()): string {
  const label = `${weekdayShort(iso)} ${dayOfMonth(iso)}`;
  return iso === todayISO(now) ? `Hoje, ${label.toLowerCase()}` : label;
}

/** O horário de hoje já acabou ("8h–10h" depois das 10h). */
export function isWindowOver(iso: string, window: TimeWindow, now: Date = new Date()): boolean {
  return iso === todayISO(now) && luandaParts(now).hour >= parseInt(window.split("–")[1], 10);
}
